# Paddle sandbox: click-by-click setup (#717)

For the owner. Nothing here has been done for you: it needs your accounts, so Claude cannot do it. Paddle's dashboard menus are
named from its documentation and may be labelled a little differently; the names of the values are what matter. The code side is
built (the `checkout` and `paddle-webhook` Supabase functions, the pay page). With none of the values below set, the
app still works and the pay page says it can't take payment.

**Test mode only.** Everything below uses Paddle's **sandbox**, a separate test copy of Paddle with its own account,
keys and fake cards. No real money moves. Going live later is a second, separate pass (a live account, live keys,
`PADDLE_API_BASE` changed); this list does not cover it.

**Never paste a secret into GitHub (issues, comments, pull requests), chat or a file in the repo.** Secrets go only
into the two places named in step 7. The repository is public.

Before you start, have to hand: the address of the web app you want to test on (called `<app address>` below, for
example the Cloudflare preview address, no `/` at the end) and the address of your hosted Supabase project (called
`<project ref>`: the short id in its dashboard address, `https://<project ref>.supabase.co`).

## Values you will collect

Fill this in as you go (on paper or in your password manager, not in the repo):

| #   | Value                  | Where you get it | Secret?               |
| --- | ---------------------- | ---------------- | --------------------- |
| A   | Product id (`pro_...`) | step 2           | no                    |
| B   | Price id (`pri_...`)   | step 2           | no                    |
| C   | Client-side token      | step 5           | no (public by design) |
| D   | API key                | step 4           | **yes**               |
| E   | Webhook secret         | step 6           | **yes**               |
| F   | `<app address>`        | you choose       | no                    |

## 1. Make the sandbox account

1. Go to Paddle's sandbox sign-up page (search "Paddle sandbox sign up"; the address starts with `sandbox-`). It is
   a different site and a different account from live Paddle. Use any email you own.
2. Sign up and confirm the email. Choose "Billing" if asked which Paddle product. Skip any "go live" or business
   verification prompts: the sandbox needs none.

## 2. Create the Full Game product and price

1. In the sandbox dashboard: **Catalog → Products → New product**.
2. Name: `Terminal Dusk: Full Game`. Tax category: "Standard digital goods" (or the closest). Save.
3. Copy the product id (starts `pro_`). This is **A**.
4. On the product page, **New price**:
   - Description: `Full Game`.
   - Billing: **One-time** (not recurring). Quantity limit 1 if offered.
   - Amount: **the price you choose.** That is an open design question and Claude has not picked a
     number. For the test only, any amount works, and you can change the price later by making a new price and
     repeating step 7 for `PADDLE_PRICE_ID` (B).
5. Save and copy the price id (starts `pri_`). This is **B**.

The checkout function checks that price B belongs to product A and refuses to sell otherwise, so the two must match.
The webhook gives a copy automatically only for an order at price B; an order for the product at any other price waits
for you to settle.

**If you change the price later:** make the new price, put its id in `PADDLE_PRICE_ID` (step 7), then archive the old
price in Paddle. An order that was still open at the old price lands in the waiting list:
`node tools/unmatched-receipts.mjs list` shows it with the reason `otherPrice`. It can also show an order that already has its copy:
`grant` then says so and clears it.

## 3. Allow the app's address as the checkout domain

