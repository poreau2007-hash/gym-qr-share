// Petite couche au-dessus de l'API HTTP de ntfy.sh (https://docs.ntfy.sh).
// Aucune authentification : le nom du topic (canal) fait office de secret.
const NTFY_BASE = "https://ntfy.sh";

const NtfyClient = (() => {
  function topicUrl(topic, path = "") {
    return `${NTFY_BASE}/${encodeURIComponent(topic)}${path}`;
  }

  // Envoi : ntfy.sh refuse les messages publiés directement depuis une page
  // web d'un autre site. Les envois passent donc par le relais du
  // propriétaire (Cloudflare Worker) quand il est configuré ; la lecture,
  // elle, se fait toujours directement sur ntfy.sh.
  let relayBase = null;
  function setRelay(url) {
    const next = url ? url.replace(/\/+$/, "") : null;
    if (next !== relayBase) relayStore = null;
    relayBase = next;
  }
  function getRelay() {
    return relayBase;
  }
  function writeUrl(topic, path = "") {
    return `${relayBase || NTFY_BASE}/${encodeURIComponent(topic)}${path}`;
  }

  // Erreur "réseau" lors d'un envoi : sans relais, c'est presque toujours le
  // blocage de ntfy.sh (réponse 403 sans en-tête CORS, vue comme une panne).
  function sendError(e) {
    if (e && e.status) return e;
    const err = new Error(relayBase ? "relay unreachable" : "ntfy.sh blocks browser publishing");
    err.status = 0;
    err.code = relayBase ? "relay_down" : "no_relay";
    return err;
  }

  // Les en-têtes HTTP du navigateur n'acceptent que de l'ISO-8859-1 : un titre
  // avec emoji ou accents doit être encodé au format RFC 2047 (ntfy sait le lire).
  function encodeHeaderValue(str) {
    if (/^[\x00-\x7F]*$/.test(str)) return str;
    const bytes = new TextEncoder().encode(str);
    let binary = "";
    bytes.forEach((b) => (binary += String.fromCharCode(b)));
    return `=?UTF-8?B?${btoa(binary)}?=`;
  }

  // Lien ouvert quand on touche la notification. Il transporte aussi, après
  // "#ev=", l'événement applicatif en JSON : ainsi le texte affiché dans la
  // notification reste une phrase lisible, et ce champ (jamais affiché) est
  // relu par fetchEvents via l'historique ntfy.
  const APP_URL = `${location.origin}${location.pathname}`;

  async function publish(topic, { title, message, data, priority, delaySeconds, sequenceId } = {}) {
    const headers = { "Content-Type": "text/plain; charset=utf-8" };
    if (title) headers["Title"] = encodeHeaderValue(title);
    if (priority) headers["Priority"] = String(priority);
    if (data) headers["Click"] = `${APP_URL}#ev=${encodeURIComponent(JSON.stringify(data))}`;
    if (delaySeconds) headers["Delay"] = `${Math.max(10, Math.round(delaySeconds))}s`;
    const path = sequenceId ? `/${encodeURIComponent(sequenceId)}` : "";
    let res;
    try {
      res = await fetch(writeUrl(topic, path), {
        method: "POST",
        headers,
        body: message ?? "",
      });
    } catch (e) {
      throw sendError(e);
    }
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      const err = new Error(`ntfy publish failed (${res.status}): ${text}`);
      err.status = res.status;
      if (res.status === 403) err.code = relayBase ? "relay_refused" : "no_relay";
      throw err;
    }
    const json = await res.json().catch(() => ({}));
    // Le relais indique s'il publie avec un jeton ntfy.sh (quota personnel).
    json._relayToken = res.headers.get("X-Relay-Token");
    json._relayStore = res.headers.get("X-Relay-Store");
    return json;
  }

  // Annule un message programmé (pas encore délivré) identifié par sequenceId.
  async function cancelScheduled(topic, sequenceId) {
    try {
      await fetch(writeUrl(topic, `/${encodeURIComponent(sequenceId)}`), {
        method: "DELETE",
      });
    } catch (e) {
      // Pas grave si ça échoue : le message programmé sera simplement redondant
      // avec l'annonce "libre" immédiate publiée juste après.
      console.warn("Annulation du message programmé impossible", e);
    }
  }

  function parseEventData(outer) {
    const marker = "#ev=";
    if (outer.click && outer.click.includes(marker)) {
      return JSON.parse(decodeURIComponent(outer.click.slice(outer.click.indexOf(marker) + marker.length)));
    }
    // Anciens messages : l'événement JSON était dans le texte lui-même.
    if (outer.message && outer.message.startsWith("{")) return JSON.parse(outer.message);
    return null;
  }

  function fmtHour(ts) {
    return new Date(ts).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  }

  // Récupère l'historique récent du topic et renvoie les événements applicatifs
  // (nos objets JSON {type, id, name, until}), triés du plus ancien au plus récent.
  // Lecture de l'historique : d'abord sur le relais (qui le garde lui-même
  // dans Cloudflare, indépendamment du quota de ntfy.sh), sinon sur ntfy.sh.
  let relayStore = null; // null = pas encore su, false = relais sans stockage
  async function fetchHistoryText(topic, since) {
    if (relayBase && relayStore !== false) {
      try {
        const res = await fetch(`${relayBase}/${encodeURIComponent(topic)}/json?since=${since}`);
        if (res.ok && res.headers.get("X-Relay-Store") === "oui") {
          relayStore = true;
          return await res.text();
        }
        if (res.status === 405 || res.status === 501 || res.status === 404) relayStore = false; // ancien relais
      } catch (e) {
        // relais injoignable : on se rabat sur ntfy.sh
      }
    }
    const res = await fetch(topicUrl(topic, `/json?poll=1&since=${since}`));
    if (!res.ok) {
      const err = new Error(`ntfy poll failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return res.text();
  }
  function hasRelayStore() {
    return relayStore === true;
  }

  async function fetchEvents(topic, lookbackHours = 6) {
    const since = Math.floor(Date.now() / 1000) - lookbackHours * 3600;
    const text = await fetchHistoryText(topic, since);
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    const events = [];
    for (const line of lines) {
      try {
        const outer = JSON.parse(line);
        const inner = parseEventData(outer);
        if (!inner) continue;
        inner._time = (outer.time || 0) * 1000;
        events.push(inner);
      } catch (e) {
        // ligne non reconnue (pas un de nos événements JSON) -> ignorée
      }
    }
    events.sort((a, b) => a._time - b._time);
    return events;
  }

  // Déduit l'état courant (libre / occupé par qui / jusqu'à quand) à partir
  // des événements. Un verrou expiré (until dépassé) compte comme libre, même
  // si aucun événement "free" explicite n'est encore arrivé.
  async function getStatus(topic) {
    const events = await fetchEvents(topic, 12);
    let active = null;
    for (const ev of events) {
      if (ev.type === "lock") {
        active = ev;
      } else if (ev.type === "free" && active && active.id === ev.id) {
        active = null;
      }
    }
    if (active && active.until > Date.now()) {
      return { locked: true, name: active.name, until: active.until, id: active.id, events };
    }
    return { locked: false, events };
  }

  async function lock(topic, { id, name, until, inv, gid, bans }) {
    // 1) Annonce immédiate : si elle échoue, rien n'a été publié, l'appelant
    // peut considérer que le verrouillage n'a pas eu lieu du tout.
    const data = { type: "lock", id, name, until };
    if (inv) data.inv = inv; // entrée via un lien à usage unique
    if (gid) data.gid = gid; // lien personnel (permet au propriétaire de savoir qui, et de bannir)
    // Chaque entrée retransmet la liste des personnes bannies : ntfy.sh
    // n'oublie rien avant ~12 h, ainsi un banni qui ouvre l'appli plus tard
    // l'apprend quand même tant que quelqu'un a utilisé le badge entre-temps.
    if (bans && bans.length) data.bans = bans;
    await publish(topic, {
      title: inv ? `🎟️ Lien à usage unique utilisé` : `🔒 Le QR code vient d'être utilisé`,
      message: inv
        ? `${name} vient d'entrer avec ton lien à usage unique (il ne marche plus). Prochaine entrée possible à ${fmtHour(until)}.`
        : `${name} vient d'entrer. Prochaine entrée possible à ${fmtHour(until)}.`,
      data,
      priority: 4,
    });

    // 2) Notification différée "libre" : uniquement "best effort". Si elle
    // échoue (quota ntfy.sh atteint, coupure réseau), le badge est quand même
    // correctement pris pour tout le monde (calculé via `until`) : on ne fait
    // pas échouer tout le verrouillage pour autant, pour éviter qu'un appareil
    // pense que c'est libre alors que les autres le voient occupé.
    let scheduleFailed = false;
    try {
      const delaySeconds = Math.round((until - Date.now()) / 1000);
      await publish(topic, {
        title: `🔓 C'est libre !`,
        message: `Le QR code est de nouveau disponible, tu peux y aller.`,
        data: { type: "free", id },
        priority: 4,
        delaySeconds,
        sequenceId: id,
      });
    } catch (e) {
      console.warn("Notification différée 'libre' non programmée", e);
      scheduleFailed = true;
    }
    return { id, name, until, scheduleFailed };
  }

  async function cancel(topic, id, name) {
    await cancelScheduled(topic, id);
    await publish(topic, {
      title: `↩️ Utilisation annulée`,
      message: `${name || "Quelqu'un"} a annulé : le QR code est de nouveau libre.`,
      data: { type: "free", id },
      priority: 4,
    });
  }

  // Un lien à usage unique a-t-il déjà servi ? (ntfy garde ~12 h d'historique)
  async function wasInviteUsed(topic, inv) {
    const events = await fetchEvents(topic, 24);
    return events.some((ev) => ev.type === "lock" && ev.inv === inv);
  }

  // Petit historique des dernières utilisations (verrous), du plus récent au
  // plus ancien, pour affichage informatif dans les réglages.
  async function getHistory(topic, limit = 5) {
    const events = await fetchEvents(topic, 48);
    const locks = events.filter((ev) => ev.type === "lock");
    locks.sort((a, b) => b._time - a._time);
    return locks.slice(0, limit);
  }

  // Événements de planning ("plan" / "plan_cancel"), bornés par la durée de
  // cache gratuite de ntfy.sh (12h) : voir la mise en cache côté app.js pour
  // la persistance au-delà de cette fenêtre.
  async function getPlanEvents(topic, lookbackHours = 12) {
    // Avec le stockage du relais, on peut relire 30 jours (ntfy.sh : 12 h).
    const events = await fetchEvents(topic, relayStore === true ? 30 * 24 : lookbackHours);
    return events.filter((ev) => ev.type === "plan" || ev.type === "plan_cancel");
  }

  function randomTopic() {
    const bytes = new Uint8Array(20);
    crypto.getRandomValues(bytes);
    const rand = Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 28);
    return `salle-badge-${rand}`;
  }

  function randomId() {
    return (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  }

  return { getStatus, lock, cancel, getHistory, getPlanEvents, wasInviteUsed, publish, randomTopic, randomId, setRelay, getRelay, hasRelayStore };
})();
