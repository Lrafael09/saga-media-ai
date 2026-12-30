import { LIMITS, getUsage, isConfigured, json, reserveApiRequest } from "../_lib/budget.js";

export async function onRequestGet({ env }) {
  if (!isConfigured(env)) return json({
    status: "locked", uploadsEnabled: false, protectionVerified: false,
    message: "Uploads pausados: armazenamento e medidor ainda não estão configurados."
  }, 503);
  try {
    await getUsage(env.BUDGET_DB);
    if (!await reserveApiRequest(env.BUDGET_DB)) return json({
      status: "locked", uploadsEnabled: false, protectionVerified: true,
      message: "Limite interno de requisições atingido. Sistema pausado."
    }, 429);

    // Count the R2 listing against the internal Class A ceiling.
    const op = await env.BUDGET_DB.prepare(
      "UPDATE saga_budget SET class_a_ops = class_a_ops + 1, updated_at = CURRENT_TIMESTAMP WHERE month_key = ? AND class_a_ops < ?"
    ).bind(new Date().toISOString().slice(0, 7), LIMITS.classA).run();
    if (!op.meta || op.meta.changes !== 1) return json({
      status: "locked", uploadsEnabled: false, protectionVerified: true,
      message: "Limite preventivo de operações Classe A atingido. Sistema pausado."
    }, 429);

    // Reconcile the live occupied space so objects expired by the 24h lifecycle
    // stop counting against the active-storage ceiling.
    const page = await env.MEDIA_BUCKET.list({ limit: 1000 });
    if (page.truncated) return json({
      status: "locked", uploadsEnabled: false, protectionVerified: false,
      message: "Não foi possível conferir todos os arquivos. Uploads pausados por segurança."
    }, 503);
    const actualBytes = (page.objects || []).reduce((sum, object) => sum + Number(object.size || 0), 0);
    await env.BUDGET_DB.prepare(
      "UPDATE saga_budget SET storage_bytes = ?, updated_at = CURRENT_TIMESTAMP WHERE month_key = ?"
    ).bind(actualBytes, new Date().toISOString().slice(0, 7)).run();

    const usage = await getUsage(env.BUDGET_DB);
    if (!usage || usage.storage_bytes >= LIMITS.storageBytes ||
        usage.class_a_ops >= LIMITS.classA - 1 ||
        usage.class_b_ops >= LIMITS.classB ||
        usage.api_requests >= LIMITS.requests ||
        usage.uploads >= LIMITS.uploads) {
      return json({
        status: "locked", uploadsEnabled: false, protectionVerified: true,
        limits: LIMITS, usage, message: "Um limite interno foi atingido. Sistema pausado."
      }, 429);
    }
    return json({
      status: "protected", uploadsEnabled: true, protectionVerified: true,
      limits: LIMITS, usage, message: "Armazenamento temporário ativo. Arquivos de mídia expiram após 24 horas."
    });
  } catch (error) {
    console.error("SAGA_HEALTH_CHECK_FAILED", error?.name || "Error");
    return json({
      status: "locked", uploadsEnabled: false, protectionVerified: false,
      message: "Não foi possível verificar os limites. Operações que consomem recursos bloqueadas."
    }, 503);
  }
}
