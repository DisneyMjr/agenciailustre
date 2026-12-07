import { HttpError } from "./security";

export interface ClientLogoEnv {
  DB: D1Database;
  CLIENT_LOGOS?: R2Bucket;
}

type LogoRow = {
  id: string;
  name: string;
  href: string | null;
  object_key: string;
  position: number;
  visible: number;
  updated_at: string;
};

const logoId = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const publicImage = new RegExp("^/api/client-logos/(" + logoId + ")/image$");
const adminItem = new RegExp("^/api/admin/client-logos/(" + logoId + ")(/image)?$");
const adminPath = "/api/admin/client-logos";

function record(row: LogoRow, admin: boolean) {
  return {
    id: row.id,
    name: row.name,
    href: row.href,
    position: row.position,
    visible: Boolean(row.visible),
    updated_at: row.updated_at,
    image: (admin ? adminPath : "/api/client-logos") + "/" + row.id + "/image?v=" +
      encodeURIComponent(row.object_key.split("/").at(-1)!),
  };
}

function link(value: unknown) {
  if (value === "" || value == null) return null;
  if (typeof value !== "string" || value.length > 500) throw new HttpError(400, "Link inválido.");
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch { /* Return the same validation error for malformed URLs. */ }
  throw new HttpError(400, "Informe um link HTTPS.");
}

function decodeImage(value: unknown) {
  if (typeof value !== "string") throw new HttpError(400, "Envie uma imagem.");
  const match = value.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match || match[2].length > 800_000) throw new HttpError(400, "Use PNG, JPEG ou WebP de até 600 KB.");
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(match[2]), character => character.charCodeAt(0));
  } catch {
    throw new HttpError(400, "Imagem inválida.");
  }
  const type = match[1];
  const starts = (...signature: number[]) => signature.every((byte, index) => bytes[index] === byte);
  const valid = type === "image/png"
    ? starts(137, 80, 78, 71, 13, 10, 26, 10)
    : type === "image/jpeg"
      ? starts(255, 216, 255)
      : starts(82, 73, 70, 70) && String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP";
  if (!valid || bytes.length < 16) throw new HttpError(400, "Formato de imagem inválido.");
  return { type, bytes };
}

export async function clientLogosRoute(
  req: Request,
  env: ClientLogoEnv,
  admin: boolean,
  body: (req: Request, limit?: number) => Promise<unknown>,
  ctx: ExecutionContext,
) {
  const path = new URL(req.url).pathname.replace(/\/$/, "");
  const method = req.method;
  const item = (admin ? adminItem : publicImage).exec(path);
  const collection = path === (admin ? adminPath : "/api/client-logos");
  const json = (value: unknown, status = 200) => Response.json(value, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
  if (collection && method === "GET") {
    const rows = await env.DB.prepare(
      "SELECT * FROM client_logos " + (admin ? "" : "WHERE visible=1 ") + "ORDER BY position, id",
    ).all<LogoRow>();
    return json({ items: rows.results.map(row => record(row, admin)) });
  }
  if (!collection && !item) throw new HttpError(404, "Rota não encontrada.");
  const id = item?.[1] ?? crypto.randomUUID();
  const row = item ? await env.DB.prepare(
    "SELECT * FROM client_logos WHERE id=? " + (admin ? "" : "AND visible=1"),
  ).bind(id).first<LogoRow>() : null;
  if (item && !row) throw new HttpError(404, "Logomarca não encontrada.");
  const bucket = env.CLIENT_LOGOS;
  const clean = (key: string) => bucket!.delete(key).catch(() => {
    console.warn("client-logos: cleanup pending", key);
  });

  if (row && (item?.[2] || !admin) && ["GET", "HEAD"].includes(method)) {
    const bodyObject = method === "GET" ? await bucket?.get(row.object_key) : null;
    const object = method === "HEAD" ? await bucket?.head(row.object_key) : bodyObject;
    if (!object) throw new HttpError(404, "Imagem não encontrada.");
    return new Response(bodyObject?.body ?? null, { headers: {
      "Content-Type": object.httpMetadata?.contentType ?? "application/octet-stream",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ETag: object.httpEtag,
    } });
  }
  if (!admin || item?.[2]) throw new HttpError(405, "Método não permitido.");
  if (row && method === "GET") return json(record(row, true));
  if (row && method === "DELETE") {
    const deleted = await env.DB.prepare("DELETE FROM client_logos WHERE id=? RETURNING *")
      .bind(id).first<LogoRow>();
    if (!deleted) throw new HttpError(404, "Logomarca não encontrada.");
    if (bucket) ctx.waitUntil(clean(deleted.object_key));
    return json(record(deleted, true));
  }
  if (!(collection && method === "POST") && !(row && method === "PUT")) {
    throw new HttpError(405, "Método não permitido.");
  }

  const input = await body(req, 810_000) as Record<string, unknown> | null;
  if (!input || typeof input !== "object") throw new HttpError(400, "Dados inválidos.");
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const position = input.position;
  const visible = input.visible;
  if (!name || name.length > 100 || typeof position !== "number" ||
      !Number.isInteger(position) || position < 0 || position > 9999 ||
      typeof visible !== "boolean") throw new HttpError(400, "Confira nome, posição e visibilidade.");
  const href = link(input.href);
  let objectKey = row?.object_key;
  let uploaded: string | undefined;
  if (input.upload != null || !objectKey) {
    if (!bucket) throw new HttpError(503, "O armazenamento das logomarcas está indisponível.");
    const { type, bytes } = decodeImage(input.upload);
    uploaded = "client-logos/" + id + "/" + crypto.randomUUID();
    await bucket.put(uploaded, bytes, { httpMetadata: { contentType: type } });
    objectKey = uploaded;
  }
  const revision = new Date().toISOString() + "/" + crypto.randomUUID();
  let updated: LogoRow | null;
  try {
    if (row) {
      if (input.updated_at !== row.updated_at) throw new HttpError(409, "O registro mudou. Reabra a logomarca.");
      updated = await env.DB.prepare(
        "UPDATE client_logos SET name=?, href=?, object_key=?, position=?, visible=?, updated_at=? WHERE id=? AND updated_at=? RETURNING *",
      ).bind(name, href, objectKey, position, Number(visible), revision, id, row.updated_at).first<LogoRow>();
      if (!updated) throw new HttpError(409, "O registro mudou. Reabra a logomarca.");
    } else {
      updated = await env.DB.prepare(
        "INSERT INTO client_logos (id,name,href,object_key,position,visible,updated_at) VALUES (?,?,?,?,?,?,?) RETURNING *",
      ).bind(id, name, href, objectKey, position, Number(visible), revision).first<LogoRow>();
    }
    if (!updated) throw new HttpError(500, "Não foi possível salvar a logomarca.");
  } catch (error) {
    if (uploaded) await clean(uploaded);
    throw error;
  }
  if (row && uploaded) ctx.waitUntil(clean(row.object_key));
  return json(record(updated, true), row ? 200 : 201);
}
