// Petite couche au-dessus de l'API HTTP de ntfy.sh (https://docs.ntfy.sh).
// Aucune authentification : le nom du topic (canal) fait office de secret.
const NTFY_BASE = "https://ntfy.sh";

const NtfyClient = (() => {
  function topicUrl(topic, path = "") {
    return `${NTFY_BASE}/${encodeURIComponent(topic)}${path}`;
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

  async function publish(topic, { title, body, delaySeconds, sequenceId } = {}) {
    const headers = { "Content-Type": "text/plain; charset=utf-8" };
    if (title) headers["Title"] = encodeHeaderValue(title);
    if (delaySeconds) headers["Delay"] = `${Math.max(10, Math.round(delaySeconds))}s`;
    const path = sequenceId ? `/${encodeURIComponent(sequenceId)}` : "";
    const res = await fetch(topicUrl(topic, path), {
      method: "POST",
      headers,
      body: body ?? "",
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`ntfy publish failed (${res.status}): ${text}`);
    }
    return res.json().catch(() => ({}));
  }

  // Annule un message programmé (pas encore délivré) identifié par sequenceId.
  async function cancelScheduled(topic, sequenceId) {
    try {
      await fetch(topicUrl(topic, `/${encodeURIComponent(sequenceId)}`), {
        method: "DELETE",
      });
    } catch (e) {
      // Pas grave si ça échoue : le message programmé sera simplement redondant
      // avec l'annonce "libre" immédiate publiée juste après.
      console.warn("Annulation du message programmé impossible", e);
    }
  }

  // Récupère l'historique récent du topic et renvoie les événements applicatifs
  // (nos objets JSON {type, id, name, until}), triés du plus ancien au plus récent.
  async function fetchEvents(topic, lookbackHours = 6) {
    const since = Math.floor(Date.now() / 1000) - lookbackHours * 3600;
    const res = await fetch(topicUrl(topic, `/json?poll=1&since=${since}`));
    if (!res.ok) throw new Error(`ntfy poll failed (${res.status})`);
    const text = await res.text();
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    const events = [];
    for (const line of lines) {
      try {
        const outer = JSON.parse(line);
        if (!outer.message) continue;
        const inner = JSON.parse(outer.message);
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
    const events = await fetchEvents(topic);
    let active = null;
    for (const ev of events) {
      if (ev.type === "lock") {
        active = ev;
      } else if (ev.type === "free" && active && active.id === ev.id) {
        active = null;
      }
    }
    if (active && active.until > Date.now()) {
      return { locked: true, name: active.name, until: active.until, id: active.id };
    }
    return { locked: false };
  }

  async function lock(topic, { id, name, until }) {
    const untilDate = new Date(until);
    const hh = String(untilDate.getHours()).padStart(2, "0");
    const mm = String(untilDate.getMinutes()).padStart(2, "0");
    await publish(topic, {
      title: `🔒 ${name} utilise le badge`,
      body: JSON.stringify({ type: "lock", id, name, until }),
    });
    const delaySeconds = Math.round((until - Date.now()) / 1000);
    await publish(topic, {
      title: `🔓 C'est libre !`,
      body: JSON.stringify({ type: "free", id }),
      delaySeconds,
      sequenceId: id,
    });
    return { id, name, until, hh, mm };
  }

  async function cancel(topic, id, name) {
    await cancelScheduled(topic, id);
    await publish(topic, {
      title: `↩️ Annulé`,
      body: JSON.stringify({ type: "free", id }),
    });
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

  return { getStatus, lock, cancel, randomTopic, randomId };
})();
