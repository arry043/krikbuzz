# Technical description

The TypeScript monorepo uses pnpm and Turborepo. Next.js renders the match centre. NestJS serves HTTP and native WebSockets. Caddy handles public HTTPS. Nginx routes requests to the web service and two API hubs.

```text
Simulator or authorized advance
       ↓
Cricket engine → Prisma transaction → PostgreSQL delivery, state, settlement, outbox
                                                        ↓
                                                      Relay
                                              ↙                  ↘
                                    Redis Pub/Sub              Queued work
                                     ↙         ↘                    ↓
                                  API A       API B           AI and push worker
                                     ↘         ↙                    ↓
                                      Browsers              Stored results
```

The match row lock orders scoring and the closing of prediction windows. A user cannot submit a second pick for the same cycle, innings and over. The database retains the full history when a subscriber disconnects. Shared Redis state coordinates throttling across hubs.

See the [architecture decisions](../ARCHITECTURE.md), [database schema](../DATABASE_SCHEMA.md) and [API contract](../API_CONTRACT.md).
