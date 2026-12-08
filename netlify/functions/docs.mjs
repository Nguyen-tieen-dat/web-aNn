import { getStore } from "@netlify/blobs";

const store = getStore("learning-documents");
const INDEX_KEY = "docs:index";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

async function readIndex() {
  return (await store.get(INDEX_KEY, { type: "json" })) || [];
}
async function saveIndex(items) {
  await store.setJSON(INDEX_KEY, items);
}
function isAdmin(request) {
  const configuredUser = process.env.ADMIN_USERNAME || "admin";
  const configuredKey = process.env.ADMIN_KEY || "";
  return !!configuredKey &&
    request.headers.get("x-admin-user") === configuredUser &&
    request.headers.get("x-admin-key") === configuredKey;
}
function safeFilename(name) {
  return String(name || "tai-lieu").replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 180);
}

export default async (request) => {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const fileRef = url.searchParams.get("file");

  // Public view/download endpoint. It only returns files in the published library.
  if (method === "GET" && fileRef) {
    const item = (await readIndex()).find((d) => d.ref === fileRef);
    if (!item) return json({ error: "not-found" }, 404);
    const data = await store.get(`file:${fileRef}`, { type: "arrayBuffer" });
    if (!data) return json({ error: "not-found" }, 404);
    const headers = new Headers({
      "content-type": item.mime || "application/octet-stream",
      "content-length": String(data.byteLength),
      "x-content-type-options": "nosniff",
      "cache-control": "public, max-age=300"
    });
    const disposition = url.searchParams.has("download") ? "attachment" : "inline";
    headers.set("content-disposition", `${disposition}; filename*=UTF-8''${encodeURIComponent(item.filename || "tai-lieu")}`);
    return new Response(data, { status: 200, headers });
  }

  // Public list endpoint, optionally filtered by grade and topic.
  if (method === "GET") {
    const grade = url.searchParams.get("grade");
    const topic = url.searchParams.get("topic");
    let docs = await readIndex();
    if (grade) docs = docs.filter((d) => d.grade === grade);
    if (topic) docs = docs.filter((d) => d.topic === topic);
    return json({ docs });
  }

  // All changes, including metadata changes, require the server-side admin credentials.
  if (!isAdmin(request)) return json({ error: "forbidden" }, 403);

  if (method === "POST") {
    const grade = url.searchParams.get("grade");
    const topic = url.searchParams.get("topic");
    const filename = safeFilename(url.searchParams.get("filename"));
    const title = String(url.searchParams.get("title") || filename).trim().slice(0, 160);
    if (!/^(6|7|8|9)$/.test(grade || "") || !topic || !title || !filename) {
      return json({ error: "invalid-metadata" }, 400);
    }
    const maxBytes = Number(process.env.DOCS_MAX_BYTES || 5 * 1024 * 1024);
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (!bytes.byteLength) return json({ error: "empty-file" }, 400);
    if (bytes.byteLength > maxBytes) return json({ error: `file-too-large (limit ${maxBytes} bytes)` }, 413);
    const ref = crypto.randomUUID();
    const ext = (filename.match(/\.([a-z\d]{1,10})$/i) || ["", ""])[1].toLowerCase();
    const item = {
      ref, title, filename, ext, size: bytes.byteLength,
      mime: request.headers.get("content-type") || "application/octet-stream",
      by: "Quản trị viên", t: Date.now(), grade, topic
    };
    await store.set(`file:${ref}`, bytes);
    const docs = await readIndex();
    docs.unshift(item);
    await saveIndex(docs);
    return json({ ok: true, doc: item }, 201);
  }

  if (method === "PATCH") {
    let payload;
    try { payload = await request.json(); } catch { return json({ error: "invalid-json" }, 400); }
    const docs = await readIndex();
    const index = docs.findIndex((d) => d.ref === payload.ref);
    // The frontend uses a deliberately nonexistent ref to verify credentials.
    if (index < 0) return json({ error: "not-found" }, 404);
    const title = String(payload.title || "").trim().slice(0, 160);
    if (!title) return json({ error: "invalid-title" }, 400);
    docs[index] = { ...docs[index], title };
    await saveIndex(docs);
    return json({ ok: true, doc: docs[index] });
  }

  if (method === "DELETE") {
    let payload;
    try { payload = await request.json(); } catch { return json({ error: "invalid-json" }, 400); }
    const docs = await readIndex();
    const remaining = docs.filter((d) => d.ref !== payload.ref);
    if (remaining.length === docs.length) return json({ error: "not-found" }, 404);
    await store.delete(`file:${payload.ref}`);
    await saveIndex(remaining);
    return json({ ok: true });
  }

  return json({ error: "method-not-allowed" }, 405);
};
