import { getStore } from "@netlify/blobs";

const store = getStore("learning-documents");
const VISITS_KEY = "visits:log";
const VISIT_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_VISITS = 2000;

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

function isAdmin(request) {
  const configuredUser = process.env.ADMIN_USERNAME || "admin";
  const configuredKey = process.env.ADMIN_KEY || "";
  return !!configuredKey &&
    request.headers.get("x-admin-user") === configuredUser &&
    request.headers.get("x-admin-key") === configuredKey;
}

async function readVisits() {
  const cutoff = Date.now() - VISIT_RETENTION_MS;
  const visits = (await store.get(VISITS_KEY, { type: "json" })) || [];
  return visits.filter((v) => Number(v.at) >= cutoff).slice(0, MAX_VISITS);
}

export default async (request) => {
  if (request.method === "POST") {
    let payload;
    try { payload = await request.json(); }
    catch { return json({ error: "invalid-json" }, 400); }

    const visitorId = String(payload.visitorId || "");
    if (!/^[a-f0-9-]{20,64}$/i.test(visitorId)) {
      return json({ error: "invalid-visitor-id" }, 400);
    }
    const rawPath = String(payload.path || "/").slice(0, 120);
    const path = rawPath.replace(/[<>\u0000-\u001f]/g, "");
    const visits = await readVisits();
    visits.unshift({ at: Date.now(), visitorId, path });
    await store.setJSON(VISITS_KEY, visits.slice(0, MAX_VISITS));
    return json({ ok: true }, 201);
  }

  if (request.method === "GET") {
    if (!isAdmin(request)) return json({ error: "forbidden" }, 403);
    return json({ visits: await readVisits() });
  }

  return json({ error: "method-not-allowed" }, 405);
};