1. **Checkout → Checkout settings → Approved domains** (the page may be called "Website approval" or "Payment link
   domain" in newer dashboards; it is the list of sites allowed to open Paddle checkout).
2. Add `<app address>` (F) and save. If the dashboard asks for a **default payment link**, set it to
   `<app address>/pay/` (with the trailing `/pay/`): the server creates each order with that checkout address.
3. Paddle may take a minute to approve a sandbox domain; sandbox domains are normally approved at once.

## 4. Make the API key (secret)

1. **Developer tools → Authentication → API keys → New API key.**
2. Name: `terminal-dusk-functions`. Permissions needed: **read Prices; write Transactions** (the function reads the
   price and creates a transaction). Give no more than that if the dashboard lets you choose.
3. Save, then copy the key at once: Paddle shows it once. This is **D**. Do not put it anywhere but step 7.

## 5. Get the client-side token (public)

1. Same page, **Client-side tokens → New client-side token.**
2. Name: `terminal-dusk-pay-page`. Copy the token (starts `test_`). This is **C**. Unlike D it is meant to be
   public: it ships inside the web app.

## 6. Add the webhook destination (secret comes from here)

Paddle tells the server about paid orders, refunds and chargebacks by calling a web address.

1. **Developer tools → Notifications → New destination.**
2. Type: **Webhook**. Description: `terminal-dusk paddle-webhook`.
3. URL: `https://<project ref>.supabase.co/functions/v1/paddle-webhook`
4. Events to tick (exactly these four; the function ignores others): `transaction.paid`, `transaction.completed`,
   `adjustment.created`, `adjustment.updated`.
5. Save. Open the destination and copy its **secret key** (called "Secret key" or "Endpoint secret"). This is **E**.

## 7. Put each value in its place

Nothing goes in the repository. Two places only.

**a) Supabase function secrets** (Supabase dashboard → your project → **Edge Functions → Secrets → Add new
secret**; or, from a terminal logged in to Supabase,
`supabase secrets set NAME=value --project-ref <project ref>`, one value at a time):

| Secret name             | Value                            | Read by (file)                                                                       |
| ----------------------- | -------------------------------- | ------------------------------------------------------------------------------------ |
| `PADDLE_API_BASE`       | `https://sandbox-api.paddle.com` | `packages/server/supabase/functions/checkout/index.ts`                               |
| `PADDLE_API_KEY`        | D                                | `packages/server/supabase/functions/checkout/index.ts`                               |
| `PADDLE_PRICE_ID`       | B                                | `checkout/index.ts` and `packages/server/supabase/functions/paddle-webhook/index.ts` |
| `PADDLE_PRODUCT_ID`     | A                                | `checkout/index.ts` and `packages/server/supabase/functions/paddle-webhook/index.ts` |
| `PADDLE_WEBHOOK_SECRET` | E                                | `packages/server/supabase/functions/paddle-webhook/index.ts`                         |
| `APP_URL`               | F (no `/` at the end)            | `checkout/index.ts` (also `sweep-turn-alerts/index.ts` for emails)                   |

`SUPABASE_URL` and the database key (`SUPABASE_SECRET_KEYS`, or `SUPABASE_SERVICE_ROLE_KEY` on an older project), which
both functions also read, are provided by Supabase itself: do not add them. `APP_URL` may already be set if turn-alert emails are; keep it if it is the same address.
Without all of `PADDLE_API_BASE`, `PADDLE_API_KEY`, `PADDLE_PRICE_ID`, `PADDLE_PRODUCT_ID` and `APP_URL` the
`checkout` function answers 503 ("checkout unavailable"). Without `PADDLE_WEBHOOK_SECRET` the webhook refuses every
call, so no purchase is ever recorded. If a function still answers as if a secret were missing right after you add it, redeploy that function from the Supabase dashboard (Edge Functions → the function → Redeploy) or wait a minute.

**b) GitHub Actions variable** (GitHub → the repository → **Settings → Secrets and variables → Actions →
Variables tab → New repository variable**, a _variable_, not a secret):

| Variable name              | Value | Read by (file)                                                                                           |
| -------------------------- | ----- | -------------------------------------------------------------------------------------------------------- |
| `VITE_PADDLE_CLIENT_TOKEN` | C     | `packages/app/src/platform/pay/payMain.ts`, through the preview build in `.github/workflows/preview.yml` |

