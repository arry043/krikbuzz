# PHASE-08 Hosting & Cost Evaluation

| Option                                                         | Monthly Cost  | WebSocket & Multi-Container Support      | Notes                                                                                                                 |
| -------------------------------------------------------------- | ------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Single VPS (2 vCPU / 4 GB RAM, e.g. Hetzner CX22 / DO Droplet) | ~\$5–\$12/mo  | Full (`compose.prod.yaml` + Nginx + TLS) | Recommended for Krikbuzz Live (`api-a`, `api-b`, `postgres`, `redis`, `simulator`, `relay`, `worker`, `web`, `proxy`) |
| Managed PaaS + Managed DB/Redis                                | ~\$25–\$60/mo | Requires WS-capable ingress              | Higher cost; unnecessary for single-node evaluation                                                                   |

_No paid infrastructure was provisioned; awaiting explicit owner authorization._
