import { LIMITS, authorized, blockedReason, getUsage, isConfigured, json, monthKey } from "../_lib/budget.js";
const MAX_FILE_BYTES = 250 * 1024 * 1024;

export async function onRequestPost({ request, env }) {
  if (!isConfigured(env)) return json({ error: "Uploads desativados até a validação final do sistema. Nenhum arquivo será enviado." }, 503);
  if (!authorized(request, env)) return json({ error: "Acesso não autorizado." }, 401);
  const fileName = request.headers.get("x-file-name") || "arquivo";
  const declaredSize = Number(request.headers.get("x-file-size") || 0);
  const mediaType = request.headers.get("x-media-type") || "";
  if (!declaredSize || declaredSize > MAX_FILE_BYTES) return json({ error: "Arquivo inválido ou maior que 250 MiB. Upload bloqueado." }, 413);
  if (!["video/", "image/", "audio/"].some(prefix => mediaType.startsWith(prefix))) return json({ error: "Tipo de arquivo não permitido." }, 415);

  try {
    await getUsage(env.BUDGET_DB);
    // Reserve the list + put Class A operations and API request BEFORE touching R2.
    // Reservations are never refunded on uncertainty or failure.
    const key = monthKey();
    const opReservation = await env.BUDGET_DB.prepare(
      "UPDATE saga_budget SET class_a_ops = class_a_ops + 2, api_requests = api_requests + 1, updated_at = CURRENT_TIMESTAMP WHERE month_key = ? AND class_a_ops + 2 <= ? AND api_requests + 1 <= ?"
    ).bind(key, LIMITS.classA, LIMITS.requests).run();
    if (!opReservation.meta || opReservation.meta.changes !== 1) return json({ error: "Limite interno de Classe A ou requisições atingido. Sistema pausado." }, 429);

    const usage = await getUsage(env.BUDGET_DB);
    const reason = blockedReason(usage);
    if (reason) return json({ error: reason, locked: true }, 429);

    // One R2 list request only. If pagination is needed, fail closed.
    const page = await env.MEDIA_BUCKET.list({ limit: 1000 });
    if (page.truncated) return json({ error: "Mais de 1.000 objetos no bucket. Upload bloqueado até conferência segura." }, 503);
    const actualBytes = (page.objects || []).reduce((sum, object) => sum + Number(object.size || 0), 0);
    if (actualBytes + declaredSize > LIMITS.storageBytes) return json({ error: "Upload bloqueado: atingiria ou ultrapassaria o limite interno de 1 GB." }, 429);

    // Atomically reserve storage and upload count before the R2 write.
    const reservation = await env.BUDGET_DB.prepare(
      "UPDATE saga_budget SET storage_bytes = MAX(storage_bytes, ?) + ?, uploads = uploads + 1, updated_at = CURRENT_TIMESTAMP WHERE month_key = ? AND MAX(storage_bytes, ?) + ? <= ? AND uploads + 1 <= ?"
    ).bind(actualBytes, declaredSize, key, actualBytes, declaredSize, LIMITS.storageBytes, LIMITS.uploads).run();
    if (!reservation.meta || reservation.meta.changes !== 1) return json({ error: "Limite interno de armazenamento ou uploads atingido. Upload bloqueado." }, 429);

    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100) || "arquivo";
    const keyName = "media/" + key + "/" + crypto.randomUUID() + "-" + safeName;
    if (!request.body) throw new Error("Corpo vazio");
    let receivedBytes = 0;
    const guardedBody = request.body.pipeThrough(new TransformStream({
      transform(chunk, controller) {
        receivedBytes += chunk.byteLength;
        if (receivedBytes > declaredSize || receivedBytes > MAX_FILE_BYTES) {
          controller.error(new Error("Tamanho real excede o tamanho declarado."));
          return;
        }
        controller.enqueue(chunk);
      },
      flush(controller) {
        if (receivedBytes !== declaredSize) controller.error(new Error("Tamanho real diferente do declarado."));
      }
    }));
    await env.MEDIA_BUCKET.put(keyName, guardedBody, {
      httpMetadata: { contentType: mediaType },
      customMetadata: { originalName: safeName, source: "saga-media-ai" }
    });
    return json({ ok: true, key: keyName, size: receivedBytes, message: "Arquivo recebido com proteção de orçamento." }, 201);
  } catch {
    return json({ error: "Não foi possível confirmar e concluir a operação com segurança. O sistema foi pausado." }, 503);
  }
}
