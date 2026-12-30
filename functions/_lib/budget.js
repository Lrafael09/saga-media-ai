// SAGA MEDIA AI — fail-closed budget gate.
export const LIMITS = Object.freeze({
  storageBytes: 1_000_000_000, // exactly 1 GB decimal
  classA: 10_000,
  classB: 100_000,
  requests: 5_000,
  uploads: 500
});
export function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}
export function monthKey() { return new Date().toISOString().slice(0, 7); }
export function isConfigured(env) { return Boolean(env.MEDIA_BUCKET && env.BUDGET_DB && env.SAGA_UPLOAD_TOKEN && env.SAGA_UPLOADS_ENABLED === 'true'); }
export function authorized(request, env) {
  return Boolean(env.SAGA_UPLOAD_TOKEN) && (request.headers.get("authorization") || "") === ("Bearer " + env.SAGA_UPLOAD_TOKEN);
}
export async function getUsage(db) {
  const key = monthKey();
  await db.prepare("INSERT OR IGNORE INTO saga_budget (month_key, storage_bytes, class_a_ops, class_b_ops, api_requests, uploads) VALUES (?, 0, 0, 0, 0, 0)").bind(key).run();
  return db.prepare("SELECT month_key, storage_bytes, class_a_ops, class_b_ops, api_requests, uploads FROM saga_budget WHERE month_key = ?").bind(key).first();
}
export async function reserveApiRequest(db) {
  const result = await db.prepare("UPDATE saga_budget SET api_requests = api_requests + 1, updated_at = CURRENT_TIMESTAMP WHERE month_key = ? AND api_requests < ?").bind(monthKey(), LIMITS.requests).run();
  return Boolean(result.meta && result.meta.changes === 1);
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
