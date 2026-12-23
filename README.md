<div align="center">

# `ts-webhook-relay-hub` — Webhook Delivery Hub (NestJS + RabbitMQ)

**HMAC-SHA256 Signing · Timing-Safe Verification · Exponential Backoff Retries · RabbitMQ Queue · Manual Replay API**

[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white)](./.github/workflows/ci.yml)
[![NestJS](https://img.shields.io/badge/NestJS-10-E0234E?style=flat-square&logo=nestjs&logoColor=white)](https://nestjs.com/)
[![RabbitMQ](https://img.shields.io/badge/Queue-RabbitMQ-FF6600?style=flat-square&logo=rabbitmq&logoColor=white)](https://www.rabbitmq.com/)

</div>

---

## 🇺🇸 English
Secure webhook delivery hub built with **NestJS + TypeScript + RabbitMQ**. Signs outgoing payloads with **HMAC-SHA256** (verified via `crypto.timingSafeEqual`), publishes deliveries to a durable RabbitMQ queue, computes exponential backoff retries, and supports manual replay.

```bash
docker compose up --build
# Or locally:
npm install && npm run typecheck && npm test && npm run build
```

---

## 🇵🇹/🇧🇷 Português
Hub seguro de entrega de webhooks em **NestJS + TypeScript + RabbitMQ**. Assina payloads com **HMAC-SHA256** (`timingSafeEqual`), publica em fila durável RabbitMQ, calcula retries com *exponential backoff* e permite replay manual.

```bash
docker compose up --build
# Ou localmente:
npm install && npm run typecheck && npm test && npm run build
```
