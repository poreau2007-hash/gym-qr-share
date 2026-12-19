// Relais pour l'appli "Basic Fit" (badge salle) — Cloudflare Worker.
//
// Pourquoi : ntfy.sh refuse désormais les messages envoyés directement
// depuis une page web d'un autre site (anti-abus), et son quota gratuit est
// partagé par adresse IP. Ce relais :
//   1. garde lui-même l'historique de l'appli (qui a le badge, planning,
//      accès) dans un petit stockage Cloudflare KV (lié sous le nom STATE) :
//      l'appli fonctionne même si ntfy.sh est saturé ;
//   2. transmet en plus chaque message à ntfy.sh, pour les notifications
//      sur les téléphones (au mieux).
// Il n'accepte que TON canal, et que les requêtes venant de TON appli.
//
// Ce fichier est généré par l'appli (Réglages → Relais d'envoi) avec ton
// canal déjà rempli.

// Canaux acceptés (le tien ; un 2e peut s'ajouter après un changement de canal).
const TOPICS = ["__TOPIC__"];
const APP_ORIGIN = "__ORIGIN__";

const FORWARDED_HEADERS = ["Content-Type", "Title", "Priority", "Click", "Delay"];
const CORS = {
  "Access-Control-Allow-Origin": APP_ORIGIN,
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": FORWARDED_HEADERS.join(", "),
  "Access-Control-Max-Age": "86400",
  "Access-Control-Expose-Headers": "X-Relay-Token, X-Relay-Store, X-Ntfy-Status",
  Vary: "Origin",
};

const storeKey = (topic) => `events:${topic}`;
const KEEP_SECONDS = 30 * 24 * 3600; // historique gardé 30 jours
const KEEP_MAX = 400; // et au plus 400 événements

function reply(status, body, extra = {}) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json", ...extra },
  });
}

async function loadEvents(env, topic) {
  if (!env || !env.STATE) return null;
  try {
    return JSON.parse((await env.STATE.get(storeKey(topic))) || "[]");
  } catch (e) {
    return [];
  }
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (request.headers.get("Origin") !== APP_ORIGIN) return reply(403, { error: "origine refusée" });

    // Chemins acceptés : /<canal> (publier), /<canal>/<id> (message
    // programmé), /<canal>/json (lire l'historique)
    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    if (!TOPICS.includes(parts[0]) || parts.length > 2) return reply(404, { error: "canal inconnu" });
    const topic = parts[0];

    // ---- Lecture de l'historique (même format que ntfy.sh) ----
    if (request.method === "GET") {
      if (parts[1] !== "json") return reply(404, { error: "inconnu" });
      const events = await loadEvents(env, topic);
      if (events === null) return reply(501, { error: "stockage STATE non configuré" });
      const since = Number(url.searchParams.get("since")) || 0;
      const lines = events.filter((e) => e.time >= since).map((e) => JSON.stringify(e));
      return reply(200, lines.join("\n"), { "Content-Type": "application/x-ndjson; charset=utf-8", "X-Relay-Store": "oui" });
    }

    if (request.method !== "POST" && request.method !== "DELETE") return reply(405, { error: "méthode refusée" });
    if (parts[1] !== undefined && !/^[A-Za-z0-9_-]{1,64}$/.test(parts[1])) return reply(400, { error: "id invalide" });

    const headers = {};
    for (const name of FORWARDED_HEADERS) {
      const value = request.headers.get(name);
      if (value) headers[name] = value;
    }
    // Facultatif : jeton d'accès ntfy.sh d'un abonnement payant (variable
    // secrète NTFY_TOKEN dans Cloudflare).
    if (env && env.NTFY_TOKEN) headers.Authorization = `Bearer ${env.NTFY_TOKEN}`;

    let body;
    if (request.method === "POST") {
      body = await request.text();
      if (body.length > 4096) return reply(413, { error: "message trop long" });
    }

    // ---- 1) Enregistrement dans l'historique du relais ----
    // Seulement les événements de l'appli (lien "Click" contenant #ev=),
    // et pas les messages programmés (Delay) : ce ne sont que des rappels.
    let stored = false;
    const click = headers.Click || "";
    if (request.method === "POST" && !headers.Delay && click.includes("#ev=") && env && env.STATE) {
      const now = Math.floor(Date.now() / 1000);
      const events = (await loadEvents(env, topic)).filter((e) => e.time >= now - KEEP_SECONDS);
      events.push({
        id: crypto.randomUUID(),
        time: now,
        event: "message",
        topic,
        title: request.headers.get("Title") || undefined,
        message: body,
        click,
      });
      await env.STATE.put(storeKey(topic), JSON.stringify(events.slice(-KEEP_MAX)));
      stored = true;
    }

    // ---- 2) Transmission à ntfy.sh (notifications sur les téléphones) ----
    const target = `https://ntfy.sh/${parts.map(encodeURIComponent).join("/")}`;
    let status = 0;
    let text = "{}";
    try {
      const res = await fetch(target, { method: request.method, headers, body });
      status = res.status;
      text = await res.text();
    } catch (e) {
      status = 0;
    }
    const extra = {
      "X-Relay-Token": headers.Authorization ? "oui" : "non",
      "X-Relay-Store": stored ? "oui" : "non",
      "X-Ntfy-Status": String(status),
    };
    // Si l'événement est enregistré ici, l'appli fonctionne même si ntfy.sh
    // a refusé (quota) : on répond OK, avec le statut ntfy pour information.
    if (stored && !(status >= 200 && status < 300)) return reply(200, { stored: true, ntfy: status }, extra);
    return reply(status || 502, text, extra);
  },
};
