// Relais d'envoi pour l'appli "Basic Fit" (badge salle) — Cloudflare Worker.
//
// Pourquoi : ntfy.sh refuse désormais les messages envoyés directement
// depuis une page web d'un autre site (anti-abus). La lecture reste
// possible, mais l'envoi doit passer par un petit programme côté serveur :
// ce relais. Il ne fait que transmettre à ntfy.sh, et uniquement vers TON
// canal, et uniquement depuis TON appli.
//
// Ce fichier est généré par l'appli (Réglages → Relais d'envoi) avec ton
// canal déjà rempli : colle-le tel quel dans Cloudflare.

const TOPIC = "__TOPIC__";
const APP_ORIGIN = "__ORIGIN__";

const FORWARDED_HEADERS = ["Content-Type", "Title", "Priority", "Click", "Delay"];
const CORS = {
  "Access-Control-Allow-Origin": APP_ORIGIN,
  "Access-Control-Allow-Methods": "POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": FORWARDED_HEADERS.join(", "),
  "Access-Control-Max-Age": "86400",
  "Access-Control-Expose-Headers": "X-Relay-Token",
  Vary: "Origin",
};

function reply(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (request.headers.get("Origin") !== APP_ORIGIN) return reply(403, { error: "origine refusée" });
    if (request.method !== "POST" && request.method !== "DELETE") return reply(405, { error: "méthode refusée" });

    // Chemins acceptés : /<canal> (publier) ou /<canal>/<id> (message programmé)
    const parts = new URL(request.url).pathname.split("/").filter(Boolean).map(decodeURIComponent);
    if (parts[0] !== TOPIC || parts.length > 2) return reply(404, { error: "canal inconnu" });
    if (parts[1] !== undefined && !/^[A-Za-z0-9_-]{1,64}$/.test(parts[1])) return reply(400, { error: "id invalide" });

    const headers = {};
    for (const name of FORWARDED_HEADERS) {
      const value = request.headers.get(name);
      if (value) headers[name] = value;
    }
    // Facultatif mais conseillé : jeton d'accès ntfy.sh (variable secrète
    // NTFY_TOKEN dans Cloudflare) pour avoir ton propre quota.
    if (env && env.NTFY_TOKEN) headers.Authorization = `Bearer ${env.NTFY_TOKEN}`;

    let body;
    if (request.method === "POST") {
      body = await request.text();
      if (body.length > 4096) return reply(413, { error: "message trop long" });
    }

    const target = `https://ntfy.sh/${parts.map(encodeURIComponent).join("/")}`;
    const res = await fetch(target, { method: request.method, headers, body });
    return new Response(await res.text(), {
      status: res.status,
      headers: {
        ...CORS,
        "Content-Type": "application/json",
        // Indique à l'appli si le jeton ntfy est bien utilisé (jamais sa valeur).
        "X-Relay-Token": headers.Authorization ? "oui" : "non",
      },
    });
  },
};
