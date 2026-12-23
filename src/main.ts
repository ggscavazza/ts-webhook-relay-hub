import "reflect-metadata";
import { Body, Controller, Get, HttpException, HttpStatus, Injectable, Module, Param, Post } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import * as amqp from "amqplib";
import { randomUUID } from "node:crypto";
import { computeBackoff, signWebhookPayload } from "./signature-and-retry";

interface Subscription {
  id: string;
  targetUrl: string;
  secret: string;
  events: string[];
}

interface DeliveryAttempt {
  id: string;
  subscriptionId: string;
  event: string;
  payload: string;
  signature: string;
  status: "QUEUED" | "DELIVERED" | "RETRY_SCHEDULED" | "DEAD_LETTER";
  attempts: number;
  nextRetryDelayMs: number;
  createdAt: string;
}

@Injectable()
class WebhookRelayService {
  private readonly subscriptions = new Map<string, Subscription>();
  private readonly deliveries = new Map<string, DeliveryAttempt>();
  private readonly queueName = process.env.RABBITMQ_QUEUE ?? "webhook.deliveries";

  registerSubscription(targetUrl: string, secret: string, events: string[]): Subscription {
    const sub: Subscription = { id: randomUUID(), targetUrl, secret, events };
    this.subscriptions.set(sub.id, sub);
    return sub;
  }

  listSubscriptions(): Subscription[] {
    return Array.from(this.subscriptions.values());
  }

  listDeliveries(): DeliveryAttempt[] {
    return Array.from(this.deliveries.values());
  }

  async dispatch(event: string, payloadObj: Record<string, unknown>): Promise<DeliveryAttempt[]> {
    const payload = JSON.stringify(payloadObj);
    const nowIso = new Date().toISOString();
    const matched = Array.from(this.subscriptions.values()).filter(
      (s) => s.events.includes("*") || s.events.includes(event),
    );
    const queued: DeliveryAttempt[] = [];

    for (const sub of matched) {
      const delivery: DeliveryAttempt = {
        id: randomUUID(),
        subscriptionId: sub.id,
        event,
        payload,
        signature: signWebhookPayload(payload, sub.secret, nowIso),
        status: "QUEUED",
        attempts: 0,
        nextRetryDelayMs: 0,
        createdAt: nowIso,
      };
      this.deliveries.set(delivery.id, delivery);
      await this.publishToRabbitMq(delivery);
      queued.push(delivery);
    }
    return queued;
  }

  async replay(deliveryId: string): Promise<DeliveryAttempt> {
    const existing = this.deliveries.get(deliveryId);
    if (!existing) {
      throw new HttpException("Delivery not found", HttpStatus.NOT_FOUND);
    }
    existing.attempts += 1;
    const retry = computeBackoff(existing.attempts);
    existing.status = retry.shouldRetry ? "RETRY_SCHEDULED" : "DEAD_LETTER";
    existing.nextRetryDelayMs = retry.delayMs;
    await this.publishToRabbitMq(existing);
    return existing;
  }

  private async publishToRabbitMq(delivery: DeliveryAttempt): Promise<void> {
    const url = process.env.RABBITMQ_URL;
    if (!url) return;
    const conn = await amqp.connect(url);
    try {
      const ch = await conn.createChannel();
      await ch.assertQueue(this.queueName, { durable: true });
      ch.sendToQueue(this.queueName, Buffer.from(JSON.stringify(delivery)), { persistent: true });
      await ch.close();
    } finally {
      await conn.close();
    }
  }
}

@Controller("api/v1")
class WebhookRelayController {
  constructor(private readonly relay: WebhookRelayService) {}

  @Get("health")
  health() {
    return { status: "UP", subscriptions: this.relay.listSubscriptions().length };
  }

  @Post("subscriptions")
  createSubscription(@Body() body: { targetUrl: string; secret: string; events?: string[] }) {
    if (!body?.targetUrl || !body?.secret) {
      throw new HttpException("targetUrl and secret are required", HttpStatus.BAD_REQUEST);
    }
    return this.relay.registerSubscription(body.targetUrl, body.secret, body.events ?? ["*"]);
  }

  @Get("subscriptions")
  getSubscriptions() {
    return this.relay.listSubscriptions().map(({ secret: _omit, ...rest }) => rest);
  }

  @Post("events/dispatch")
  dispatch(@Body() body: { event: string; payload: Record<string, unknown> }) {
    if (!body?.event || !body?.payload) {
      throw new HttpException("event and payload are required", HttpStatus.BAD_REQUEST);
    }
    return this.relay.dispatch(body.event, body.payload);
  }

  @Get("deliveries")
  getDeliveries() {
    return this.relay.listDeliveries();
  }

  @Post("deliveries/:id/replay")
  replay(@Param("id") id: string) {
    return this.relay.replay(id);
  }
}

@Module({
  controllers: [WebhookRelayController],
  providers: [WebhookRelayService],
})
class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { cors: true });
  const port = Number(process.env.PORT ?? 3010);
  await app.listen(port);
  console.log(`ts-webhook-relay-hub listening on http://localhost:${port}`);
}

void bootstrap();
