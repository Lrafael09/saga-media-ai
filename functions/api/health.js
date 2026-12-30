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
    const usage = await getUsage(env.BUDGET_DB);
    if (!usage || usage.storage_bytes >= LIMITS.storageBytes ||
        usage.class_a_ops >= LIMITS.classA - 2 ||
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
      limits: LIMITS, usage, message: "Medidor de orçamento ativo. Limites internos aplicados."
    });
  } catch {
    return json({
      status: "locked", uploadsEnabled: false, protectionVerified: false,
      message: "Não foi possível verificar os limites. Operações que consomem recursos bloqueadas."
    }, 503);
  }
}
