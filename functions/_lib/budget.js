// SAGA MEDIA AI — fail-closed budget gate.
// Uploads stay disabled unless all required bindings and the private upload token exist.
export const LIMITS = Object.freeze({
  storageBytes: 1 * 1024 * 1024 * 1024, // exactly 1 GiB internal ceiling
  classA: 10_000,                       // internal monthly ceiling, far below R2 free quota
  classB: 100_000,                      // reserved for future reads/downloads
  requests: 5_000,                      // internal monthly API request ceiling
  uploads: 500                          // internal monthly upload ceiling
});

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

export function monthKey() {
  return new Date().toISOString().slice(0, 7);
}

export function isConfigured(env) {
  return Boolean(env.MEDIA_BUCKET && env.BUDGET_DB && env.SAGA_UPLOAD_TOKEN);
}

export function authorized(request, env) {
  const header = request.headers.get("authorization") || "";
  return Boolean(env.SAGA_UPLOAD_TOKEN) && header === `Bearer ${env.SAGA_UPLOAD_TOKEN}`;
}

export async function getUsage(db) {
  const key = monthKey();
  await db.prepare(
    "INSERT OR IGNORE INTO saga_budget (month_key, storage_bytes, class_a_ops, class_b_ops, api_requests, uploads) VALUES (?, 0, 0, 0, 0, 0)"
  ).bind(key).run();
  return db.prepare(
    "SELECT month_key, storage_bytes, class_a_ops, class_b_ops, api_requests, uploads FROM saga_budget WHERE month_key = ?"
  ).bind(key).first();
}

export function blockedReason(usage) {
  if (!usage) return "Não foi possível confirmar o orçamento. Operação bloqueada.";
  if (usage.storage_bytes >= LIMITS.storageBytes) return "Limite interno de armazenamento de 1 GB atingido.";
  if (usage.class_a_ops >= LIMITS.classA - 2) return "Limite interno preventivo de operações Classe A atingido.";
  if (usage.class_b_ops >= LIMITS.classB) return "Limite interno preventivo de operações Classe B atingido.";
  if (usage.api_requests >= LIMITS.requests) return "Limite interno de requisições atingido.";
  if (usage.uploads >= LIMITS.uploads) return "Limite interno mensal de uploads atingido.";
  return null;
}
