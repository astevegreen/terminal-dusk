-- One more reason an order can wait in checkout_unmatched (docs/architecture.md, Decision 5, "Accounts and
-- purchases"): 'otherPrice', a paid order for the full game at a price other than the configured one. Everything else
-- about the table stays, and grant_unmatched_receipt settles such a row like any other.
-- The check was written inline in 20261030000000_paddle_receipts.sql, so it has the name Postgres gave it.
alter table public.checkout_unmatched drop constraint checkout_unmatched_reason_check;
alter table public.checkout_unmatched add constraint checkout_unmatched_reason_check
  check (reason in ('noPlayerId', 'badPlayerId', 'unknownPlayer', 'otherPrice'));
