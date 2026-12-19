const BASE_URL = process.env.OVERPAY_BASE_URL ?? "https://overpay.com";
const LISTING_ID =
  process.env.OVERPAY_LISTING_ID ?? "7d695e95-6c9c-5a26-a685-57fec7f8bfad";
const MODEL = process.env.OVERPAY_MODEL ?? "openai/gpt-5-mini";

export class ProviderError extends Error {}

const FAILED = new Set(["failed", "cancelled", "rejected"]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function generateText(prompt: string, timeoutMs: number): Promise<string> {
  const key = process.env.OVERPAY_API_KEY;
  if (!key) throw new ProviderError("missing_api_key");

  const deadline = Date.now() + timeoutMs;
  const left = () => Math.max(deadline - Date.now(), 1);
  const auth = { Authorization: `Bearer ${key}` };

  // 1) Place and pay the order
  const createRes = await fetch(`${BASE_URL}/api/v1/orders`, {
    method: "POST",
    headers: {
      ...auth,
      "Content-Type": "application/json",
      "Idempotency-Key": crypto.randomUUID(),
    },
    body: JSON.stringify({
      listing_id: LISTING_ID,
      buyer_note: JSON.stringify({ model: MODEL, prompt }),
      pay: "merchant_credits",
    }),
    signal: AbortSignal.timeout(left()),
  });
  if (!createRes.ok) throw new ProviderError(`create_${createRes.status}`);

  const created = await createRes.json();
  const orderId: string | undefined =
    created?.order?.id ?? created?.data?.id ?? created?.id ?? created?.order_id;
  if (!orderId) throw new ProviderError("no_order_id");
  if (created?.payment?.status === "failed") throw new ProviderError("payment_failed");

  // 2) Poll until the answer is delivered
  while (Date.now() < deadline) {
    const res = await fetch(`${BASE_URL}/api/v1/orders/${orderId}`, {
      headers: auth,
      signal: AbortSignal.timeout(left()),
    });
    if (!res.ok) throw new ProviderError(`read_${res.status}`);

    const order = (await res.json())?.data;
    if (order?.delivered_content) {
      const parsed = JSON.parse(order.delivered_content);
      if (parsed?.error || typeof parsed?.description !== "string") {
        throw new ProviderError("bad_delivery");
      }
      return parsed.description;
    }
    if (FAILED.has(order?.fulfillment_status)) {
      const code = order?.rejection?.reason_code ?? order?.fulfillment_status;
      const msg = order?.rejection?.message ?? "";
      throw new ProviderError(`order_${code}${msg ? `: ${msg}` : ""}`);
    }
    await sleep(Math.min(500, left()));
  }
  throw new ProviderError("timeout");
}