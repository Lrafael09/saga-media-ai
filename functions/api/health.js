import { LIMITS, getUsage, isConfigured, json } from "../_lib/budget.js";

export async function onRequestGet({ env }) {
  // Never claim that the system is protected when its enforcement dependencies are missing.
  if (!isConfigured(env)) {
    return json({
      status: "locked",
      uploadsEnabled: false,
      protectionVerified: false,
      message: "Uploads bloqueados: falta configurar o armazenamento, o medidor de orçamento e a chave privada."
    }, 503);
  }

  try {
    const usage = await getUsage(env.BUDGET_DB);
    return json({
      status: "protected",
      uploadsEnabled: true,
      protectionVerified: true,
      limits: LIMITS,
      usage,
      message: "Proteção de orçamento ativa. Limites internos aplicados."
    });
  } catch {
    return json({
      status: "locked",
      uploadsEnabled: false,
      protectionVerified: false,
      message: "Não foi possível verificar o orçamento. Todas as operações que consomem recursos foram bloqueadas."
    }, 503);
  }
}
