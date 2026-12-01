-- What an unmatched receipt tells a person settling it (#801): the paddle-webhook function now keeps, beside the
-- receipt and reason, the order's amount, its currency and Paddle's customer id, so tools/unmatched-receipts.mjs can
-- show which buyer it was. No email or name is kept: Paddle's order carries none, and the customer id is only a
-- reference the owner can look up in Paddle. Each column is empty for older rows and for a detail Paddle didn't send.
--   amount      what was paid, in the currency's smallest unit (cents for USD), as Paddle's details.totals.grand_total
--   currency    the three-letter currency code, as Paddle's currency_code
--   buyer_hint  Paddle's customer id (ctm_...)
-- The table keeps its row-level security and its revoked client rights from 20261030000000_paddle_receipts.sql.

alter table public.checkout_unmatched
  add column amount bigint check (amount >= 0),
  add column currency text check (currency ~ '^[A-Z]{3}$'),
  add column buyer_hint text check (buyer_hint ~ '^ctm_[a-z0-9]{1,64}$');
