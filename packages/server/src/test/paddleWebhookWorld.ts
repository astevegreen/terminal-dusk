// A test world for the Paddle webhook: its deps over an in-memory entitlement store in which only PLAYER exists, and
// what the handler logged and which players it looked up. `change` puts other deps in place.
import { MemoryEntitlementStore } from "../entitlementStore.ts";
import { handlePaddleWebhook } from "../paddleWebhookHandler.ts";
import type { PaddleWebhookDeps } from "../paddleWebhookHandler.ts";
import { PLAYER, PRICE, PRODUCT, SECRET, SIGNED_AT_MS, signed } from "./paddle.ts";

export function webhookWorld(change: Partial<PaddleWebhookDeps> = {}) {
  const store = new MemoryEntitlementStore();
  const log: string[] = [];
  const asked: string[] = [];
  const deps: PaddleWebhookDeps = {
    secret: SECRET,
    productId: PRODUCT,
    priceId: PRICE,
    now: () => SIGNED_AT_MS,
    receipts: store,
    playerExists: async (id) => (asked.push(id), id === PLAYER),
    log: (line) => log.push(line),
    ...change,
  };
  /** Signs `body`, sends it, and gives the reply's status and parsed body. */
  const send = async (body: string) => {
    const reply = await handlePaddleWebhook(deps, await signed(body));
    return { status: reply.status, ...(JSON.parse(reply.body) as { ok: boolean; outcome: string }) };
  };
  return { deps, store, log, asked, send, owned: () => store.forPlayer(PLAYER) };
}