`VITE_PADDLE_ENV` (`sandbox`) is set by the workflow itself, not by you. The preview workflow reads the variable
at each build. After it is set, run the **preview deploy** again (push to main, or re-run the latest run of the "preview" workflow) so
the web app is rebuilt with the token.

## 8. Check it worked

1. **Functions answer.** Supabase dashboard → Edge Functions → `checkout`, `paddle-webhook` → Logs. No
   "Missing environment variable" or 503 lines after the next step.
2. **Webhook reaches Supabase.** Paddle dashboard → Developer tools → Notifications → your destination →
   **Send test event** (or "Simulate"), event `transaction.completed`. The delivery should show a reply of **200** (a test
   event for some other product is answered "ignored", and one for product A at a made-up price "unmatched"; both are right). **401** means E (the webhook secret) is
   wrong or unset; 404 means the address in step 6 is wrong; 500 "not configured" means `PADDLE_PRODUCT_ID` or
   `PADDLE_PRICE_ID` is unset.
3. **A full test purchase.** Open the web app at F, sign in with a test account, press the buy button for the full
   game. The pay page opens Paddle's checkout. Pay with Paddle's sandbox test card (see Paddle's "Test payment
   methods" page; at the time of writing `4242 4242 4242 4242`, any future expiry, any 3-digit code, any name and
   postcode). Never use a real card in the sandbox.
4. **Entitlement arrives.** After paying, the app returns to the game and, within a few seconds, shows the full
   game as owned. In Paddle → Notifications → your destination → **Logs**, the `transaction.completed` delivery
   shows 200.
5. **Refund check (optional).** In Paddle → Transactions → your test order → **Refund**; the game should lose the
   full-game entitlement after the `adjustment.*` delivery.

If the pay page says it "can't take payment", C is not in the build yet (the variable is unset, or the preview not
redeployed). If checkout says unavailable, a function secret in step 7a is missing or the price (B) is not on the
product (A). Tell Claude which of these you see, never the key values.

## Every environment name the payment code reads

Complete list from the code (checked 10 Dec 2026 against `packages/server/src`, `packages/server/supabase/functions`
and `packages/app/src`). Tests set their own made-up values and are not listed.

| Name                        | Kind                                     | File that reads it                                                                                 |
| --------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `PADDLE_API_BASE`           | Supabase function secret                 | `packages/server/src/checkoutEdge.ts`, `functions/checkout/index.ts`                               |
| `PADDLE_API_KEY`            | **secret**                               | same                                                                                               |
| `PADDLE_PRICE_ID`           | Supabase function secret (not sensitive) | `checkoutEdge.ts`, `packages/server/src/paddleWebhookEdge.ts`, `functions/paddle-webhook/index.ts` |
| `PADDLE_PRODUCT_ID`         | Supabase function secret (not sensitive) | `checkoutEdge.ts`, `packages/server/src/paddleWebhookEdge.ts`, `functions/paddle-webhook/index.ts` |
| `PADDLE_WEBHOOK_SECRET`     | **secret**                               | `paddleWebhookEdge.ts`, `functions/paddle-webhook/index.ts`                                        |
| `APP_URL`                   | Supabase function secret (not sensitive) | `checkoutEdge.ts`, `functions/sweep-turn-alerts/index.ts`                                          |
| `SUPABASE_URL`              | given by Supabase                        | `functions/checkout/index.ts`, `functions/paddle-webhook/index.ts`                                 |
| `SUPABASE_SECRET_KEYS`      | given by Supabase; **secret**            | `packages/server/src/serverKey.ts`                                                                 |
| `SUPABASE_SERVICE_ROLE_KEY` | the same on an older project; **secret** | same                                                                                               |
| `VITE_PADDLE_CLIENT_TOKEN`  | GitHub Actions variable, public          | `packages/app/src/platform/pay/payMain.ts`                                                         |
| `VITE_PADDLE_ENV`           | set by the preview workflow (`sandbox`)  | `packages/app/src/platform/pay/payMain.ts`                                                         |
