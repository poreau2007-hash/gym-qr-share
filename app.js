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
    notifyDismissed: "gymqr.notifyDismissed",
    onceSession: "gymqr.onceSession",
    usedInvites: "gymqr.usedInvites",
    people: "gymqr.people", // propriétaire : personnes ayant un lien personnel
    sharedGid: "gymqr.sharedGid", // invité : identifiant de son lien personnel
    sharedName: "gymqr.sharedName", // invité : prénom fixé par son lien
    bannedIds: "gymqr.bannedIds", // identifiants bannis connus (relayés à chaque entrée)
    joined: "gymqr.joined", // invité : lien personnel déjà signalé comme activé
    bansPublishedAt: "gymqr.bansPublishedAt", // dernière diffusion des réglages partagés (bannis + relais)
    relay: "gymqr.relay", // adresse du relais d'envoi (Cloudflare Worker)
  };

  const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
  const FIFTEEN_MIN_MS = 15 * 60 * 1000;
  const GUEST_SHOW_MS = 2 * 60 * 1000; // durée d'affichage du QR pour un invité
  const ONCE_LINK_TTL_MS = 24 * 60 * 60 * 1000; // validité d'un lien à usage unique
  const BANS_REPUBLISH_MS = 9 * 60 * 60 * 1000; // ntfy.sh oublie après ~12 h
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
  const notifyPrompt = el("notifyPrompt");
  const notifyPromptCollapsed = el("notifyPromptCollapsed");
  const btnCloseNotifyPrompt = el("btnCloseNotifyPrompt");
  const btnFullscreen = el("btnFullscreen");
  const historyList = el("historyList");
  const btnRetry = el("btnRetry");
  const confirmOverlay = el("confirmOverlay");
  const confirmMessage = el("confirmMessage");
  const confirmYes = el("confirmYes");
  const confirmNo = el("confirmNo");
  const toast = el("toast");
  const qrMarkTop = el("qrMarkTop");
  const qrMarkBottom = el("qrMarkBottom");
  const qrTimer = el("qrTimer");
  const qrHiddenNote = el("qrHiddenNote");
  const qrHiddenText = el("qrHiddenText");
  const btnReshow = el("btnReshow");
  const qrFullMarkTop = el("qrFullMarkTop");
  const qrFullMarkBottom = el("qrFullMarkBottom");
  const onceInfo = el("onceInfo");
  const onceInfoText = el("onceInfoText");
  const onceRefused = el("onceRefused");
  const onceRefusedText = el("onceRefusedText");
  const onceNameInput = el("onceName");
  const btnShareOnce = el("btnShareOnce");
  const onceResult = el("onceResult");
  const onceLink = el("onceLink");
  const btnOnceNative = el("btnOnceNative");
  const btnOnceWhatsapp = el("btnOnceWhatsapp");
  const btnOnceCopy = el("btnOnceCopy");
  const tabBtnAccess = el("tabBtnAccess");
  const personNameInput = el("personName");
  const shareFor = el("shareFor");
  const peopleList = el("peopleList");
  const bannedCard = el("bannedCard");
  const relaySection = el("relaySection");
  const relayBadge = el("relayBadge");
  const btnCopyRelayCode = el("btnCopyRelayCode");
  const relayUrlInput = el("relayUrl");
  const btnTestRelay = el("btnTestRelay");
  const relayStatus = el("relayStatus");
  const relayWarning = el("relayWarning");
  const btnOpenRelay = el("btnOpenRelay");

  // Onglets
  const tabBar = el("tabBar");
  const tabBtnInvite = el("tabBtnInvite");
  const tabPanels = { badge: el("tabBadge"), planning: el("tabPlanning"), invite: el("tabInvite"), access: el("tabAccess") };

  // Planning
  const planStart = el("planStart");
  const planEnd = el("planEnd");
  const planNote = el("planNote");
  const btnAddPlan = el("btnAddPlan");
  const calPrevMonth = el("calPrevMonth");
  const calNextMonth = el("calNextMonth");
  const calMonthLabel = el("calMonthLabel");
  const calGrid = el("calGrid");
  const dayPlanTitle = el("dayPlanTitle");
  const dayPlanList = el("dayPlanList");
  const weekPrev = el("weekPrev");
  const weekNext = el("weekNext");
  const weekLabel = el("weekLabel");
  const weekView = el("weekView");
  const weekEmpty = el("weekEmpty");
  const weekDetail = el("weekDetail");
  const btnPickDate = el("btnPickDate");
  const planAdd = el("planAdd");
  const planForm = el("planForm");
  const btnCancelAdd = el("btnCancelAdd");

  // Plein écran du QR
  const qrFull = el("qrFull");
  const qrFullImage = el("qrFullImage");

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
  let oneTime = null; // lien à usage unique : {inv, exp, name} (mode invité restreint)
  let onceRemoteUsed = false; // l'historique ntfy montre que ce lien a déjà servi
  let sessionKey = LS.session;
  let myGid = null; // invité avec lien personnel : son identifiant
  let fixedName = ""; // prénom imposé par le lien (personnel ou usage unique)
  let isBanned = false;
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
  let wakeLock = null;

  // Planning / calendrier
  let planCache = {};
  const todayForCal = new Date();
  let calViewYear = todayForCal.getFullYear();
  let calViewMonth = todayForCal.getMonth();
  let selectedDate = null; // jour choisi dans le calendrier d'ajout
  let weekStart = startOfWeek(todayForCal);
  const HOUR_PX = 30;

  const PLAN_COLORS = ["#3b82f6", "#8b5cf6", "#ec4899", "#f59e0b", "#06b6d4", "#84cc16", "#f43f5e", "#6366f1"];
  const MONTH_NAMES = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const DAY_NAMES_FULL = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

  function pad2(n) {
    return String(n).padStart(2, "0");
  }
  function dateKey(d) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }
  function startOfWeek(d) {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x;
  }
  function addDays(d, n) {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    return x;
  }
  function toMinutes(hhmm) {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
  }
  function colorForName(name) {
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return PLAN_COLORS[h % PLAN_COLORS.length];
  }

  function loadSession() {
    try {
      const raw = localStorage.getItem(sessionKey);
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
    if (s) localStorage.setItem(sessionKey, JSON.stringify(s));
    else localStorage.removeItem(sessionKey);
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
  function fmtDayTime(ts) {
    const d = new Date(ts);
    return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)} à ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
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
    if (!qr || !ch) return null;
    const inv = params.get("inv");
    const n = (params.get("n") || "").slice(0, 30);
    const r = cleanRelayUrl(params.get("r") || "", false);
    if (inv) return { qr, ch, inv, exp: Number(params.get("exp")) || 0, n, r };
    const g = params.get("g");
    if (g) return { qr, ch, g, n, r };
    return { qr, ch, r };
  }

  // Adresse de relais acceptable ? `strict` (pour une adresse reçue via le
  // canal, que n'importe quel invité pourrait publier) : uniquement un
  // Worker Cloudflare.
  function cleanRelayUrl(raw, strict) {
    const v = String(raw || "").trim().replace(/\/+$/, "");
    if (!v) return null;
    if (/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.workers\.dev$/i.test(v)) return v;
    if (/^http:\/\/localhost:\d+$/.test(v)) return v; // tests en local
    if (!strict && /^https:\/\/[a-z0-9.-]+(:\d+)?(\/[\w.\/-]*)?$/i.test(v)) return v;
    return null;
  }
  function useRelay(url, persist) {
    NtfyClient.setRelay(url);
    if (persist && url) localStorage.setItem(LS.relay, url);
  }

  function init() {
    if (location.hash.startsWith("#ev=") && history.replaceState) {
      history.replaceState(null, "", location.pathname + location.search);
    }
    const shared = parseHash();
    const hasOwnerSetup = !!localStorage.getItem(LS.topic) && !!localStorage.getItem(LS.image);
    const savedShared =
      !shared && !hasOwnerSetup
        ? { ch: localStorage.getItem(LS.sharedTopic), qr: localStorage.getItem(LS.sharedImage) }
        : null;
    const effectiveShared = shared || (savedShared && savedShared.ch && savedShared.qr ? savedShared : null);

    const savedGid = localStorage.getItem(LS.sharedGid);
    const bannedGuest =
      !shared && !hasOwnerSetup && !effectiveShared && !!savedGid && loadBannedIds().includes(savedGid);

    if (bannedGuest) {
      // Invité banni qui relance l'appli : le QR a déjà été effacé.
      mode = "guest";
      topic = localStorage.getItem(LS.sharedTopic);
      myGid = savedGid;
      btnSettings.classList.add("hidden");
      isBanned = true;
    } else if (shared && shared.inv) {
      // Lien à usage unique : mode invité restreint, rien n'est mémorisé
      // (pas de canal enregistré, pas d'URL nettoyée : un rechargement doit
      // retomber sur le même lien, qui sera alors refusé s'il a servi).
      mode = "guest";
      oneTime = { inv: shared.inv, exp: shared.exp, name: shared.n };
      fixedName = shared.n;
      useRelay(shared.r || cleanRelayUrl(localStorage.getItem(LS.relay), false), false);
      sessionKey = LS.onceSession;
      localSession = loadSession();
      if (localSession && localSession.inv !== oneTime.inv) saveSession(null);
      topic = shared.ch;
      qrDataUrl = shared.qr;
      btnSettings.classList.add("hidden");
      tabBar.classList.add("hidden");
      mainPanel.classList.remove("hidden");
      qrImage.src = qrDataUrl;
      btnUse.textContent = "Afficher le code (une seule fois)";
      if (!oneTime.name) {
        guestNameSection.classList.remove("hidden");
        guestNameInput.value = localStorage.getItem(LS.guestName) || "";
        guestNameInput.addEventListener("input", () => {
          localStorage.setItem(LS.guestName, guestNameInput.value.trim());
          refreshButtonState();
        });
      }
      onceInfoText.innerHTML =
        `🎟️ <strong>Lien à usage unique${oneTime.name ? ` pour ${escapeHtml(oneTime.name)}` : ""}.</strong> ` +
        `Le QR code ne s'affichera <strong>qu'une seule fois, pendant 2 minutes</strong>. ` +
        `Appuie sur le bouton seulement quand tu es devant le lecteur de la salle.` +
        (oneTime.exp ? `<br><span class="muted">Valable jusqu'au ${fmtDayTime(oneTime.exp)}.</span>` : "");
      NtfyClient.wasInviteUsed(topic, oneTime.inv)
        .then((used) => {
          if (used) {
            onceRemoteUsed = true;
            render();
          }
        })
        .catch(() => {});
    } else if (effectiveShared) {
      mode = "guest";
      topic = effectiveShared.ch;
      qrDataUrl = effectiveShared.qr;
      if (shared) {
        // Mémorise le lien reçu pour que l'app reste utilisable après
        // installation sur l'écran d'accueil (qui perd le lien d'origine).
        localStorage.setItem(LS.sharedTopic, topic);
        localStorage.setItem(LS.sharedImage, qrDataUrl);
        if (shared.r) localStorage.setItem(LS.relay, shared.r);
        if (shared.g) {
          localStorage.setItem(LS.sharedGid, shared.g);
          localStorage.setItem(LS.sharedName, shared.n || "");
        } else {
          localStorage.removeItem(LS.sharedGid);
          localStorage.removeItem(LS.sharedName);
        }
        if (history.replaceState) {
          history.replaceState(null, "", location.pathname + location.search);
        }
      }
      btnSettings.classList.add("hidden");
      useRelay(cleanRelayUrl(localStorage.getItem(LS.relay), false), false);
      myGid = localStorage.getItem(LS.sharedGid);
      fixedName = myGid ? localStorage.getItem(LS.sharedName) || "" : "";
      if (!fixedName) {
        guestNameSection.classList.remove("hidden");
        guestNameInput.value = localStorage.getItem(LS.guestName) || "";
        guestNameInput.addEventListener("input", () => {
          localStorage.setItem(LS.guestName, guestNameInput.value.trim());
          refreshButtonState();
        });
      }
      mainPanel.classList.remove("hidden");
      qrImage.src = qrDataUrl;
      btnUse.textContent = "Afficher le code";
      if (myGid && loadBannedIds().includes(myGid)) {
        applyBan();
      } else if (myGid && localStorage.getItem(LS.joined) !== myGid) {
        // Prévient le propriétaire que le lien a été ouvert (notification discrète).
        NtfyClient.publish(topic, {
          title: `👋 ${fixedName || "Quelqu'un"} a activé son accès`,
          message: `${fixedName || "Quelqu'un"} a ouvert son lien personnel : il/elle a maintenant le QR code.`,
          data: { type: "join", gid: myGid, name: fixedName },
          priority: 2,
        })
          .then(() => localStorage.setItem(LS.joined, myGid))
          .catch(() => {});
      }
      updateNtfyLinks();
    } else {
      mode = "owner";
      useRelay(cleanRelayUrl(localStorage.getItem(LS.relay), false), false);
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
      tabBtnAccess.classList.remove("hidden");
      guestQrDataUrl = localStorage.getItem(LS.guestImage);
      wireInviteTab();

      wireOwnerSetup();
      wireSettings();
      wireOnceShare();
      wireRelay();
      wireAccessTab();
      renderPeople();
    }

    wireTabs();
    wirePlanning();
    wireMainActions();
    wireFullscreen();
    wirePrivacy();
    if (oneTime || isBanned) {
      notifyPrompt.classList.add("hidden");
      notifyPromptCollapsed.classList.add("hidden");
    } else {
      wireNotifyPrompt();
    }
    startPolling();
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) pollAndRender();
    });
    window.addEventListener("focus", pollAndRender);
    registerServiceWorker();
    wireInstallPrompt();
  }

  // ---------- Image: lecture + compression ----------
  // ---- Image du QR : recadrée sur le code, en noir et blanc pur, et légère ----
  // Une capture d'écran brute pèse très lourd une fois mise dans un lien
  // (WhatsApp coupe les liens trop longs : le QR n'arrive alors pas). On
  // recadre sur le QR quand le navigateur sait le repérer (Chrome Android),
  // puis on passe en noir et blanc pur : un QR n'a que ces deux couleurs, ça
  // pèse 10 fois moins et c'est même plus net à scanner.
  function loadImageEl(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onerror = () => reject(new Error("Image invalide"));
      img.onload = () => resolve(img);
      img.src = src;
    });
  }

  async function detectQrBox(canvas) {
    try {
      if (!("BarcodeDetector" in window)) return null;
      const found = await new window.BarcodeDetector({ formats: ["qr_code"] }).detect(canvas);
      return found && found[0] && found[0].boundingBox ? found[0].boundingBox : null;
    } catch (e) {
      return null;
    }
  }

  // Seuil de Otsu sur un tableau de niveaux de gris (0-255).
  function otsuThreshold(gray) {
    const hist = new Array(256).fill(0);
    for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
    const total = gray.length;
    let sum = 0;
    for (let t = 0; t < 256; t++) sum += t * hist[t];
    let sumB = 0, wB = 0, best = 0, threshold = 128;
    for (let t = 0; t < 256; t++) {
      wB += hist[t];
      if (!wB) continue;
      const wF = total - wB;
      if (!wF) break;
      sumB += t * hist[t];
      const between = wB * wF * (sumB / wB - (sum - sumB) / wF) ** 2;
      if (between > best) {
        best = between;
        threshold = t;
      }
    }
    return threshold;
  }

  // Passe le canvas en noir et blanc pur. Renvoie false (et n'y touche pas)
  // si le résultat semble absurde (image presque toute noire ou blanche).
  function binarizeCanvas(canvas) {
    const ctx = canvas.getContext("2d");
    const { width, height } = canvas;
    const data = ctx.getImageData(0, 0, width, height);
    const px = data.data;
    const gray = new Uint8Array(width * height);
    for (let i = 0, k = 0; i < px.length; i += 4, k++) gray[k] = (px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000;
    const t = otsuThreshold(gray);
    let dark = 0;
    for (let k = 0; k < gray.length; k++) if (gray[k] <= t) dark++;
    const ratio = dark / gray.length;
    if (ratio < 0.08 || ratio > 0.75) return false;
    for (let i = 0, k = 0; i < px.length; i += 4, k++) {
      const v = gray[k] <= t ? 0 : 255;
      px[i] = px[i + 1] = px[i + 2] = v;
      px[i + 3] = 255;
    }
    ctx.putImageData(data, 0, 0);
    return true;
  }

  async function renderQrImage(img, { maxDim, crop }) {
    // 1) copie de travail (plafonnée) pour repérer le QR
    const cap = 2000;
    const k0 = Math.min(1, cap / Math.max(img.naturalWidth, img.naturalHeight));
    const work = document.createElement("canvas");
    work.width = Math.max(1, Math.round(img.naturalWidth * k0));
    work.height = Math.max(1, Math.round(img.naturalHeight * k0));
    const wctx = work.getContext("2d");
    wctx.fillStyle = "#ffffff";
    wctx.fillRect(0, 0, work.width, work.height);
    wctx.drawImage(img, 0, 0, work.width, work.height);
    let sx = 0, sy = 0, sw = work.width, sh = work.height;
    if (crop) {
      const box = await detectQrBox(work);
      if (box && box.width > 40 && box.height > 40) {
        const m = Math.max(box.width, box.height) * 0.12; // marge blanche autour du code
        sx = Math.max(0, Math.floor(box.x - m));
        sy = Math.max(0, Math.floor(box.y - m));
        sw = Math.min(work.width - sx, Math.ceil(box.width + 2 * m));
        sh = Math.min(work.height - sy, Math.ceil(box.height + 2 * m));
      }
    }
    // 2) mise à l'échelle
    const k = Math.min(1, maxDim / Math.max(sw, sh));
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(sw * k));
    out.height = Math.max(1, Math.round(sh * k));
    const ctx = out.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(work, sx, sy, sw, sh, 0, 0, out.width, out.height);
    binarizeCanvas(out);
    return out.toDataURL("image/png");
  }

  function readAndCompressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () => {
        loadImageEl(reader.result)
          .then((img) => renderQrImage(img, { maxDim: 420, crop: true }))
          .then(resolve, reject);
      };
      reader.readAsDataURL(file);
    });
  }

  // Version allégée pour les liens (QR déjà enregistré, parfois ancien et lourd).
  let shareQrPromise = null;
  function getShareQr() {
    if (!shareQrPromise) {
      shareQrPromise = (async () => {
        if (!qrDataUrl || qrDataUrl.length < 15000) return qrDataUrl;
        try {
          const img = await loadImageEl(qrDataUrl);
          const light = await renderQrImage(img, { maxDim: 380, crop: false });
          return light.length < qrDataUrl.length ? light : qrDataUrl;
        } catch (e) {
          return qrDataUrl;
        }
      })();
    }
    return shareQrPromise;
  }

  function wireOwnerSetup() {
    qrFileInput.addEventListener("change", async () => {
      const file = qrFileInput.files[0];
      if (!file) return;
      try {
        const dataUrl = await readAndCompressImage(file);
        qrDataUrl = dataUrl;
        shareQrPromise = null;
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
      if (tab === "access") renderPeople();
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

  function buildMonthDays(year, month) {
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7; // 0 = lundi
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
    return cells;
  }

  async function refreshPlans() {
    planCache = loadPlanCache();
    try {
      const events = await NtfyClient.getPlanEvents(topic, 12);
      for (const ev of events) {
        if (ev.type === "plan") {
          planCache[ev.id] = {
            id: ev.id,
            name: ev.name,
            date: ev.date,
            start: ev.start,
            end: ev.end,
            note: ev.note || "",
            time: ev.time,
          };
        } else if (ev.type === "plan_cancel") {
          delete planCache[ev.id];
        }
      }
    } catch (e) {
      console.warn("Rafraîchissement du planning impossible", e);
    }
    // Nettoyage : on garde une semaine de séances passées (pour que la vue
    // semaine reste complète), en se basant sur l'heure de FIN du créneau.
    const cutoff = Date.now() - 7 * 24 * 3600 * 1000;
    for (const id of Object.keys(planCache)) {
      const p = planCache[id];
      const endTime = p.end ? new Date(`${p.date}T${p.end}`).getTime() : p.time;
      if (!p.date || !p.start || !p.end || Number.isNaN(endTime) || endTime < cutoff) delete planCache[id];
    }
    savePlanCache(planCache);
    renderPlanning();
  }

  function renderPlanning() {
    renderWeek();
    renderCalendar();
    if (selectedDate) renderDayPlans();
  }

  // Place les séances qui se chevauchent côte à côte (colonnes) dans un jour.
  function layoutDay(entries) {
    const items = entries
      .map((p) => ({ p, s: toMinutes(p.start), e: toMinutes(p.end) }))
      .sort((a, b) => a.s - b.s || a.e - b.e);
    let cluster = [];
    let clusterEnd = -1;
    const flush = () => {
      const lanes = Math.max(...cluster.map((it) => it.lane)) + 1;
      cluster.forEach((it) => (it.lanes = lanes));
      cluster = [];
    };
    for (const it of items) {
      if (cluster.length && it.s >= clusterEnd) flush();
      const laneEnds = [];
      cluster.forEach((c) => (laneEnds[c.lane] = Math.max(laneEnds[c.lane] ?? -1, c.e)));
      let lane = laneEnds.findIndex((end) => end <= it.s);
      if (lane === -1) lane = laneEnds.length;
      it.lane = lane;
      cluster.push(it);
      clusterEnd = Math.max(clusterEnd, it.e);
    }
    if (cluster.length) flush();
    return items;
  }

  function renderWeek() {
    const days = [...Array(7)].map((_, i) => addDays(weekStart, i));
    const last = days[6];
    weekLabel.textContent =
      weekStart.getMonth() === last.getMonth()
        ? `${weekStart.getDate()} – ${last.getDate()} ${MONTH_NAMES[last.getMonth()]}`
        : `${weekStart.getDate()} ${MONTH_NAMES[weekStart.getMonth()].slice(0, 4)}. – ${last.getDate()} ${MONTH_NAMES[last.getMonth()].slice(0, 4)}.`;

    const keys = days.map(dateKey);
    const weekEntries = Object.values(planCache).filter((p) => keys.includes(p.date));
    let startH = 7;
    let endH = 22;
    weekEntries.forEach((p) => {
      startH = Math.min(startH, Math.floor(toMinutes(p.start) / 60));
      endH = Math.max(endH, Math.ceil(toMinutes(p.end) / 60));
    });
    const height = (endH - startH) * HOUR_PX;
    const today = dateKey(new Date());
    const DAY_SHORT = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

    const head = days
      .map((d, i) => `<div class="week-dayhead${keys[i] === today ? " week-dayhead--today" : ""}"><span>${DAY_SHORT[i]}</span><strong>${d.getDate()}</strong></div>`)
      .join("");

    let hours = "";
    for (let h = startH; h < endH; h++) {
      hours += `<span class="week-hour" style="top:${(h - startH) * HOUR_PX}px">${h}h</span>`;
    }

    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const cols = keys
      .map((key) => {
        const blocks = layoutDay(weekEntries.filter((p) => p.date === key))
          .map(({ p, s, e, lane, lanes }) => {
            const top = ((s - startH * 60) / 60) * HOUR_PX;
            const h = Math.max(((e - s) / 60) * HOUR_PX, 22);
            const left = (lane / lanes) * 100;
            const width = 100 / lanes;
            return `<button type="button" class="week-ev" data-id="${p.id}" style="top:${top}px;height:${h}px;left:calc(${left}% + 1px);width:calc(${width}% - 2px);background:${colorForName(p.name)}"><span class="week-ev__name">${escapeHtml(p.name)}</span><span class="week-ev__time">${p.start.replace(":00", "h").replace(":", "h")}</span></button>`;
          })
          .join("");
        const nowLine =
          key === today && nowMin >= startH * 60 && nowMin <= endH * 60
            ? `<div class="week-now" style="top:${((nowMin - startH * 60) / 60) * HOUR_PX}px"></div>`
            : "";
        return `<div class="week-col${key === today ? " week-col--today" : ""}" style="height:${height}px;background-size:100% ${HOUR_PX}px">${nowLine}${blocks}</div>`;
      })
      .join("");

    weekView.innerHTML = `<div class="week-head"><div></div>${head}</div><div class="week-body"><div class="week-hours" style="height:${height}px">${hours}</div>${cols}</div>`;
    weekEmpty.classList.toggle("hidden", weekEntries.length > 0);
    weekView.querySelectorAll(".week-ev").forEach((btn) => {
      btn.addEventListener("click", () => showWeekDetail(btn.dataset.id));
    });
    if (weekDetail.dataset.id && !planCache[weekDetail.dataset.id]) hideWeekDetail();
  }

  function showWeekDetail(id) {
    const p = planCache[id];
    if (!p) return;
    const mine = loadMyPlanIds().has(id);
    weekDetail.dataset.id = id;
    weekDetail.style.borderColor = colorForName(p.name);
    weekDetail.innerHTML = `<div><strong>${escapeHtml(p.name)}</strong> — ${fmtPlanDay(p.date)}, ${p.start}–${p.end}${p.note ? `<div class="muted">${escapeHtml(p.note)}</div>` : ""}</div>${mine ? `<button type="button" class="plan-chip__del plan-chip__del--detail" aria-label="Supprimer">Supprimer</button>` : ""}`;
    weekDetail.classList.remove("hidden");
    const del = weekDetail.querySelector("button");
    if (del) del.addEventListener("click", () => deletePlan(id));
  }

  function hideWeekDetail() {
    delete weekDetail.dataset.id;
    weekDetail.classList.add("hidden");
  }

  function renderCalendar() {
    calMonthLabel.textContent = `${MONTH_NAMES[calViewMonth]} ${calViewYear}`;
    const cells = buildMonthDays(calViewYear, calViewMonth);
    const today = dateKey(new Date());
    calGrid.innerHTML = cells
      .map((d) => {
        if (!d) return `<div class="cal-cell cal-cell--empty"></div>`;
        const key = dateKey(d);
        const dayPlans = Object.values(planCache)
          .filter((p) => p.date === key)
          .sort((a, b) => a.start.localeCompare(b.start));
        const dots = dayPlans
          .slice(0, 3)
          .map((p) => `<span class="cal-dot" style="background:${colorForName(p.name)}"></span>`)
          .join("");
        const extra = dayPlans.length > 3 ? `<span class="cal-dot-extra">+${dayPlans.length - 3}</span>` : "";
        const classes = ["cal-cell"];
        if (key === today) classes.push("cal-cell--today");
        if (key === selectedDate) classes.push("cal-cell--selected");
        return `<button type="button" class="${classes.join(" ")}" data-date="${key}"><span class="cal-cell__num">${d.getDate()}</span><span class="cal-cell__dots">${dots}${extra}</span></button>`;
      })
      .join("");
    calGrid.querySelectorAll(".cal-cell:not(.cal-cell--empty)").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedDate = btn.dataset.date;
        renderCalendar();
        renderDayPlans();
        planForm.classList.remove("hidden");
        planForm.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
  }

  function openPlanAdd() {
    selectedDate = null;
    calViewYear = weekStart.getFullYear();
    calViewMonth = weekStart.getMonth();
    planForm.classList.add("hidden");
    planAdd.classList.remove("hidden");
    btnPickDate.classList.add("hidden");
    renderCalendar();
    planAdd.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function closePlanAdd() {
    selectedDate = null;
    planAdd.classList.add("hidden");
    btnPickDate.classList.remove("hidden");
  }

  function fmtPlanDay(key) {
    const d = new Date(key + "T00:00:00");
    const day = DAY_NAMES_FULL[(d.getDay() + 6) % 7];
    return `${day.charAt(0).toUpperCase()}${day.slice(1)} ${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;
  }

  function renderDayPlans() {
    dayPlanTitle.textContent = fmtPlanDay(selectedDate);
    const myIds = loadMyPlanIds();
    const entries = Object.values(planCache)
      .filter((p) => p.date === selectedDate)
      .sort((a, b) => a.start.localeCompare(b.start));
    if (!entries.length) {
      dayPlanList.innerHTML = `<p class="muted">Personne d'autre n'a prévu d'y aller ce jour-là.</p>`;
      return;
    }
    dayPlanList.innerHTML = entries
      .map((p) => {
        const mine = myIds.has(p.id);
        const note = p.note ? ` — ${escapeHtml(p.note)}` : "";
        const del = mine ? `<button class="plan-chip__del" data-id="${p.id}" aria-label="Supprimer">✕</button>` : "";
        return `<div class="plan-chip" style="background:${colorForName(p.name)}"><span class="plan-chip__text"><strong>${escapeHtml(p.name)}</strong> ${p.start}–${p.end}${note}</span>${del}</div>`;
      })
      .join("");
    dayPlanList.querySelectorAll(".plan-chip__del").forEach((btn) => {
      btn.addEventListener("click", () => deletePlan(btn.dataset.id));
    });
  }

  function wirePlanning() {
    weekPrev.addEventListener("click", () => {
      weekStart = addDays(weekStart, -7);
      hideWeekDetail();
      renderWeek();
    });
    weekNext.addEventListener("click", () => {
      weekStart = addDays(weekStart, 7);
      hideWeekDetail();
      renderWeek();
    });
    btnPickDate.addEventListener("click", openPlanAdd);
    btnCancelAdd.addEventListener("click", closePlanAdd);
    planCache = loadPlanCache();
    renderWeek();

    calPrevMonth.addEventListener("click", () => {
      calViewMonth--;
      if (calViewMonth < 0) {
        calViewMonth = 11;
        calViewYear--;
      }
      renderCalendar();
    });
    calNextMonth.addEventListener("click", () => {
      calViewMonth++;
      if (calViewMonth > 11) {
        calViewMonth = 0;
        calViewYear++;
      }
      renderCalendar();
    });

    btnAddPlan.addEventListener("click", async () => {
      const name = mode === "guest" ? guestNameInput.value.trim() : myName;
      if (!name) {
        showToast("Indique ton prénom d'abord (onglet Badge).");
        return;
      }
      if (!selectedDate) {
        showToast("Choisis d'abord un jour dans le calendrier.");
        return;
      }
      if (!planStart.value || !planEnd.value) {
        showToast("Choisis une heure de début et de fin.");
        return;
      }
      if (planStart.value >= planEnd.value) {
        showToast("L'heure de fin doit être après l'heure de début.");
        return;
      }
      const time = new Date(`${selectedDate}T${planStart.value}`).getTime();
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
          message: `${fmtPlanDay(selectedDate)}, de ${planStart.value} à ${planEnd.value}.${note ? ` (${note})` : ""}`,
          data: { type: "plan", id, name, date: selectedDate, start: planStart.value, end: planEnd.value, note, time },
        });
        rememberMyPlanId(id);
        // Affichage immédiat, sans attendre l'aller-retour réseau.
        planCache[id] = { id, name, date: selectedDate, start: planStart.value, end: planEnd.value, note, time };
        savePlanCache(planCache);
        weekStart = startOfWeek(new Date(`${selectedDate}T00:00:00`));
        planNote.value = "";
        closePlanAdd();
        renderPlanning();
        tabPanels.planning.scrollIntoView({ behavior: "smooth", block: "start" });
        showToast("C'est annoncé !");
        refreshPlans();
      } catch (e) {
        console.error(e);
        showToast(sendFailMessage(e), 6000);
      } finally {
        btnAddPlan.disabled = false;
      }
    });
  }

  async function deletePlan(id) {
    const ok = await confirmDialog("Annuler cette prévision ?");
    if (!ok) return;
    const entry = planCache[id];
    delete planCache[id];
    savePlanCache(planCache);
    hideWeekDetail();
    renderPlanning();
    try {
      await NtfyClient.publish(topic, {
        title: `📅 Prévision annulée`,
        message: entry
          ? `${entry.name} ne viendra finalement pas ${fmtPlanDay(entry.date).toLowerCase()} (${entry.start}–${entry.end}).`
          : "Une prévision a été annulée.",
        data: { type: "plan_cancel", id },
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

  function applyNotifyPromptState() {
    const dismissed = localStorage.getItem(LS.notifyDismissed) === "1";
    notifyPrompt.classList.toggle("hidden", dismissed);
    notifyPromptCollapsed.classList.toggle("hidden", !dismissed);
  }

  function dismissNotifyPrompt() {
    localStorage.setItem(LS.notifyDismissed, "1");
    applyNotifyPromptState();
  }

  function wireNotifyPrompt() {
    applyNotifyPromptState();
    btnCloseNotifyPrompt.addEventListener("click", dismissNotifyPrompt);
    notifyPromptCollapsed.addEventListener("click", () => {
      localStorage.removeItem(LS.notifyDismissed);
      applyNotifyPromptState();
    });
    // On considère l'abonnement fait dès qu'on a cliqué un des liens : on
    // réduit la carte pour ne plus gêner (elle reste rouvrable au besoin).
    [btnNtfyApp, btnNtfyWeb, btnNtfyAppGuest, btnNtfyWebGuest].forEach((btn) => {
      if (btn) btn.addEventListener("click", dismissNotifyPrompt);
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
          const tag = ev.inv ? ` <span class="muted">(lien unique)</span>` : "";
          return `<li><strong>${escapeHtml(ev.name || "?")}</strong>${tag} — ${date} à ${time} → libre à ${fmtClock(ev.until)}</li>`;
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
      renderRelayState();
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
        shareQrPromise = null;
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
      if (NtfyClient.getRelay()) {
        relayStatus.textContent = "⚠️ Nouveau canal : recopie le code du relais dans Cloudflare (Deploy), puis « Enregistrer et tester ».";
        showToast("Nouveau canal généré. Mets à jour ton relais (Réglages → Relais d'envoi).", 6000);
      } else {
        showToast("Nouveau canal généré.");
      }
      pollAndRender();
      loadHistory();
    });

    btnShare.addEventListener("click", () => {
      if (!qrDataUrl) {
        showToast("Enregistre d'abord ton QR code.");
        return;
      }
      const name = personNameInput.value.trim();
      if (!name) {
        showToast("Indique le prénom de la personne.");
        personNameInput.focus();
        return;
      }
      const people = loadPeople();
      const gid = NtfyClient.randomId();
      people[gid] = { name, created: Date.now() };
      savePeople(people);
      personNameInput.value = "";
      showPersonLink(gid);
      renderPeople();
    });

    btnCopyShare.addEventListener("click", () => copyText(shareLink.value, "Lien copié."));

    btnShareWhatsapp.addEventListener("click", () => {
      const msg = `Voici ton accès personnel au badge de la salle de sport (ne le transfère pas, il est à ton nom) :\n${shareLink.value}`;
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

  function wireOnceShare() {
    const onceMessage = () =>
      `Voici un accès à la salle de sport, valable une seule fois (le QR s'affiche 2 minutes, ouvre-le seulement devant le lecteur). Il expire dans 24 h :\n${onceLink.value}`;

    btnShareOnce.addEventListener("click", async () => {
      if (!qrDataUrl) {
        showToast("Enregistre d'abord ton QR code.");
        return;
      }
      const friend = onceNameInput.value.trim();
      if (!friend) {
        showToast("Indique le prénom de ton ami.");
        onceNameInput.focus();
        return;
      }
      onceLink.value = buildOnceLink(friend, await getShareQr());
      onceResult.classList.remove("hidden");
      btnOnceNative.classList.toggle("hidden", !navigator.share);
    });
    btnOnceCopy.addEventListener("click", () => copyText(onceLink.value, "Lien à usage unique copié."));
    btnOnceWhatsapp.addEventListener("click", () => {
      window.open(`https://wa.me/?text=${encodeURIComponent(onceMessage())}`, "_blank");
    });
    btnOnceNative.addEventListener("click", async () => {
      try {
        await navigator.share({ title: "Accès salle (usage unique)", text: onceMessage() });
      } catch (e) {
        // partage annulé
      }
    });
  }

  function buildOnceLink(friend, qr) {
    const base = `${location.origin}${location.pathname}`;
    const inv = NtfyClient.randomId();
    const exp = Date.now() + ONCE_LINK_TTL_MS;
    return (
      `${base}#qr=${encodeURIComponent(qr)}&ch=${encodeURIComponent(topic)}` +
      `&inv=${encodeURIComponent(inv)}&exp=${exp}&n=${encodeURIComponent(friend)}` +
      relayParam()
    );
  }

  function buildShareLink(gid, name, qr) {
    const base = `${location.origin}${location.pathname}`;
    return (
      `${base}#qr=${encodeURIComponent(qr)}&ch=${encodeURIComponent(topic)}` +
      `&g=${encodeURIComponent(gid)}&n=${encodeURIComponent(name)}` +
      relayParam()
    );
  }
  function relayParam() {
    const r = NtfyClient.getRelay();
    return r ? `&r=${encodeURIComponent(r)}` : "";
  }

  // ---------- Relais d'envoi (propriétaire) ----------
  async function relayCode() {
    const res = await fetch("relay-template.js", { cache: "no-store" });
    if (!res.ok) throw new Error("template");
    const tpl = await res.text();
    return tpl.replace("__TOPIC__", topic).replace("__ORIGIN__", location.origin);
  }

  function renderRelayState() {
    const r = NtfyClient.getRelay();
    relayBadge.textContent = r ? "actif" : "à configurer";
    relayBadge.className = `relay-badge ${r ? "relay-badge--on" : "relay-badge--off"}`;
    relayWarning.classList.toggle("hidden", !!r || mode !== "owner" || !qrDataUrl);
    if (r && !relayUrlInput.value) relayUrlInput.value = r;
  }

  function openRelaySettings() {
    settingsOverlay.classList.remove("hidden");
    loadHistory();
    relaySection.scrollIntoView({ block: "start" });
  }

  function wireRelay() {
    renderRelayState();
    btnOpenRelay.addEventListener("click", openRelaySettings);
    btnCopyRelayCode.addEventListener("click", async () => {
      try {
        copyText(await relayCode(), "Code du relais copié (avec ton canal).");
      } catch (e) {
        showToast("Impossible de préparer le code : vérifie ta connexion.");
      }
    });
    btnTestRelay.addEventListener("click", async () => {
      const url = cleanRelayUrl(relayUrlInput.value, false);
      if (!url) {
        relayStatus.textContent = "❌ Adresse invalide. Elle ressemble à https://basicfit-relais.ton-nom.workers.dev";
        return;
      }
      relayUrlInput.value = url;
      btnTestRelay.disabled = true;
      relayStatus.textContent = "Test en cours…";
      const previous = NtfyClient.getRelay();
      NtfyClient.setRelay(url);
      try {
        const res = await NtfyClient.publish(topic, {
          title: "📡 Relais configuré",
          message: "Le relais d'envoi de l'appli fonctionne.",
          data: { type: "cfg", relay: url, bans: loadBannedIds() },
          priority: 1,
        });
        useRelay(url, true);
        localStorage.setItem(LS.bansPublishedAt, String(Date.now()));
        relayStatus.textContent =
          "✅ Ça marche ! Les envois passent par ton relais. Les liens déjà envoyés le recevront automatiquement." +
          (res._relayStore === "oui"
            ? " 💾 Le relais garde l'historique : l'appli marche même si ntfy.sh est saturé."
            : "") +
          (res._relayToken === "oui" ? " 🔑 Jeton ntfy actif." : "");
        renderRelayState();
        if (!shareResult.classList.contains("hidden") && shareResult.dataset.gid) showPersonLink(shareResult.dataset.gid);
      } catch (e) {
        NtfyClient.setRelay(previous);
        relayStatus.textContent = relayErrorText(e);
      } finally {
        btnTestRelay.disabled = false;
      }
    });
  }

  function relayErrorText(e) {
    if (e.status === 401) return "❌ ntfy.sh refuse le jeton d'accès : vérifie la variable NTFY_TOKEN dans Cloudflare (copie le jeton en entier, il commence par tk_).";
    if (e.status === 404) return "❌ Le relais ne connaît pas ton canal : recopie le code du relais (bouton ci-dessus), colle-le dans Cloudflare et refais « Deploy ».";
    if (e.status === 403) return "❌ Le relais refuse cette appli : recopie le code du relais et redéploie-le.";
    if (e.status === 429) return "❌ Quota ntfy.sh atteint pour aujourd'hui. Réessaie demain.";
    if (e.status) return `❌ Erreur ${e.status} du relais.`;
    return "❌ Relais injoignable : vérifie l'adresse, et que tu as bien cliqué « Deploy » dans Cloudflare.";
  }

  // Message à afficher quand un envoi échoue.
  function sendFailMessage(e) {
    if (e && e.status === 401) return "Le jeton ntfy du relais est refusé : vérifie NTFY_TOKEN dans Cloudflare.";
    if (e && e.status === 429) return "Quota gratuit de notifications ntfy.sh atteint pour aujourd'hui. Réessaie plus tard.";
    if (e && e.code === "no_relay") {
      return mode === "owner"
        ? "ntfy.sh bloque l'envoi depuis un site : configure ton relais (⚙️ Réglages → Relais d'envoi)."
        : "Envoi bloqué par ntfy.sh. Le propriétaire doit configurer son relais puis rouvrir son appli ; réessaie ensuite.";
    }
    if (e && (e.status === 403 || e.status === 404) && NtfyClient.getRelay()) {
      return mode === "owner"
        ? "Le relais refuse l'envoi : recopie son code dans Cloudflare (⚙️ Réglages → Relais d'envoi)."
        : "Le relais du propriétaire refuse l'envoi : préviens-le.";
    }
    return "Erreur réseau : réessaie dans un instant.";
  }

  async function showPersonLink(gid) {
    const p = loadPeople()[gid];
    if (!p) return;
    const link = buildShareLink(gid, p.name, await getShareQr());
    shareLink.value = link;
    shareResult.dataset.gid = gid;
    shareFor.textContent = `Lien personnel de ${p.name} (à n'envoyer qu'à cette personne) :`;
    shareResult.classList.remove("hidden");
    btnNativeShare.classList.toggle("hidden", !navigator.share);
    shareResult.scrollIntoView({ block: "nearest" });
    if (link.length > 20000) {
      showToast("Attention : le lien est trop long, WhatsApp risque de le couper. Recadre ta capture sur juste le QR code et réimporte-la (⚙️ Réglages → Changer la photo).", 8000);
    }
  }

  // ---------- Accès : personnes, bannissement ----------
  function loadPeople() {
    try {
      return JSON.parse(localStorage.getItem(LS.people) || "{}");
    } catch (e) {
      return {};
    }
  }
  function savePeople(p) {
    localStorage.setItem(LS.people, JSON.stringify(p));
  }
  function loadBannedIds() {
    try {
      return JSON.parse(localStorage.getItem(LS.bannedIds) || "[]");
    } catch (e) {
      return [];
    }
  }
  function addBannedIds(ids) {
    const cur = loadBannedIds();
    const fresh = ids.filter((id) => id && !cur.includes(id));
    if (!fresh.length) return false;
    localStorage.setItem(LS.bannedIds, JSON.stringify(cur.concat(fresh).slice(-200)));
    return true;
  }

  // Lit les événements récents : bannissements (et, pour le propriétaire,
  // activations / dernières entrées de chaque personne).
  function processAccessEvents(events) {
    if (!events) return;
    const banned = [];
    for (const ev of events) {
      if (ev.type === "ban" && ev.gid) banned.push(ev.gid);
      if (ev.type === "bans" && Array.isArray(ev.ids)) banned.push(...ev.ids);
      if (ev.type === "cfg" && Array.isArray(ev.bans)) banned.push(...ev.bans);
      if (Array.isArray(ev.bans)) banned.push(...ev.bans);
    }
    addBannedIds(banned);

    if (mode === "owner") {
      const people = loadPeople();
      const bannedNow = loadBannedIds();
      let changed = false;
      for (const ev of events) {
        const p = ev.gid && people[ev.gid];
        if (!p) continue;
        if (ev.type === "join" && !p.joinedAt) {
          p.joinedAt = ev._time;
          changed = true;
        }
        if (ev.type === "lock" && (!p.lastUse || ev._time > p.lastUse)) {
          p.lastUse = ev._time;
          changed = true;
        }
      }
      for (const gid of Object.keys(people)) {
        if (bannedNow.includes(gid) && !people[gid].banned) {
          people[gid].banned = Date.now();
          changed = true;
        }
      }
      if (changed) {
        savePeople(people);
        if (!tabPanels.access.classList.contains("hidden")) renderPeople();
      }
      maybeRepublishBans();
    } else {
      // Invités : adresse du relais diffusée par le propriétaire (permet aux
      // liens envoyés avant le relais de continuer à fonctionner).
      let relay = null;
      for (const ev of events) {
        if (ev.type === "cfg" && ev.relay) relay = cleanRelayUrl(ev.relay, true) || relay;
      }
      if (relay && relay !== NtfyClient.getRelay()) useRelay(relay, !oneTime);
      if (myGid && !isBanned && loadBannedIds().includes(myGid)) applyBan();
    }
  }

  // ntfy.sh oublie les messages après ~12 h : le propriétaire rediffuse
  // discrètement la liste des bannis quand elle n'a pas circulé depuis 9 h.
  function maybeRepublishBans() {
    const ids = loadBannedIds();
    const relay = NtfyClient.getRelay();
    if (!relay) return; // sans relais, aucun envoi possible
    const last = Number(localStorage.getItem(LS.bansPublishedAt) || 0);
    if (Date.now() - last < BANS_REPUBLISH_MS) return;
    localStorage.setItem(LS.bansPublishedAt, String(Date.now()));
    NtfyClient.publish(topic, {
      title: "🛡️ Accès mis à jour",
      message: "Mise à jour automatique des réglages de l'appli. Rien à faire.",
      data: { type: "cfg", relay, bans: ids },
      priority: 1,
    }).catch(() => localStorage.removeItem(LS.bansPublishedAt));
  }

  // Côté invité banni : on efface le QR de l'appareil et on bloque tout.
  function applyBan() {
    isBanned = true;
    localStorage.removeItem(LS.sharedImage);
    qrDataUrl = null;
    qrImage.removeAttribute("src");
    qrFullImage.removeAttribute("src");
    saveSession(null);
    closeQrFull();
    updateWakeLock(false);
    bannedCard.classList.remove("hidden");
    mainPanel.classList.add("hidden");
    tabBar.classList.add("hidden");
    notifyPrompt.classList.add("hidden");
    notifyPromptCollapsed.classList.add("hidden");
    Object.entries(tabPanels).forEach(([name, panel]) => panel.classList.toggle("hidden", name !== "badge"));
    guestNameSection.classList.add("hidden");
    statusBanner.className = "status status--locked-other";
    statusBanner.innerHTML = `<div class="status__text">⛔ Accès retiré</div>`;
  }

  async function banPerson(gid) {
    const people = loadPeople();
    const p = people[gid];
    if (!p) return;
    const ok = await confirmDialog(
      `Bannir ${p.name} ? Son appli effacera le QR code et ne pourra plus l'afficher. Pour lui redonner l'accès, il faudra lui créer un nouveau lien.`
    );
    if (!ok) return;
    addBannedIds([gid]);
    if (shareResult.dataset.gid === gid) shareResult.classList.add("hidden");
    try {
      await NtfyClient.publish(topic, {
        title: "🚫 Accès retiré",
        message: `L'accès de ${p.name} au QR code a été retiré.`,
        data: { type: "ban", gid, name: p.name, bans: loadBannedIds() },
        priority: 2,
      });
      localStorage.setItem(LS.bansPublishedAt, String(Date.now()));
      p.banned = Date.now();
      savePeople(people);
      showToast(`${p.name} est banni(e).`);
    } catch (e) {
      console.error(e);
      // Gardé en local : la liste sera rediffusée à la prochaine entrée.
      localStorage.removeItem(LS.bansPublishedAt);
      p.banned = Date.now();
      savePeople(people);
      showToast(
        e.code === "no_relay"
          ? "Banni sur ton appli, mais l'annonce ne peut pas partir sans relais : configure-le (⚙️ Réglages → Relais d'envoi)."
          : "Banni sur ton appli, mais l'annonce n'est pas partie (réseau). Elle repartira automatiquement.",
        6000
      );
    }
    renderPeople();
  }

  function removePerson(gid) {
    const people = loadPeople();
    delete people[gid];
    savePeople(people);
    renderPeople();
  }

  function fmtShort(ts) {
    const d = new Date(ts);
    return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)} à ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function renderPeople() {
    const people = loadPeople();
    const ids = Object.keys(people).sort((a, b) => {
      const pa = people[a], pb = people[b];
      if (!!pa.banned !== !!pb.banned) return pa.banned ? 1 : -1;
      return pa.name.localeCompare(pb.name, "fr");
    });
    if (!ids.length) {
      peopleList.innerHTML = `<li class="muted">Personne pour l'instant. Crée un lien personnel ci-dessus.</li>`;
      return;
    }
    peopleList.innerHTML = ids
      .map((gid) => {
        const p = people[gid];
        let status;
        if (p.banned) status = `🚫 Banni(e) le ${fmtShort(p.banned)}`;
        else if (p.lastUse) status = `✅ Dernière entrée le ${fmtShort(p.lastUse)}`;
        else if (p.joinedAt) status = `✅ Lien ouvert le ${fmtShort(p.joinedAt)}`;
        else status = `⏳ Lien créé le ${fmtShort(p.created)}, pas encore ouvert`;
        const actions = p.banned
          ? `<button class="btn btn--small btn--ghost" data-act="remove" data-gid="${escapeHtml(gid)}">Retirer de la liste</button>`
          : `<button class="btn btn--small" data-act="link" data-gid="${escapeHtml(gid)}">🔗 Lien</button>` +
            `<button class="btn btn--small btn--danger" data-act="ban" data-gid="${escapeHtml(gid)}">🚫 Bannir</button>`;
        return (
          `<li class="person${p.banned ? " person--banned" : ""}" data-gid="${escapeHtml(gid)}">` +
          `<span class="person__dot" style="background:${colorForName(p.name)}"></span>` +
          `<div class="person__main"><strong>${escapeHtml(p.name)}</strong><span class="person__status">${status}</span></div>` +
          `<div class="person__actions">${actions}</div></li>`
        );
      })
      .join("");
  }

  function wireAccessTab() {
    peopleList.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-act]");
      if (!btn) return;
      const gid = btn.dataset.gid;
      if (btn.dataset.act === "link") showPersonLink(gid);
      else if (btn.dataset.act === "ban") banPerson(gid);
      else if (btn.dataset.act === "remove") removePerson(gid);
    });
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
      processAccessEvents(currentStatus.events);
      if (localSession && localSession.pending && localSession.until > Date.now()) {
        // Utilisation pas encore annoncée : on la garde affichée et on retente.
        currentStatus = { locked: true, name: localSession.name, until: localSession.until, id: localSession.id };
        render();
        announcePendingLock(false);
        return;
      }
    } catch (e) {
      console.error(e);
      if (isBanned) return;
      if (localSession && localSession.until > Date.now()) {
        // Hors connexion mais j'utilise le badge : le QR reste affiché.
        currentStatus = { locked: true, name: localSession.name, until: localSession.until, id: localSession.id };
        render();
        hint.textContent = "Hors connexion : le QR reste affiché.";
        return;
      }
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

  // ---------- Lien à usage unique ----------
  function usedInvites() {
    try {
      return JSON.parse(localStorage.getItem(LS.usedInvites) || "[]");
    } catch (e) {
      return [];
    }
  }
  function markInviteUsed(inv) {
    const list = usedInvites().filter((x) => x !== inv);
    list.push(inv);
    localStorage.setItem(LS.usedInvites, JSON.stringify(list.slice(-50)));
  }
  // Raison pour laquelle le lien unique est refusé (null = utilisable).
  function onceRefusal() {
    if (!oneTime) return null;
    if (onceRemoteUsed || usedInvites().includes(oneTime.inv)) {
      return "⛔ Ce lien à usage unique a déjà été utilisé : il ne fonctionne plus. Demande un nouveau lien si besoin.";
    }
    if (oneTime.exp && Date.now() > oneTime.exp) {
      return "⛔ Ce lien à usage unique a expiré (valable 24 h). Demande un nouveau lien si besoin.";
    }
    return null;
  }

  // Moment où le QR a commencé à s'afficher pour cet invité (anciennes
  // sessions sans shownAt : début de l'utilisation).
  function shownAt() {
    if (!localSession) return 0;
    return localSession.shownAt || localSession.until - THREE_HOURS_MS;
  }
  // Un invité ne voit le QR que 2 minutes (le propriétaire n'est pas limité).
  function guestDisplayOver() {
    return mode === "guest" && !!localSession && Date.now() - shownAt() > GUEST_SHOW_MS;
  }

  function render() {
    if (isBanned) {
      applyBan();
      return;
    }
    const isMine = currentStatus.locked && localSession && currentStatus.id === localSession.id;
    const refusal = !isMine ? onceRefusal() : null;

    if (oneTime) {
      onceRefused.classList.toggle("hidden", !refusal);
      onceRefusedText.textContent = refusal || "";
      onceInfo.classList.toggle("hidden", !!refusal || !!isMine);
      mainPanel.classList.toggle("hidden", !!refusal);
      guestNameSection.classList.toggle("hidden", !!refusal || !!oneTime.name || !!isMine);
    }
    qrHiddenNote.classList.add("hidden");
    qrTimer.classList.add("hidden");

    if (refusal) {
      qrWrap.classList.add("hidden");
      countdownWrap.classList.add("hidden");
      btnCancel.classList.add("hidden");
      btnUse.classList.add("hidden");
      hint.textContent = "";
      updateWakeLock(false);
      statusBanner.className = "status status--locked-other";
      statusBanner.innerHTML = `<div class="status__text">⛔ Lien inutilisable</div>`;
    } else if (!currentStatus.locked) {
      if (localSession) saveSession(null); // libéré ailleurs ou expiré naturellement
      statusBanner.className = "status status--free";
      statusBanner.innerHTML = `<div class="status__text">✅ Libre</div>`;
      qrWrap.classList.add("hidden");
      countdownWrap.classList.add("hidden");
      btnCancel.classList.add("hidden");
      btnUse.classList.remove("hidden");
      btnUse.disabled = false;
      hint.textContent = "";
      updateWakeLock(false);
    } else if (isMine) {
      statusBanner.className = "status status--locked-mine";
      statusBanner.innerHTML = `<div class="status__text">🟡 Tu utilises le badge<span class="status__sub">Libre à ${fmtClock(currentStatus.until)}</span></div>`;
      const over = guestDisplayOver();
      qrWrap.classList.toggle("hidden", over);
      countdownWrap.classList.remove("hidden");
      btnUse.classList.add("hidden");
      btnCancel.classList.remove("hidden");
      hint.textContent =
        localSession && localSession.pending
          ? "⏳ Les autres ne sont pas encore prévenus : nouvel essai automatique."
          : "Une erreur ? Tu peux annuler.";
      if (over) {
        qrHiddenNote.classList.remove("hidden");
        btnReshow.classList.toggle("hidden", !!oneTime);
        qrHiddenText.textContent = oneTime
          ? "🔒 Le QR code a été affiché 2 minutes et ne peut plus être réaffiché : ce lien ne fonctionne plus."
          : "🔒 QR code masqué automatiquement (affiché 2 minutes maximum).";
      } else if (mode === "guest") {
        qrTimer.classList.remove("hidden");
      }
      updateWakeLock(!over);
    } else {
      statusBanner.className = "status status--locked-other";
      statusBanner.innerHTML = `<div class="status__text">⚠️ Déjà utilisé par ${escapeHtml(currentStatus.name || "quelqu'un")}<span class="status__sub">Libre à ${fmtClock(currentStatus.until)}</span></div>`;
      qrWrap.classList.add("hidden");
      countdownWrap.classList.add("hidden");
      btnCancel.classList.add("hidden");
      btnUse.classList.remove("hidden");
      btnUse.disabled = true;
      hint.textContent = "Réessaie une fois que c'est libre.";
      updateWakeLock(false);
    }
    if (!isMine || guestDisplayOver()) closeQrFull();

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
      updateWatermark();
      if (mode === "guest") {
        const left = GUEST_SHOW_MS - (Date.now() - shownAt());
        const shown = !qrWrap.classList.contains("hidden");
        if (left <= 0 && shown) render(); // 2 minutes écoulées : on masque
        else if (left > 0) qrTimer.textContent = `Se masque dans ${fmtDuration(left).slice(3)}`;
      }
    }
    // Rafraîchit juste le texte du compte à rebours invité (sans re-sonder le
    // réseau) tant que cet onglet est visible.
    if (mode === "owner" && !tabPanels.invite.classList.contains("hidden")) {
      renderInviteTab();
    }
  }

  async function updateWakeLock(active) {
    try {
      if (active) {
        if (!wakeLock && "wakeLock" in navigator) {
          wakeLock = await navigator.wakeLock.request("screen");
          wakeLock.addEventListener("release", () => {
            wakeLock = null;
          });
        }
      } else if (wakeLock) {
        await wakeLock.release();
        wakeLock = null;
      }
    } catch (e) {
      // Refusé (ex. onglet en arrière-plan) : sans conséquence grave, on
      // retentera au prochain rendu (ex. retour au premier plan).
      console.warn("Wake lock indisponible", e);
    }
  }

  // Plein écran fait maison (calque blanc fixe sur tout l'écran, QR au max) :
  // fiable partout, y compris sur iPhone où l'API plein écran n'existe pas
  // pour une image. En plus, on demande au système de masquer ses barres.
  // Filigrane autour du QR (jamais dessus, pour qu'il reste lisible) : le
  // prénom de la personne qui l'affiche + date et heure à la seconde. Une
  // capture d'écran qui circule montre donc qui l'a faite, et quand.
  function updateWatermark() {
    const who = (localSession && localSession.name) || myName || "";
    const now = new Date();
    const stamp = `${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()} · ${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
    const top = `👤 ${who}`;
    const bottom = `Affiché par ${who} · ${stamp}`;
    qrMarkTop.textContent = top;
    qrMarkBottom.textContent = bottom;
    qrFullMarkTop.textContent = top;
    qrFullMarkBottom.textContent = bottom;
  }

  // QR masqué dès que l'appli passe en arrière-plan (aperçu des applis
  // récentes, changement d'appli) ; il revient dès qu'on revient dessus.
  function setPrivacyHidden(on) {
    document.body.classList.toggle("privacy-hidden", on);
  }
  function wirePrivacy() {
    document.addEventListener("visibilitychange", () => setPrivacyHidden(document.hidden));
    window.addEventListener("blur", () => setPrivacyHidden(true));
    window.addEventListener("pagehide", () => setPrivacyHidden(true));
    window.addEventListener("focus", () => setPrivacyHidden(false));
    window.addEventListener("pageshow", () => setPrivacyHidden(false));
    document.addEventListener("pointerdown", () => setPrivacyHidden(false), true);
  }

  function openQrFull() {
    updateWatermark();
    qrFullImage.src = qrDataUrl;
    qrFull.classList.remove("hidden");
    const root = document.documentElement;
    if (root.requestFullscreen && !document.fullscreenElement) {
      root.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
    }
  }

  function closeQrFull() {
    if (qrFull.classList.contains("hidden")) return;
    qrFull.classList.add("hidden");
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  }

  function wireFullscreen() {
    btnFullscreen.addEventListener("click", openQrFull);
    qrFull.addEventListener("click", closeQrFull);
    // Geste "retour" d'Android : il quitte le plein écran système → on ferme aussi le calque.
    document.addEventListener("fullscreenchange", () => {
      if (!document.fullscreenElement) closeQrFull();
    });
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
    if (fixedName) {
      btnUse.disabled = false;
    } else if (mode === "guest") {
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
    btnReshow.addEventListener("click", () => {
      if (oneTime || !localSession) return; // jamais pour un lien à usage unique
      saveSession({ ...localSession, shownAt: Date.now() });
      render();
    });
    btnRetry.addEventListener("click", () => {
      btnRetry.classList.add("hidden");
      pollAndRender();
    });
  }

  async function onUse() {
    if (isBanned) return;
    const name = fixedName || (mode === "guest" ? guestNameInput.value.trim() : myName);
    if (!name) {
      showToast("Indique ton prénom d'abord.");
      return;
    }
    if (oneTime) {
      if (onceRefusal()) {
        render();
        return;
      }
      const ok = await confirmDialog(
        "Le QR code ne s'affichera qu'une seule fois, pendant 2 minutes. Tu es bien devant le lecteur de la salle ?"
      );
      if (!ok) return;
    }
    busy = true;
    btnUse.disabled = true;
    hint.textContent = "Vérification…";
    try {
      // 1) Vérifier que personne ne l'a pris. Si la vérification est
      // impossible (réseau, ntfy.sh en panne…), on ne bloque pas l'entrée :
      // on prévient et on laisse choisir.
      let checked = true;
      try {
        const fresh = await NtfyClient.getStatus(topic);
        currentStatus = fresh;
        processAccessEvents(fresh.events);
        if (isBanned) return;
        if (fresh.locked) {
          render();
          showToast(`Trop tard, ${fresh.name} vient de le prendre.`);
          return;
        }
        if (oneTime) {
          onceRemoteUsed = await NtfyClient.wasInviteUsed(topic, oneTime.inv);
          if (onceRemoteUsed) {
            render();
            return;
          }
        }
      } catch (e) {
        console.warn("Vérification impossible", e);
        checked = false;
      }
      if (!checked) {
        busy = false;
        const ok = await confirmDialog(
          "Impossible de vérifier si le badge est libre (problème de connexion ou du service de notifications). Afficher quand même le QR code ?"
        );
        busy = true;
        if (!ok) {
          hint.textContent = "";
          refreshButtonState();
          return;
        }
      }

      // 2) Le QR s'affiche TOUT DE SUITE, avant même l'envoi de la
      // notification : l'entrée ne dépend jamais du réseau.
      const id = NtfyClient.randomId();
      const until = Date.now() + THREE_HOURS_MS;
      const session = { id, name, until, shownAt: Date.now(), pending: true };
      if (oneTime) session.inv = oneTime.inv;
      if (myGid) session.gid = myGid;
      if (oneTime) markInviteUsed(oneTime.inv);
      saveSession(session);
      currentStatus = { locked: true, name, until, id };
      render();

      // 3) Prévenir les autres (avec nouvel essai automatique si ça échoue).
      hint.textContent = "Envoi de la notification…";
      const sent = await announcePendingLock(true);
      if (sent === "ok") showToast("C'est parti, libre dans 3h.");
      else if (sent === "noschedule" && NtfyClient.hasRelayStore()) showToast("C'est parti, libre dans 3h.");
      else if (sent === "noschedule")
        showToast("C'est parti. La notification de fin n'a pas pu être programmée : pense à vérifier dans 3h.", 6000);
    } finally {
      busy = false;
      refreshButtonState();
    }
  }

  // Publie l'annonce d'une utilisation pas encore annoncée (session
  // "pending"). Appelé juste après l'affichage du QR, puis à chaque
  // vérification (toutes les 20 s, retour sur l'appli) tant que ça échoue.
  let announcing = false;
  async function announcePendingLock(first) {
    const s = localSession;
    if (!s || !s.pending || announcing) return "none";
    if (s.until <= Date.now()) {
      saveSession(null);
      return "none";
    }
    announcing = true;
    try {
      const result = await NtfyClient.lock(topic, {
        id: s.id,
        name: s.name,
        until: s.until,
        inv: s.inv,
        gid: s.gid,
        bans: loadBannedIds(),
      });
      if (mode === "owner" && loadBannedIds().length) localStorage.setItem(LS.bansPublishedAt, String(Date.now()));
      if (localSession && localSession.id === s.id) {
        const { pending, ...rest } = localSession;
        saveSession(rest);
      }
      if (!first) showToast("✅ Les autres sont maintenant prévenus.");
      render();
      return result.scheduleFailed ? "noschedule" : "ok";
    } catch (e) {
      console.warn("Annonce non envoyée, nouvel essai plus tard", e);
      if (first) {
        showToast(`QR affiché ✅ mais les autres ne sont pas encore prévenus. Nouvel essai automatique. (${sendFailMessage(e)})`, 8000);
      }
      render();
      return "failed";
    } finally {
      announcing = false;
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
      if (localSession.pending) {
        // Jamais annoncée aux autres : rien à leur dire.
        saveSession(null);
        currentStatus = { locked: false };
        render();
        showToast("Annulé.");
        return;
      }
      await NtfyClient.cancel(topic, localSession.id, localSession.name);
      saveSession(null);
      currentStatus = { locked: false };
      render();
      showToast("Annulé, c'est de nouveau libre.");
    } catch (e) {
      console.error(e);
      showToast(sendFailMessage(e), 6000);
    } finally {
      busy = false;
      btnCancel.disabled = false;
      refreshButtonState();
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
