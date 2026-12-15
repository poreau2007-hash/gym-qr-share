(() => {
  "use strict";

  const LS = {
    image: "gymqr.image",
    topic: "gymqr.topic",
    name: "gymqr.name",
    guestName: "gymqr.guestName",
    session: "gymqr.session",
    plans: "gymqr.plans",
    myPlanIds: "gymqr.myPlanIds",
    guestImage: "gymqr.guestImage",
    sharedTopic: "gymqr.sharedTopic",
    sharedImage: "gymqr.sharedImage",
  };

  const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
  const FIFTEEN_MIN_MS = 15 * 60 * 1000;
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
  const btnNativeShare = el("btnNativeShare");
  const btnNtfyApp = el("btnNtfyApp");
  const btnNtfyWeb = el("btnNtfyWeb");
  const btnNtfyAppGuest = el("btnNtfyAppGuest");
  const btnNtfyWebGuest = el("btnNtfyWebGuest");
  const historyList = el("historyList");
  const btnRetry = el("btnRetry");
  const confirmOverlay = el("confirmOverlay");
  const confirmMessage = el("confirmMessage");
  const confirmYes = el("confirmYes");
  const confirmNo = el("confirmNo");
  const toast = el("toast");

  // Onglets
  const tabBar = el("tabBar");
  const tabBtnInvite = el("tabBtnInvite");
  const tabPanels = { badge: el("tabBadge"), planning: el("tabPlanning"), invite: el("tabInvite") };

  // Planning
  const planWhen = el("planWhen");
  const planNote = el("planNote");
  const btnAddPlan = el("btnAddPlan");
  const planList = el("planList");

  // Invité
  const inviteSetup = el("inviteSetup");
  const inviteMain = el("inviteMain");
  const inviteQrWrap = el("inviteQrWrap");
  const inviteQrImage = el("inviteQrImage");
  const inviteStatus = el("inviteStatus");
  const guestQrFileInput = el("guestQrFileInput");
  const guestQrFileInputSettings = el("guestQrFileInputSettings");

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
  let guestQrDataUrl = null;
  let lastMainEntry = null; // dernier événement "lock" connu (pour la fenêtre invité de 15 min)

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

  // Fenêtre de confirmation maison (plus cohérente visuellement que
  // window.confirm, surtout en appli installée).
  function confirmDialog(message) {
    return new Promise((resolve) => {
      confirmMessage.textContent = message;
      confirmOverlay.classList.remove("hidden");
      const cleanup = (result) => {
        confirmOverlay.classList.add("hidden");
        confirmYes.removeEventListener("click", onYes);
        confirmNo.removeEventListener("click", onNo);
        resolve(result);
      };
      const onYes = () => cleanup(true);
      const onNo = () => cleanup(false);
      confirmYes.addEventListener("click", onYes);
      confirmNo.addEventListener("click", onNo);
    });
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
    const hasOwnerSetup = !!localStorage.getItem(LS.topic) && !!localStorage.getItem(LS.image);
    const savedShared =
      !shared && !hasOwnerSetup
        ? { ch: localStorage.getItem(LS.sharedTopic), qr: localStorage.getItem(LS.sharedImage) }
        : null;
    const effectiveShared = shared || (savedShared && savedShared.ch && savedShared.qr ? savedShared : null);

    if (effectiveShared) {
      mode = "guest";
      topic = effectiveShared.ch;
      qrDataUrl = effectiveShared.qr;
      if (shared) {
        // Mémorise le lien reçu pour que l'app reste utilisable après
        // installation sur l'écran d'accueil (qui perd le lien d'origine).
        localStorage.setItem(LS.sharedTopic, topic);
        localStorage.setItem(LS.sharedImage, qrDataUrl);
        if (history.replaceState) {
          history.replaceState(null, "", location.pathname + location.search);
        }
      }
      btnSettings.classList.add("hidden");
      guestNameSection.classList.remove("hidden");
      guestNameInput.value = localStorage.getItem(LS.guestName) || "";
      guestNameInput.addEventListener("input", () => {
        localStorage.setItem(LS.guestName, guestNameInput.value.trim());
        refreshButtonState();
      });
      mainPanel.classList.remove("hidden");
      qrImage.src = qrDataUrl;
      btnUse.textContent = "Afficher le code";
      updateNtfyLinks();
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
      updateNtfyLinks();

      if (!qrDataUrl) {
        ownerSetup.classList.remove("hidden");
        mainPanel.classList.add("hidden");
      } else {
        ownerSetup.classList.add("hidden");
        mainPanel.classList.remove("hidden");
        qrImage.src = qrDataUrl;
      }

      tabBtnInvite.classList.remove("hidden");
      guestQrDataUrl = localStorage.getItem(LS.guestImage);
      wireInviteTab();

      wireOwnerSetup();
      wireSettings();
    }

    wireTabs();
    wirePlanning();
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

  // ---------- Onglets ----------
  function wireTabs() {
    tabBar.addEventListener("click", (e) => {
      const btn = e.target.closest(".tab-btn");
      if (!btn) return;
      const tab = btn.dataset.tab;
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      Object.entries(tabPanels).forEach(([name, panel]) => panel.classList.toggle("hidden", name !== tab));
      if (tab === "planning") refreshPlans();
      if (tab === "invite") refreshInviteTab();
    });
  }

  // ---------- Planning ----------
  function loadPlanCache() {
    try {
      return JSON.parse(localStorage.getItem(LS.plans) || "{}");
    } catch (e) {
      return {};
    }
  }
  function savePlanCache(cache) {
    localStorage.setItem(LS.plans, JSON.stringify(cache));
  }
  function loadMyPlanIds() {
    try {
      return new Set(JSON.parse(localStorage.getItem(LS.myPlanIds) || "[]"));
    } catch (e) {
      return new Set();
    }
  }
  function rememberMyPlanId(id) {
    const ids = loadMyPlanIds();
    ids.add(id);
    localStorage.setItem(LS.myPlanIds, JSON.stringify([...ids]));
  }

  function fmtPlanDate(ts) {
    const d = new Date(ts);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    const isTomorrow = d.toDateString() === tomorrow.toDateString();
    const time = fmtClock(ts);
    if (sameDay) return `Aujourd'hui ${time}`;
    if (isTomorrow) return `Demain ${time}`;
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")} ${time}`;
  }

  async function refreshPlans() {
    const cache = loadPlanCache();
    try {
      const events = await NtfyClient.getPlanEvents(topic, 12);
      for (const ev of events) {
        if (ev.type === "plan") {
          cache[ev.id] = { id: ev.id, name: ev.name, time: ev.time, note: ev.note || "" };
        } else if (ev.type === "plan_cancel") {
          delete cache[ev.id];
        }
      }
    } catch (e) {
      console.warn("Rafraîchissement du planning impossible", e);
    }
    // Nettoyage : on oublie les prévisions trop anciennes (> 2h passées).
    const cutoff = Date.now() - 2 * 3600 * 1000;
    for (const id of Object.keys(cache)) {
      if (cache[id].time < cutoff) delete cache[id];
    }
    savePlanCache(cache);
    renderPlans(cache);
  }

  function renderPlans(cache) {
    const myIds = loadMyPlanIds();
    const entries = Object.values(cache).sort((a, b) => a.time - b.time);
    if (!entries.length) {
      planList.innerHTML = `<li class="muted">Personne n'a prévu de passage pour l'instant.</li>`;
      return;
    }
    planList.innerHTML = entries
      .map((p) => {
        const mine = myIds.has(p.id);
        const note = p.note ? `<span class="plan-item__note">${escapeHtml(p.note)}</span>` : "";
        const del = mine ? `<button class="plan-item__del" data-id="${p.id}">Supprimer</button>` : "";
        return `<li class="plan-item"><span class="plan-item__text"><strong>${escapeHtml(p.name)}</strong> — ${fmtPlanDate(p.time)}${note}</span>${del}</li>`;
      })
      .join("");
    planList.querySelectorAll(".plan-item__del").forEach((btn) => {
      btn.addEventListener("click", () => deletePlan(btn.dataset.id));
    });
  }

  function wirePlanning() {
    btnAddPlan.addEventListener("click", async () => {
      const name = mode === "guest" ? guestNameInput.value.trim() : myName;
      if (!name) {
        showToast("Indique ton prénom d'abord (onglet Badge).");
        return;
      }
      if (!planWhen.value) {
        showToast("Choisis une date et une heure.");
        return;
      }
      const time = new Date(planWhen.value).getTime();
      if (Number.isNaN(time)) {
        showToast("Date invalide.");
        return;
      }
      const note = planNote.value.trim();
      const id = NtfyClient.randomId();
      btnAddPlan.disabled = true;
      try {
        await NtfyClient.publish(topic, {
          title: `📅 ${name} prévoit d'aller à la salle`,
          body: JSON.stringify({ type: "plan", id, name, time, note }),
        });
        rememberMyPlanId(id);
        planWhen.value = "";
        planNote.value = "";
        showToast("C'est annoncé !");
        refreshPlans();
      } catch (e) {
        console.error(e);
        if (e.status === 429) {
          showToast("Quota gratuit de notifications ntfy.sh atteint pour aujourd'hui.", 5000);
        } else {
          showToast("Erreur réseau : réessaie.");
        }
      } finally {
        btnAddPlan.disabled = false;
      }
    });
  }

  async function deletePlan(id) {
    const cache = loadPlanCache();
    const entry = cache[id];
    const ok = await confirmDialog("Annuler cette prévision ?");
    if (!ok) return;
    delete cache[id];
    savePlanCache(cache);
    renderPlans(cache);
    try {
      await NtfyClient.publish(topic, {
        title: `📅 Prévision annulée`,
        body: JSON.stringify({ type: "plan_cancel", id }),
      });
    } catch (e) {
      console.warn("Annonce d'annulation du planning impossible", e);
    }
  }

  // ---------- Invité (QR compagnon, fenêtre de 15 min) ----------
  function wireInviteTab() {
    const onFile = async (input) => {
      const file = input.files[0];
      if (!file) return;
      try {
        const dataUrl = await readAndCompressImage(file);
        guestQrDataUrl = dataUrl;
        localStorage.setItem(LS.guestImage, dataUrl);
        renderInviteTab();
        showToast("QR invité enregistré.");
      } catch (e) {
        showToast("Impossible de lire cette image.");
      }
    };
    guestQrFileInput.addEventListener("change", () => onFile(guestQrFileInput));
    guestQrFileInputSettings.addEventListener("change", () => onFile(guestQrFileInputSettings));
    renderInviteTab();
  }

  async function refreshInviteTab() {
    if (mode !== "owner") return;
    try {
      const history = await NtfyClient.getHistory(topic, 1);
      lastMainEntry = history[0] || null;
    } catch (e) {
      console.warn("Vérification de la fenêtre invité impossible", e);
    }
    renderInviteTab();
  }

  function renderInviteTab() {
    if (!guestQrDataUrl) {
      inviteSetup.classList.remove("hidden");
      inviteMain.classList.add("hidden");
      return;
    }
    inviteSetup.classList.add("hidden");
    inviteMain.classList.remove("hidden");
    inviteQrImage.src = guestQrDataUrl;

    if (!lastMainEntry) {
      inviteQrWrap.classList.add("hidden");
      inviteStatus.textContent = "Utilise d'abord le QR principal (onglet Badge) : le QR invité s'active pour 15 minutes à partir de ce moment-là.";
      return;
    }
    const elapsed = Date.now() - lastMainEntry._time;
    if (elapsed < FIFTEEN_MIN_MS) {
      inviteQrWrap.classList.remove("hidden");
      const remain = FIFTEEN_MIN_MS - elapsed;
      const m = Math.floor(remain / 60000);
      const s = Math.floor((remain % 60000) / 1000);
      inviteStatus.textContent = `Dernière entrée : ${escapeHtml(lastMainEntry.name)} à ${fmtClock(lastMainEntry._time)}. Encore ${m}:${String(s).padStart(2, "0")} pour faire entrer un invité.`;
    } else {
      inviteQrWrap.classList.add("hidden");
      inviteStatus.textContent = `Fenêtre expirée. Dernière entrée : ${escapeHtml(lastMainEntry.name)} à ${fmtClock(lastMainEntry._time)}. Utilise à nouveau le QR principal pour la réactiver.`;
    }
  }

  const isAndroid = /Android/i.test(navigator.userAgent);

  function updateNtfyLinks() {
    // Lien "intent://" Android : ouvre directement l'app ntfy déjà abonnée au
    // bon canal si elle est installée, sinon bascule automatiquement sur sa
    // fiche Play Store (un simple "ntfy://" ne fait rien si l'app est absente,
    // car Android ne connaît alors aucun gestionnaire pour ce schéma).
    const playStoreUrl = encodeURIComponent("https://play.google.com/store/apps/details?id=io.heckel.ntfy");
    const appLink = `intent://ntfy.sh/${encodeURIComponent(topic)}?display=${encodeURIComponent("Badge salle")}#Intent;scheme=ntfy;package=io.heckel.ntfy;S.browser_fallback_url=${playStoreUrl};end`;
    const webLink = `https://ntfy.sh/${encodeURIComponent(topic)}`;
    [btnNtfyApp, btnNtfyAppGuest].forEach((btn) => {
      if (!btn) return;
      if (isAndroid) {
        btn.href = appLink;
        btn.classList.remove("hidden");
      } else {
        btn.classList.add("hidden");
      }
    });
    // Solution "sans rien installer" : la page web officielle de ntfy.sh
    // affiche aussi les notifications en direct, tant que l'onglet est ouvert.
    [btnNtfyWeb, btnNtfyWebGuest].forEach((btn) => {
      if (btn) btn.href = webLink;
    });
  }

  async function loadHistory() {
    historyList.innerHTML = `<li class="muted">Chargement…</li>`;
    try {
      const events = await NtfyClient.getHistory(topic, 5);
      if (!events.length) {
        historyList.innerHTML = `<li class="muted">Aucune utilisation récente.</li>`;
        return;
      }
      historyList.innerHTML = events
        .map((ev) => {
          const start = new Date(ev._time);
          const date = `${String(start.getDate()).padStart(2, "0")}/${String(start.getMonth() + 1).padStart(2, "0")}`;
          const time = fmtClock(ev._time);
          return `<li><strong>${escapeHtml(ev.name || "?")}</strong> — ${date} à ${time} → libre à ${fmtClock(ev.until)}</li>`;
        })
        .join("");
    } catch (e) {
      historyList.innerHTML = `<li class="muted">Historique indisponible pour l'instant.</li>`;
    }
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
    btnSettings.addEventListener("click", () => {
      settingsOverlay.classList.remove("hidden");
      loadHistory();
    });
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

    btnRegenTopic.addEventListener("click", async () => {
      const ok = await confirmDialog("Régénérer le canal ? Les anciens liens de partage cesseront de fonctionner.");
      if (!ok) return;
      topic = NtfyClient.randomTopic();
      localStorage.setItem(LS.topic, topic);
      topicValue.textContent = topic;
      updateNtfyLinks();
      shareResult.classList.add("hidden");
      showToast("Nouveau canal généré.");
      pollAndRender();
      loadHistory();
    });

    btnShare.addEventListener("click", () => {
      if (!qrDataUrl) {
        showToast("Enregistre d'abord ton QR code.");
        return;
      }
      const link = buildShareLink();
      shareLink.value = link;
      shareResult.classList.remove("hidden");
      btnNativeShare.classList.toggle("hidden", !navigator.share);
      if (link.length > 45000) {
        showToast("Attention : le lien est très long (capture trop complexe). Recadre la capture sur juste le QR code et recommence.", 6000);
      }
    });

    btnCopyShare.addEventListener("click", () => copyText(shareLink.value, "Lien copié."));

    btnShareWhatsapp.addEventListener("click", () => {
      const msg = `Voici le badge pour la salle de sport (valable 3h après utilisation) :\n${shareLink.value}`;
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
    });

    btnNativeShare.addEventListener("click", async () => {
      try {
        await navigator.share({
          title: "Badge salle de sport",
          text: "Voici le badge pour la salle de sport (valable 3h après utilisation) :",
          url: shareLink.value,
        });
      } catch (e) {
        // L'utilisateur a juste annulé le partage : rien à faire.
      }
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
      console.error(e);
      statusBanner.className = "status status--loading";
      const msg =
        e.status === 429
          ? "Quota gratuit de notifications atteint pour aujourd'hui (ça repart demain)."
          : "Connexion impossible pour l'instant…";
      statusBanner.innerHTML = `<div class="status__text">${msg}</div>`;
      btnRetry.classList.remove("hidden");
      statusBanner.appendChild(btnRetry);
      return;
    }
    render();
    if (mode === "owner" && guestQrDataUrl) refreshInviteTab();
    if (!tabPanels.planning.classList.contains("hidden")) refreshPlans();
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
    // Rafraîchit juste le texte du compte à rebours invité (sans re-sonder le
    // réseau) tant que cet onglet est visible.
    if (mode === "owner" && !tabPanels.invite.classList.contains("hidden")) {
      renderInviteTab();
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
    btnRetry.addEventListener("click", () => {
      btnRetry.classList.add("hidden");
      pollAndRender();
    });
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
      const result = await NtfyClient.lock(topic, { id, name, until });
      // Dès que la 1ère annonce est partie, on considère que c'est verrouillé
      // chez nous aussi (même si la notif différée "libre" a échoué) : sinon
      // cet appareil montrerait "libre" alors que tous les autres le voient
      // "pris", et le bouton Annuler ne serait plus accessible pour corriger.
      saveSession({ id, name, until });
      currentStatus = { locked: true, name, until, id };
      render();
      if (result.scheduleFailed) {
        showToast("Verrouillé, mais la notification de fin n'a pas pu être programmée. Vérifie avant 3h, ou annule si besoin.", 6000);
      } else {
        showToast("C'est parti, libre dans 3h.");
      }
    } catch (e) {
      console.error(e);
      if (e.status === 429) {
        showToast("Quota gratuit de notifications ntfy.sh atteint pour aujourd'hui. Réessaie plus tard.", 5000);
      } else {
        showToast("Erreur réseau : réessaie dans un instant.");
      }
      render();
    } finally {
      busy = false;
    }
  }

  async function onCancel() {
    if (!localSession) return;
    const ok = await confirmDialog("Annuler l'utilisation du badge ?");
    if (!ok) return;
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
      if (e.status === 429) {
        showToast("Quota gratuit de notifications ntfy.sh atteint pour aujourd'hui. Réessaie dans quelques minutes.", 5000);
      } else {
        showToast("Erreur réseau : réessaie.");
      }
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
