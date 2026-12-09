import { HttpError } from "./security";

type Track = {
  object_key: string;
  filename: string;
  content_type: string;
  size: number;
};

const maxBytes = 12 * 1024 * 1024;
const audioPath = "/api/home-soundtrack/audio";

function trackJson(track: Track | null) {
  return Response.json({
    track: track && { name: track.filename, url: audioPath + "?v=" + track.object_key.split("/").at(-1) },
  }, { headers: { "Cache-Control": "no-store" } });
}

function identifyAudio(bytes: Uint8Array) {
  if (bytes.length < 16) throw new HttpError(400, "Arquivo de áudio inválido.");
  const tag = (offset: number, size: number) => String.fromCharCode(...bytes.subarray(offset, offset + size));
  if (tag(0, 4) === "RIFF" && tag(8, 4) === "WAVE") return "audio/wav";
  if (tag(0, 3) === "ID3" || (bytes[0] === 255 && (bytes[1] & 0xe0) === 0xe0 && (bytes[1] & 6) === 2)) return "audio/mpeg";
  throw new HttpError(400, "Envie uma música em MP3 ou WAV.");
}

function readRange(header: string, size: number) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2])) return;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end) return;
  return { offset: start, length: end - start + 1 };
}

export async function homeSoundtrackRoute(
  req: Request,
  db: D1Database,
  bucket: R2Bucket | undefined,
  ctx: ExecutionContext,
  readBytes: (req: Request, limit: number) => Promise<Uint8Array<ArrayBuffer>>,
  admin = false,
) {
  const current = await db.prepare("SELECT * FROM home_soundtrack WHERE id=1").first<Track>();
  const url = new URL(req.url);
  if (url.pathname.replace(/\/$/, "") === audioPath && ["GET", "HEAD"].includes(req.method)) {
    const version = url.searchParams.get("v");
    if (!current || !bucket || (version && version !== current.object_key.split("/").at(-1)))
      throw new HttpError(404, "Trilha indisponível.");
    const headers = new Headers({
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-store",
      "Content-Type": current.content_type,
      "Content-Length": String(current.size),
    });
    if (req.method === "HEAD") return new Response(null, { headers });
    const rangeHeader = req.headers.get("Range");
    const range = rangeHeader ? readRange(rangeHeader, current.size) : undefined;
    if (rangeHeader && !range) return new Response(null, {
      status: 416,
      headers: { "Accept-Ranges": "bytes", "Content-Range": "bytes */" + current.size },
    });
    const object = await bucket.get(current.object_key, range ? { range } : undefined);
    if (!object) throw new HttpError(404, "Trilha indisponível.");
    if (range) {
      headers.set("Content-Length", String(range.length));
      headers.set("Content-Range", `bytes ${range.offset}-${range.offset + range.length - 1}/${current.size}`);
    }
    return new Response(object.body, { status: range ? 206 : 200, headers });
  }
  if (req.method === "GET") return trackJson(current);
  if (!admin) throw new HttpError(405, "Método não permitido.");
  const remove = (key: string) => bucket?.delete(key).catch(error => {
    console.error("Home soundtrack cleanup failed", key, error);
  });
  if (req.method === "DELETE") {
    const removed = await db.prepare("DELETE FROM home_soundtrack WHERE id=1 RETURNING object_key").first<Pick<Track, "object_key">>();
    if (removed && bucket) ctx.waitUntil(remove(removed.object_key)!);
    return trackJson(null);
  }
  if (req.method !== "PUT") throw new HttpError(405, "Método não permitido.");
  if (!bucket) throw new HttpError(503, "O armazenamento da trilha está indisponível.");
  if (!["audio/mpeg", "audio/wav"].includes(req.headers.get("Content-Type") ?? ""))
    throw new HttpError(415, "Envie uma música em MP3 ou WAV.");
  const filename = (url.searchParams.get("name") ?? "").split(/[\\/]/).at(-1)?.trim().slice(0, 140);
  const bytes = await readBytes(req, maxBytes);
  const contentType = identifyAudio(bytes);
  const track = {
    object_key: "home-soundtrack/" + crypto.randomUUID(),
    filename: filename || (contentType === "audio/wav" ? "trilha.wav" : "trilha.mp3"),
    content_type: contentType,
    size: bytes.length,
  };
  const values = [track.object_key, track.filename, track.content_type, track.size];
  await bucket.put(track.object_key, bytes, { httpMetadata: { contentType } });
  try {
    const result = current
      ? await db.prepare("UPDATE home_soundtrack SET object_key=?, filename=?, content_type=?, size=? WHERE id=1 AND object_key=?")
        .bind(...values, current.object_key).run()
      : await db.prepare("INSERT OR IGNORE INTO home_soundtrack (object_key, filename, content_type, size, id) VALUES (?,?,?,?,1)")
        .bind(...values).run();
    if (!result.meta.changes) throw new HttpError(409, "A trilha mudou. Atualize a página e tente de novo.");
  } catch (error) {
    await remove(track.object_key);
    throw error;
  }
  if (current) ctx.waitUntil(remove(current.object_key)!);
  return trackJson(track);
}
