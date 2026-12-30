import { LIMITS, authorized, blockedReason, getUsage, isConfigured, json, monthKey } from "../_lib/budget.js";

const MAX_FILE_BYTES = 250 * 1024 * 1024; // 250 MB per file; well below the 1 GB total cap
const ALLOWED_PREFIXES = ["video/", "image/", "audio/"];

export async function onRequestPost({ request, env }) {
  if (!isConfigured(env)) {
    return json({ error: "Upload bloqueado: proteção de orçamento ainda não está configurada." }, 503);
  }
  if (!authorized(request, env)) {
    return json({ error: "Acesso não autorizado." }, 401);
  }

  const type = request.headers.get("content-type") || "";
  const fileName = request.headers.get("x-file-name") || "arquivo";
  const declaredSize = Number(request.headers.get("content-length") || 0);
  const mediaType = request.headers.get("x-media-type") || "";

  if (!type.includes("application/octet-stream") || !declaredSize || declaredSize > MAX_FILE_BYTES) {
    return json({ error: "Arquivo inválido ou maior que o limite individual de 250 MB." }, 413);
  }
  if (!ALLOWED_PREFIXES.some(prefix => mediaType.startsWith(prefix))) {
    return json({ error: "Tipo de arquivo não permitido. Envie vídeo, imagem ou áudio." }, 415);
  }

  let usage;
  try {
    usage = await getUsage(env.BUDGET_DB);
    const reason = blockedReason(usage);
    if (reason) return json({ error: reason, locked: true }, 429);

    // Reconcile with the bucket before reserving capacity. If listing fails or is truncated,
    // fail closed rather than guessing how much storage remains.
    let cursor;
    let actualBytes = 0;
    do {
      const page = await env.MEDIA_BUCKET.list({ cursor, limit: 1000 });
      if (page.truncated && !page.cursor) {
        return json({ error: "Não foi possível conferir todo o armazenamento. Upload bloqueado por segurança." }, 503);
      }
      for (const object of page.objects || []) actualBytes += Number(object.size || 0);
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);

    const nextBytes = Math.max(actualBytes, Number(usage.storage_bytes || 0)) + declaredSize;
    if (nextBytes > LIMITS.storageBytes) {
      return json({ error: "Upload bloqueado: atingiria ou ultrapassaria o limite interno de 1 GB." }, 429);
    }

    // Atomic reservation in D1. If the counters cannot be updated, no R2 write is attempted.
    const key = monthKey();
    const reservation = await env.BUDGET_DB.prepare(
      "UPDATE saga_budget SET storage_bytes = MAX(storage_bytes, ?) + ?, class_a_ops = class_a_ops + 2, api_requests = api_requests + 1, uploads = uploads + 1 WHERE month_key = ? AND MAX(storage_bytes, ?) + ? <= ? AND class_a_ops + 2 <= ? AND api_requests + 1 <= ? AND uploads + 1 <= ?"
    ).bind(actualBytes, declaredSize, key, actualBytes, declaredSize, LIMITS.storageBytes, LIMITS.classA, LIMITS.requests, LIMITS.uploads).run();

    if (!reservation.meta || reservation.meta.changes !== 1) {
      return json({ error: "Limite interno preventivo atingido ou reserva não confirmada. Upload bloqueado." }, 429);
    }

    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100) || "arquivo";
    const keyName = `media/${key}/${crypto.randomUUID()}-${safeName}`;
    const body = request.body;
    if (!body) throw new Error("Corpo vazio");

    try {
      await env.MEDIA_BUCKET.put(keyName, body, {
        httpMetadata: { contentType: mediaType },
        customMetadata: { originalName: safeName, source: "saga-media-ai" }
      });
    } catch (error) {
      // Keep the reservation consumed: uncertainty is treated conservatively to avoid overspending.
      throw error;
    }

    return json({ ok: true, key: keyName, size: declaredSize, message: "Arquivo recebido com proteção de orçamento." }, 201);
  } catch {
    return json({
      error: "Não foi possível confirmar e concluir a operação com segurança. Nenhum novo trabalho será iniciado."
    }, 503);
  }
}
