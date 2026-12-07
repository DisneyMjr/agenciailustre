import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { extname, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const worker = (await import("./worker/index.js")).default;
const sqlite = new DatabaseSync(":memory:");
sqlite.exec("PRAGMA foreign_keys=ON");
for (const filename of readdirSync(new URL("./migrations/", import.meta.url)).filter(name => name.endsWith(".sql")).sort()) {
  sqlite.exec(readFileSync(new URL("./migrations/" + filename, import.meta.url), "utf8"));
}
const db = {
  prepare(sql) {
    const query = sqlite.prepare(sql);
    function bind(...args) {
      return {
        bind,
        first: async key => {
          const row = query.get(...args);
          return (key ? row?.[key] : row) ?? null;
        },
        all: async () => ({ success: true, results: query.all(...args) }),
        run: async () => ({ success: true, meta: query.run(...args) }),
      };
    }
    return bind();
  },
  async batch(items) {
    sqlite.exec("BEGIN");
    try {
      const results = [];
      for (const item of items) results.push(await item.run());
      sqlite.exec("COMMIT");
      return results;
    } catch (error) {
      sqlite.exec("ROLLBACK");
      throw error;
    }
  },
};
const objects = new Map();
const r2 = {
  async put(key, bytes, { httpMetadata }) {
    const data = Buffer.from(bytes);
    const httpEtag = '"' + createHash("sha256").update(data).digest("hex") + '"';
    objects.set(key, { data, httpEtag, httpMetadata });
  },
  async get(key, options) {
    const entry = objects.get(key);
    if (!entry) return null;
    const range = options?.range;
    return { ...entry, body: range ? entry.data.subarray(range.offset, range.offset + range.length) : entry.data };
  },
  async head(key) { return objects.get(key); },
  async delete(key) { objects.delete(key); },
};

const assetRoot = fileURLToPath(new URL("./dist/", import.meta.url));
function readAsset(name) {
  const path = resolve(assetRoot, name);
  if (relative(assetRoot, path).startsWith("..")) return;
  try { return readFileSync(path); } catch (error) {
    if (error.code !== "ENOENT" && error.code !== "EISDIR") throw error;
  }
}
const mime = {
  ".js": "text/javascript", ".css": "text/css", ".html": "text/html; charset=UTF-8",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png",
  ".wasm": "application/wasm", ".woff2": "font/woff2", ".txt": "text/plain",
};
const env = {
  DB: db, CLIENT_LOGOS: r2, BOOTSTRAP_TOKEN: "local-ilustre-preview-bootstrap",
  ASSETS: { async fetch(request) {
    let path = new URL(request.url).pathname.slice(1);
    if (!extname(path)) path = "index.html";
    const asset = readAsset(path);
    return asset ? new Response(asset, { headers: { "Content-Type": mime[extname(path)] ?? "application/octet-stream" } })
      : new Response("Build da prévia indisponível.", { status: 404 });
  } },
};
const ctx = { waitUntil(promise) { Promise.resolve(promise).catch(console.error); } };
const port = Number(process.env.ILUSTRE_PREVIEW_PORT ?? 8787);
const origin = "http://127.0.0.1:" + port;
const setup = await worker.fetch(new Request(origin + "/api/setup", {
  method: "POST", headers: { Origin: origin, "Content-Type": "application/json" },
  body: JSON.stringify({
    token: env.BOOTSTRAP_TOKEN, name: "Admin Prévia", email: "preview@ilustre.test", password: "Ilustre-Preview-2026",
  }),
}), env, ctx);
if (!setup.ok) throw new Error("Preview setup: " + setup.status + " " + await setup.text());
createServer(async (incoming, outgoing) => {
  try {
    const url = new URL(incoming.url, origin);
    const chunks = [];
    for await (const chunk of incoming) chunks.push(chunk);
    const response = await worker.fetch(new Request(url, {
      method: incoming.method, headers: incoming.headers, body: chunks.length ? Buffer.concat(chunks) : undefined,
    }), env, ctx);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    outgoing.writeHead(500).end();
  }
}).listen(port, "127.0.0.1", () => {
  console.log("Prévia da Agência Ilustre " + origin);
  if (process.platform === "win32") {
    const browser = spawn("rundll32.exe", ["url.dll,FileProtocolHandler", origin], { windowsHide: true, stdio: "ignore" });
    browser.on("error", () => console.log("Abra " + origin + " no navegador."));
  }
});
