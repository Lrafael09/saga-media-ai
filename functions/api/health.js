import { LIMITS, getUsage, isConfigured, json, reserveApiRequest } from "../_lib/budget.js";
export async function onRequestGet({ env }) {
  if (!isConfigured(env)) return json({ status: "locked", uploadsEnabled: false, protectionVerified: false, message: "Uploads bloqueados: falta configurar armazenamento, medidor de orçamento e chave privada." }, 503);
  try {
    await getUsage(env.BUDGET_DB);
    if (!await reserveApiRequest(env.BUDGET_DB)) return json({ status: "locked", uploadsEnabled: false, protectionVerified: true, message: "Limite interno de requisições atingido. Sistema pausado." }, 429);
    const usage = await getUsage(env.BUDGET_DB);
    return json({ status: "protected", uploadsEnabled: true, protectionVerified: true, limits: LIMITS, usage, message: "Proteção de orçamento ativa. Limites internos aplicados." });
  } catch {
    return json({ status: "locked", uploadsEnabled: false, protectionVerified: false, message: "Não foi possível verificar o orçamento. Operações que consomem recursos bloqueadas." }, 503);
  }
}
