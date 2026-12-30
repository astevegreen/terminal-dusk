---
paths:
  - "packages/server/**"
---
# Server rules
- `submit` is the only code that writes match state. It calls MatchHost and saves in one transaction.
- Every update is guarded by `where seq = expectedSeq`.
- `match_secret` has no read policies at all. Never add one, and never select from it in client-facing code.
- Never log state, seeds, hands or tokens. Log match IDs and seq numbers only.
- Scheduled jobs must be safe to run twice (idempotent).
- Joining a ranked match checks the entitlement for the caller's platform. Every path that creates or joins an online
  match checks the player's limit of online games (1 free, 20 with an entitlement) in the same database step that
  saves it (docs/architecture.md, "The free and paid limits").
- Every migration has a test that applies it to an empty database.
