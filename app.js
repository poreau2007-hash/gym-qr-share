(() => {
  "use strict";

  const LS = {
    image: "gymqr.image",
    topic: "gymqr.topic",
    name: "gymqr.name",
    guestName: "gymqr.guestName",
    session: "gymqr.session",
  };

  const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
  const POLL_INTERVAL_MS = 20000;

  // ---------- Éléments ----------
  const el = (id) => document.getElementById(id);
  const statusBanner = el("statusBanner");
  const guestNameSection = el("guestNameSection");
  const guestNameInput = el("guestName");
  const ownerSetup = el("ownerSetup");
  const qrFileInput = el("qrFileInput");
  const ownerNameInput = el("ownerName");
  const mainPanel = el("mainPanel");
  const qrWrap = el("qrWrap");
  const qrImage = el("qrImage");
  const countdownWrap = el("countdownWrap");
  const countdownValue = el("countdownValue");
  const btnUse = el("btnUse");
  const btnCancel = el("btnCancel");
  const hint = el("hint");
  const btnSettings = el("btnSettings");
  const btnCloseSettings = el("btnCloseSettings");
  const settingsOverlay = el("settingsOverlay");
  const settingsPreview = el("settingsPreview");
  const qrFileInputSettings = el("qrFileInputSettings");
  const ownerNameSettings = el("ownerNameSettings");
  const topicValue = el("topicValue");
  const btnCopyTopic = el("btnCopyTopic");
  const btnRegenTopic = el("btnRegenTopic");
  const btnShare = el("btnShare");
  const shareResult = el("shareResult");
  const shareLink = el("shareLink");
  const btnShareWhatsapp = el("btnShareWhatsapp");
  const btnCopyShare = el("btnCopyShare");
  const toast = el("toast");

  // ---------- État ----------
  let mode = "owner"; // "owner" | "guest"
  let topic = null;
  let qrDataUrl = null;
  let myName = "";
  let localSession = loadSession(); // {id, name, until} ou null
  let currentStatus = { locked: false };
  let pollTimer = null;
  let countdownTimer = null;
  let busy = false;

  function loadSession() {
    try {
      const raw = localStorage.getItem(LS.session);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (s && s.until > Date.now() - 60000) return s; // garde une petite marge
      return null;
    } catch (e) {
      return null;
    }
  }
  function saveSession(s) {
    localSession = s;
    if (s) localStorage.setItem(LS.session, JSON.stringify(s));
    else localStorage.removeItem(LS.session);
  }

  function showToast(msg, ms = 2600) {
    toast.textContent = msg;
    toast.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.add("hidden"), ms);
  }

  function fmtClock(ts) {
    const d = new Date(ts);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }
  function fmtDuration(ms) {
    if (ms < 0) ms = 0;
    const totalSec = Math.floor(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  // ---------- Initialisation / mode ----------
  function parseHash() {
    if (!location.hash || location.hash.length < 2) return null;
    const params = new URLSearchParams(location.hash.slice(1));
    const qr = params.get("qr");
    const ch = params.get("ch");
    if (qr && ch) return { qr, ch };
    return null;
  }

  function init() {
    const shared = parseHash();
    if (shared) {
      mode = "guest";
      topic = shared.ch;
      qrDataUrl = shared.qr;
      btnSettings.classList.add("hidden");
      guestNameSection.classList.remove("hidden");
      guestNameInput.value = localStorage.getItem(LS.guestName) || "";
      guestNameInput.addEventListener("input", () => {
        localStorage.setItem(LS.guestName, guestNameInput.value.trim());
        refreshButtonState();
      });
      mainPanel.classList.remove("hidden");
      qrImage.src = qrDataUrl;
    } else {
      mode = "owner";
      topic = localStorage.getItem(LS.topic);
      if (!topic) {
        topic = NtfyClient.randomTopic();
        localStorage.setItem(LS.topic, topic);
      }
      qrDataUrl = localStorage.getItem(LS.image);
      myName = localStorage.getItem(LS.name) || "";
      topicValue.textContent = topic;
      ownerNameInput.value = myName;
      ownerNameSettings.value = myName;
      if (qrDataUrl) settingsPreview.src = qrDataUrl;

      if (!qrDataUrl) {
        ownerSetup.classList.remove("hidden");
        mainPanel.classList.add("hidden");
      } else {
        ownerSetup.classList.add("hidden");
        mainPanel.classList.remove("hidden");
        qrImage.src = qrDataUrl;
      }

      wireOwnerSetup();
      wireSettings();
    }

    wireMainActions();
    startPolling();
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) pollAndRender();
    });
    window.addEventListener("focus", pollAndRender);
    registerServiceWorker();
    wireInstallPrompt();
  }

  // ---------- Image: lecture + compression ----------
  function readAndCompressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Image invalide"));
        img.onload = () => {
          // PNG (sans perte) et pas JPEG : un QR code est fait de blocs
          // noir/blanc nets, et les artefacts JPEG peuvent le rendre
          // illisible par le lecteur de la salle. On limite surtout la
          // résolution pour garder une taille raisonnable (un QR se scanne
          // très bien à cette taille).
          const maxDim = 460;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/png"));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function wireOwnerSetup() {
    qrFileInput.addEventListener("change", async () => {
      const file = qrFileInput.files[0];
      if (!file) return;
      try {
        const dataUrl = await readAndCompressImage(file);
        qrDataUrl = dataUrl;
        localStorage.setItem(LS.image, dataUrl);
        settingsPreview.src = dataUrl;
        qrImage.src = dataUrl;
        maybeFinishSetup();
      } catch (e) {
        showToast("Impossible de lire cette image.");
      }
    });
    ownerNameInput.addEventListener("input", () => {
      myName = ownerNameInput.value.trim();
      localStorage.setItem(LS.name, myName);
      ownerNameSettings.value = ownerNameInput.value;
      maybeFinishSetup();
    });
  }

  function maybeFinishSetup() {
    if (qrDataUrl && myName) {
      ownerSetup.classList.add("hidden");
      mainPanel.classList.remove("hidden");
      pollAndRender();
    }
  }

  // ---------- Réglages ----------
  function wireSettings() {
    btnSettings.addEventListener("click", () => settingsOverlay.classList.remove("hidden"));
    btnCloseSettings.addEventListener("click", () => settingsOverlay.classList.add("hidden"));

    qrFileInputSettings.addEventListener("change", async () => {
      const file = qrFileInputSettings.files[0];
      if (!file) return;
      try {
        const dataUrl = await readAndCompressImage(file);
        qrDataUrl = dataUrl;
        localStorage.setItem(LS.image, dataUrl);
        settingsPreview.src = dataUrl;
        qrImage.src = dataUrl;
        showToast("Photo mise à jour.");
      } catch (e) {
        showToast("Impossible de lire cette image.");
      }
    });

    ownerNameSettings.addEventListener("input", () => {
      myName = ownerNameSettings.value.trim();
      localStorage.setItem(LS.name, myName);
      ownerNameInput.value = ownerNameSettings.value;
    });

    btnCopyTopic.addEventListener("click", () => copyText(topic, "Canal copié."));

    btnRegenTopic.addEventListener("click", () => {
      if (!confirm("Régénérer le canal ? Les anciens liens de partage cesseront de fonctionner.")) return;
      topic = NtfyClient.randomTopic();
      localStorage.setItem(LS.topic, topic);
      topicValue.textContent = topic;
      shareResult.classList.add("hidden");
      showToast("Nouveau canal généré.");
      pollAndRender();
    });

    btnShare.addEventListener("click", () => {
      if (!qrDataUrl) {
        showToast("Enregistre d'abord ton QR code.");
        return;
      }
      const link = buildShareLink();
      shareLink.value = link;
      shareResult.classList.remove("hidden");
      if (link.length > 45000) {
        showToast("Attention : le lien est très long (capture trop complexe). Recadre la capture sur juste le QR code et recommence.", 6000);
      }
    });

    btnCopyShare.addEventListener("click", () => copyText(shareLink.value, "Lien copié."));

    btnShareWhatsapp.addEventListener("click", () => {
      const msg = `Voici le badge pour la salle de sport (valable 3h après utilisation) :\n${shareLink.value}`;
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
    });
  }

  function buildShareLink() {
    const base = `${location.origin}${location.pathname}`;
    return `${base}#qr=${encodeURIComponent(qrDataUrl)}&ch=${encodeURIComponent(topic)}`;
  }

  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(okMsg),
        () => showToast("Impossible de copier.")
      );
    } else {
      showToast("Copie non supportée sur ce navigateur.");
    }
  }

  // ---------- Statut / rendu ----------
  function startPolling() {
    pollAndRender();
    clearInterval(pollTimer);
    pollTimer = setInterval(pollAndRender, POLL_INTERVAL_MS);
  }

  async function pollAndRender() {
    try {
      currentStatus = await NtfyClient.getStatus(topic);
    } catch (e) {
      statusBanner.className = "status status--loading";
      statusBanner.innerHTML = `<div class="status__text">Connexion impossible pour l'instant…</div>`;
      return;
    }
    render();
  }

  function render() {
    const isMine = currentStatus.locked && localSession && currentStatus.id === localSession.id;

    if (!currentStatus.locked) {
      if (localSession) saveSession(null); // libéré ailleurs ou expiré naturellement
      statusBanner.className = "status status--free";
      statusBanner.innerHTML = `<div class="status__text">✅ Libre</div>`;
      qrWrap.classList.add("hidden");
      countdownWrap.classList.add("hidden");
      btnCancel.classList.add("hidden");
      btnUse.classList.remove("hidden");
      btnUse.disabled = false;
      hint.textContent = "";
    } else if (isMine) {
      statusBanner.className = "status status--locked-mine";
      statusBanner.innerHTML = `<div class="status__text">🟡 Tu utilises le badge<span class="status__sub">Libre à ${fmtClock(currentStatus.until)}</span></div>`;
      qrWrap.classList.remove("hidden");
      countdownWrap.classList.remove("hidden");
      btnUse.classList.add("hidden");
      btnCancel.classList.remove("hidden");
      hint.textContent = "Une erreur ? Tu peux annuler.";
    } else {
      statusBanner.className = "status status--locked-other";
      statusBanner.innerHTML = `<div class="status__text">⚠️ Déjà utilisé par ${escapeHtml(currentStatus.name || "quelqu'un")}<span class="status__sub">Libre à ${fmtClock(currentStatus.until)}</span></div>`;
      qrWrap.classList.add("hidden");
      countdownWrap.classList.add("hidden");
      btnCancel.classList.add("hidden");
      btnUse.classList.remove("hidden");
      btnUse.disabled = true;
      hint.textContent = "Réessaie une fois que c'est libre.";
    }

    refreshButtonState();
    tickCountdown();
    clearInterval(countdownTimer);
    countdownTimer = setInterval(tickCountdown, 1000);
  }

  function tickCountdown() {
    if (currentStatus.locked && localSession && currentStatus.id === localSession.id) {
      const remain = currentStatus.until - Date.now();
      countdownValue.textContent = fmtDuration(remain);
      if (remain <= 0) pollAndRender();
    }
  }

  function refreshButtonState() {
    if (busy) {
      btnUse.disabled = true;
      return;
    }
    if (currentStatus.locked && !(localSession && currentStatus.id === localSession.id)) {
      btnUse.disabled = true;
      return;
    }
    if (mode === "guest") {
      btnUse.disabled = !guestNameInput.value.trim();
    } else {
      btnUse.disabled = !myName;
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // ---------- Actions ----------
  function wireMainActions() {
    btnUse.addEventListener("click", onUse);
    btnCancel.addEventListener("click", onCancel);
  }

  async function onUse() {
    const name = mode === "guest" ? guestNameInput.value.trim() : myName;
    if (!name) {
      showToast("Indique ton prénom d'abord.");
      return;
    }
    busy = true;
    btnUse.disabled = true;
    hint.textContent = "Vérification…";
    try {
      const fresh = await NtfyClient.getStatus(topic);
      currentStatus = fresh;
      if (fresh.locked) {
        render();
        showToast(`Trop tard, ${fresh.name} vient de le prendre.`);
        return;
      }
      hint.textContent = "Publication de la notification…";
      const id = NtfyClient.randomId();
      const until = Date.now() + THREE_HOURS_MS;
      await NtfyClient.lock(topic, { id, name, until });
      saveSession({ id, name, until });
      currentStatus = { locked: true, name, until, id };
      render();
      showToast("C'est parti, libre dans 3h.");
    } catch (e) {
      console.error(e);
      showToast("Erreur réseau : réessaie dans un instant.");
      render();
    } finally {
      busy = false;
    }
  }

  async function onCancel() {
    if (!localSession) return;
    if (!confirm("Annuler l'utilisation du badge ?")) return;
    busy = true;
    btnCancel.disabled = true;
    hint.textContent = "Annulation…";
    try {
      await NtfyClient.cancel(topic, localSession.id, localSession.name);
      saveSession(null);
      currentStatus = { locked: false };
      render();
      showToast("Annulé, c'est de nouveau libre.");
    } catch (e) {
      console.error(e);
      showToast("Erreur réseau : réessaie.");
    } finally {
      busy = false;
      btnCancel.disabled = false;
    }
  }

  // ---------- PWA ----------
  function registerServiceWorker() {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("sw.js").catch((e) => console.warn("SW registration failed", e));
      });
    }
  }

  function wireInstallPrompt() {
    let deferredPrompt = null;
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredPrompt = e;
      showInstallToast(() => {
        deferredPrompt.prompt();
        deferredPrompt = null;
      });
    });
  }

  function showInstallToast(onClick) {
    toast.innerHTML = `📲 Installer cette appli sur l'écran d'accueil ? <button id="btnDoInstall" class="btn btn--small" style="margin-top:6px;">Installer</button>`;
    toast.classList.remove("hidden");
    el("btnDoInstall").addEventListener("click", () => {
      onClick();
      toast.classList.add("hidden");
    });
  }

  init();
})();
