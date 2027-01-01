(() => {
  const lobby = document.querySelector("#lobby");
  const match = document.querySelector("#match");
  const canvas = document.querySelector("#arena");
  const ctx = canvas.getContext("2d");
  const isStaticPages = location.protocol === "file:" || location.hostname.endsWith(".github.io");
  const playButton = document.querySelector("#playButton");
  const timerLabel = document.querySelector("#timer");
  const blueScoreLabel = document.querySelector("#blueScore");
  const orangeScoreLabel = document.querySelector("#orangeScore");
  const ammoLabel = document.querySelector("#ammoValue");
  const healthLabel = document.querySelector("#healthValue");
  const healthBar = document.querySelector("#healthBar");
  const elimsLabel = document.querySelector("#elims");
  const crosshair = document.querySelector("#crosshair");
  const toast = document.querySelector("#toast");
  const W = canvas.width;
  const H = canvas.height;
  const keys = new Set();
  const colors = { blue: "#50d8f1", orange: "#ff7652", lime: "#c7f34a" };
  const movementStick = document.querySelector("#movementStick");
  const aimStick = document.querySelector("#aimStick");
  let touchMove = { x: 0, y: 0 }, touchAimActive = false, touchAimAngle = 0, touchFiring = false;
  let aimAssistEnabled = true, authenticated = false, adminEventAvailable = false, adminEventActive = false, adminPowerCooldown = 0, adminPowerActive = 0;
  let chatWasCollapsed = false;
  const mapCatalog = window.VELOCITY_MAPS;
  let selectedMap = "neon-yard";
  let obstacles = mapCatalog[0].obstacles;
  const weaponCatalog = [
    { id: "pulse", name: "Pulse Marker", model: "MK-II", price: 0, magazine: 12, interval: .23, speed: 430, detail: "Balanced starter blaster" },
    { id: "repeater", name: "Rapid Repeater", model: "R-9", price: 350, magazine: 18, interval: .16, speed: 400, detail: "Fast fire · larger magazine" },
    { id: "longshot", name: "Longshot", model: "LS-4", price: 500, magazine: 8, interval: .34, speed: 560, detail: "Slower fire · high velocity" },
    { id: "scatter", name: "Scatterblast", model: "SB-5", price: 420, magazine: 6, interval: .48, speed: 390, detail: "Wide burst · close-range pressure" },
    { id: "stinger", name: "Stinger", model: "ST-8", price: 620, magazine: 14, interval: .20, speed: 500, detail: "Precise shots · quick cycling" },
    { id: "heavy", name: "Heavy Hopper", model: "HH-12", price: 760, magazine: 24, interval: .27, speed: 365, detail: "Big hopper · steady output" },
    { id: "comet", name: "Comet", model: "CM-3", price: 900, magazine: 10, interval: .29, speed: 620, detail: "High-velocity tournament marker" },
    { id: "sidekick", name: "Sidekick", model: "SK-2", price: 280, magazine: 15, interval: .13, speed: 350, detail: "Compact · rapid fire" },
    { id: "cyclone", name: "Cyclone", model: "CY-6", price: 1100, magazine: 20, interval: .19, speed: 510, detail: "Premium rapid-fire marker" }
  ];
  const gearCatalog = [
    { id: "mask-basic", slot: "mask", name: "Field Mask", icon: "◉", price: 0, detail: "Standard clear visor" },
    { id: "mask-prism", slot: "mask", name: "Prism Visor", icon: "◇", price: 220, detail: "Iridescent arena finish" },
    { id: "vest-basic", slot: "vest", name: "Utility Vest", icon: "▤", price: 0, detail: "Lightweight paint carrier" },
    { id: "vest-neon", slot: "vest", name: "Neon Rig", icon: "▣", price: 280, detail: "High-visibility team kit" },
    { id: "boots-basic", slot: "boots", name: "Court Shoes", icon: "⌁", price: 0, detail: "Reliable arena grip" },
    { id: "boots-rush", slot: "boots", name: "Rush Soles", icon: "»", price: 300, detail: "Lightweight sprint style" }
  ];
  const upgradeCatalog = [
    { id: "speed", name: "Quickstep", icon: "↯", detail: "Increase movement speed by 1% per level.", maxLevel: 30 },
    { id: "armor", name: "Impact Padding", icon: "⬡", detail: "Reduce incoming paint damage by 0.2 per level.", maxLevel: 30 },
    { id: "reload", name: "Fast Hands", icon: "⟳", detail: "Reload 0.02 sec faster per level.", maxLevel: 30 }
  ];
  const redeemableCodes = { FASTSTART: 200, NEONYARD: 150, SPEEDPAINT: 250 };
  const dummyLeaderboard = [
    { name: "NEON_NOVA", rank: "DIAMOND I", rating: 2847, wins: 186, elims: 842 },
    { name: "PAINT_KING", rank: "DIAMOND I", rating: 2794, wins: 171, elims: 790 },
    { name: "RUSH_RANGER", rank: "PLATINUM III", rating: 2681, wins: 159, elims: 721 },
    { name: "BLASTBYTE", rank: "PLATINUM II", rating: 2573, wins: 148, elims: 684 },
    { name: "SPRAYFOX", rank: "PLATINUM I", rating: 2498, wins: 137, elims: 631 },
    { name: "YARDHawk", rank: "GOLD III", rating: 2388, wins: 125, elims: 594 },
    { name: "VECTOR_77", rank: "GOLD III", rating: 2316, wins: 119, elims: 552 },
    { name: "COVERACE", rank: "GOLD II", rating: 2245, wins: 112, elims: 518 }
  ];
  const guestId = localStorage.getItem("velocity-paintball-player-id") || (() => {
    const id = crypto.randomUUID();
    localStorage.setItem("velocity-paintball-player-id", id);
    return id;
  })();
  let savedProfile;
  try { savedProfile = JSON.parse(localStorage.getItem("velocity-paintball-profile") || "null"); }
  catch { savedProfile = null; }
  selectedMap = mapCatalog.find(map => map.id === savedProfile?.selectedMap)?.id || "neon-yard";
  obstacles = mapCatalog.find(map => map.id === selectedMap).obstacles;
  const profile = {
    coins: savedProfile?.coins ?? 850,
    level: savedProfile?.level ?? 12,
    xp: savedProfile?.xp ?? 42,
    matches: savedProfile?.matches ?? 0,
    wins: savedProfile?.wins ?? 0,
    careerElims: savedProfile?.careerElims ?? 0,
    owned: savedProfile?.owned ?? ["pulse", "mask-basic", "vest-basic", "boots-basic"],
    equipped: { weapon: "pulse", mask: "mask-basic", vest: "vest-basic", boots: "boots-basic", ...savedProfile?.equipped },
    upgrades: { speed: 0, armor: 0, reload: 0, ...savedProfile?.upgrades },
    redeemed: savedProfile?.redeemed ?? [],
    party: savedProfile?.party ?? [`RANGER_${guestId.slice(0, 6).toUpperCase()}`],
    name: savedProfile?.name || `RANGER_${guestId.slice(0, 6).toUpperCase()}`
  };
  let player, bots, shots, splats, blueScore, orangeScore, elims, ammo, reserveAmmo, maxAmmo, health, timeLeft, selectedWeapon;
  let running = false, lastTime = 0, raf = 0, fireCooldown = 0, reloadTimer = 0, toastTimer, lastInputSend = 0;
  let socket = null, reconnectTimer = 0, selectedMode = "skirmish", activeMode = "skirmish", queueing = false;
  let onlineMatch = false, duelSlot = 0, remotePlayer = null, remoteShots = [], serverProfile = false, ownerAuthenticated = false, ownerKey = "";
  let aim = { x: W / 2, y: H / 2 };
  const featurePage = document.querySelector("#featurePage");
  const featureContent = document.querySelector("#featureContent");
  const chatDock = document.querySelector("#chatDock");
  const chatMessages = document.querySelector("#chatMessages");
  let unreadChat = 0;

  function toastMessage(text) {
    toast.textContent = text;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 1800);
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  function saveProfile() {
    localStorage.setItem("velocity-paintball-profile", JSON.stringify(profile));
  }

  function syncProfile() {
    document.querySelector("#coinBalance").textContent = profile.coins.toLocaleString();
    document.querySelector("#playerLevel").textContent = `LVL ${profile.level}`;
    document.querySelector("#partyCount").textContent = `${profile.party.length}/4`;
    document.querySelector("#playerName").textContent = profile.name || "RANGER_07";
  }

  function setAccountState(isAuthenticated) {
    authenticated = isAuthenticated;
    const button = document.querySelector("#accountOpen");
    const signOut = document.querySelector("#accountSignOut");
    button.textContent = isStaticPages ? "LOCAL SAVE" : isAuthenticated ? "ACCOUNT" : "SIGN IN";
    button.setAttribute("aria-label", isAuthenticated ? "Manage your game account" : "Sign in to your game account");
    signOut.classList.toggle("hidden", !isAuthenticated);
    document.querySelector("#accountStatus").textContent = isStaticPages
      ? "Your guest profile saves in this browser. Roblox sign-in and synced progress require the online game server."
      : isAuthenticated
        ? `Signed in as ${profile.name}. Your profile is saved to this game server.`
        : "Sign in with Roblox to keep your game profile, credits, and gear on this server.";
  }

  document.querySelector("#accountOpen").addEventListener("click", () => {
    document.querySelector("#accountModal").classList.remove("hidden");
  });
  document.querySelector("#accountClose").addEventListener("click", () => document.querySelector("#accountModal").classList.add("hidden"));
  document.querySelector("#accountModal").addEventListener("click", event => {
    if (event.target.id === "accountModal") event.currentTarget.classList.add("hidden");
  });
  document.querySelector("#accountSignOut").addEventListener("click", async () => {
    try {
      const response = await fetch("/auth/logout", { method: "POST", credentials: "same-origin" });
      if (!response.ok) throw new Error("Sign out failed. Please try again.");
      location.reload();
    } catch (error) {
      document.querySelector("#accountStatus").textContent = error.message;
    }
  });
  if (isStaticPages) {
    const signInButton = document.querySelector("#robloxSignInButton");
    signInButton.href = "#";
    signInButton.textContent = "SIGN-IN REQUIRES ONLINE SERVER";
    signInButton.setAttribute("aria-disabled", "true");
    signInButton.addEventListener("click", event => {
      event.preventDefault();
      toastMessage("Roblox sign-in is available on the online game server.");
    });
    document.querySelector(".account-note").textContent = "GitHub Pages saves guest progress in this browser only.";
  }
  const signInResult = new URLSearchParams(location.search).get("signin");
  if (signInResult === "success") toastMessage("Roblox account connected.");
  else if (signInResult === "failed") toastMessage("Roblox sign-in could not be completed.");
  else if (signInResult === "cancelled") toastMessage("Roblox sign-in was cancelled.");
  if (signInResult) history.replaceState(null, "", location.pathname);

  function sendSocket(type, data = {}) {
    if (!socket || socket.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify({ type, ...data }));
    return true;
  }

  function setConnectionStatus(online, message) {
    const status = document.querySelector("#serverStatus");
    status.classList.toggle("online", online);
    status.querySelector("b").textContent = isStaticPages ? "LOCAL PLAY" : online ? "ONLINE" : "OFFLINE";
    document.querySelector("#chatStatus").textContent = message || (online ? "Lobby chat · messages are public." : "Reconnecting to the game server...");
    document.querySelector("#chatForm input").disabled = !online;
    if (!online && (selectedMode === "duel" || selectedMode === "admin")) document.querySelector("#playButtonLabel").textContent = queueing ? "CANCEL SEARCH" : "SERVER OFFLINE";
    else if (!queueing) document.querySelector("#playButtonLabel").textContent = selectedMode === "duel" || selectedMode === "admin" ? modeConfig[selectedMode][2] : "PLAY NOW";
  }

  function applyServerProfile(server) {
    if (!server || typeof server !== "object") return;
    for (const key of ["coins", "level", "xp", "matches", "wins", "careerElims", "name"]) {
      if (Number.isFinite(server[key]) && key !== "name") profile[key] = server[key];
      else if (key === "name" && typeof server.name === "string") profile.name = server.name;
    }
    if (Array.isArray(server.owned)) profile.owned = server.owned;
    if (Array.isArray(server.redeemed)) profile.redeemed = server.redeemed;
    if (server.equipped && typeof server.equipped === "object") profile.equipped = { ...profile.equipped, ...server.equipped };
    if (server.upgrades && typeof server.upgrades === "object") profile.upgrades = { ...profile.upgrades, ...server.upgrades };
    serverProfile = true;
    saveProfile();
    syncProfile();
  }

  function addChatMessage({ name, text, own = false, notice = false }) {
    const row = document.createElement("div");
    row.className = `chat-message${own ? " own" : ""}${notice ? " notice" : ""}`;
    if (notice) row.textContent = text;
    else {
      const label = document.createElement("strong");
      label.textContent = `${name}: `;
      row.append(label, document.createTextNode(text));
    }
    chatMessages.append(row);
    while (chatMessages.children.length > 80) chatMessages.firstElementChild.remove();
    chatMessages.scrollTop = chatMessages.scrollHeight;
    if (!chatDock.classList.contains("collapsed") && document.hidden === false) return;
    if (!own && !notice) {
      unreadChat++;
      const badge = document.querySelector("#chatUnread");
      badge.textContent = unreadChat;
      badge.classList.remove("hidden");
    }
  }

  function appendAdminLog(text) {
    const row = document.createElement("div");
    row.className = "admin-log-item";
    row.textContent = `[${new Date().toLocaleTimeString()}] ${text}`;
    const log = document.querySelector("#adminLog");
    log.prepend(row);
    while (log.children.length > 50) log.lastElementChild.remove();
  }

  function connectSocket() {
    if (isStaticPages) {
      setConnectionStatus(false, "GitHub Pages supports bot and practice play. Online features require the game server.");
      return;
    }
    if (!("WebSocket" in window)) {
      setConnectionStatus(false, "This browser does not support online play.");
      return;
    }
    const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    try { socket = new WebSocket(`${protocol}//${location.host}/online`); }
    catch {
      setConnectionStatus(false);
      reconnectTimer = window.setTimeout(connectSocket, 2500);
      return;
    }
    socket.addEventListener("open", () => {
      socket.send(JSON.stringify({ type: "hello", id: guestId, name: profile.name || "RANGER_07" }));
      setConnectionStatus(true);
    });
    socket.addEventListener("message", event => {
      let message;
      try { message = JSON.parse(event.data); }
      catch { addChatMessage({ text: "Received an invalid server message.", notice: true }); return; }
      if (message.type === "welcome") {
        applyServerProfile(message.profile);
        setAccountState(Boolean(message.authenticated));
        setConnectionStatus(true, `Lobby chat · ${message.playerCount} online`);
        if (ownerKey) sendSocket("adminAuth", { key: ownerKey });
      } else if (message.type === "presence") {
        setConnectionStatus(true, `Lobby chat · ${message.playerCount} online`);
      } else if (message.type === "chat") {
        addChatMessage(message);
      } else if (message.type === "announcement") {
        addChatMessage({ text: `ARENA ANNOUNCEMENT · ${message.text}`, notice: true });
      } else if (message.type === "queue") {
        queueing = message.status === "waiting";
        document.querySelector("#playButton").classList.toggle("is-searching", queueing);
        document.querySelector("#playButtonLabel").textContent = queueing ? "CANCEL SEARCH" : selectedMode === "duel" ? "FIND A DUEL" : "PLAY NOW";
        if (queueing) {
          addChatMessage({ text: "Searching for an online 1v1 opponent...", notice: true });
          setConnectionStatus(true, `Searching for opponent · ${message.playersAhead || 0} ahead`);
        } else {
          setConnectionStatus(true);
        }
      } else if (message.type === "duel") {
        queueing = false;
        onlineMatch = true;
        duelSlot = message.slot;
        remotePlayer = null;
        remoteShots = [];
        setSelectedMap(message.mapId || selectedMap);
        addChatMessage({ text: `1v1 matched: ${message.opponent.name}. Good luck!`, notice: true });
        startMatch(message);
      } else if (message.type === "state" && onlineMatch) {
        applyDuelState(message);
      } else if (message.type === "duelEnd") {
        applyServerProfile(message.profile);
        onlineMatch = false;
        queueing = false;
        const result = message.winner === -1 ? "DRAW" : message.winner === duelSlot ? "VICTORY" : "DEFEAT";
        const resultTitle = document.querySelector("#resultTitle");
        resultTitle.textContent = message.opponentLeft && message.winner === duelSlot ? "OPPONENT LEFT" : result;
        resultTitle.style.color = result === "DEFEAT" ? colors.orange : colors.lime;
        document.querySelector("#resultCopy").textContent = `Final score ${message.score?.[0] ?? 0} : ${message.score?.[1] ?? 0} · +${message.credits || 0} credits`;
        adminEventActive = false;
        match.classList.remove("admin-event-active");
        document.querySelector("#adminPowerButton").classList.add("hidden");
        showMatchResult(result.toLowerCase());
        running = false;
        cancelAnimationFrame(raf);
        addChatMessage({ text: `Online duel ended · ${result}.`, notice: true });
      } else if (message.type === "profile") {
        applyServerProfile(message.profile);
        if (!featurePage.classList.contains("hidden")) renderPage();
        if (Number.isFinite(message.ownerCoins) && ownerAuthenticated) document.querySelector("#ownerCoins").textContent = message.ownerCoins.toLocaleString();
        if (message.transferred) addChatMessage({ text: `${message.transferred} credits transferred to the owner wallet.`, notice: true });
      } else if (message.type === "adminAuth" && message.ok) {
        ownerAuthenticated = true;
        document.querySelector("#adminOpen").classList.remove("hidden");
        document.querySelector("#adminLogin").classList.add("hidden");
        document.querySelector("#adminTools").classList.remove("hidden");
        document.querySelector("#ownerCoins").textContent = message.ownerCoins.toLocaleString();
        document.querySelector("#adminLog").replaceChildren();
        for (const transaction of message.transactions || []) {
          const row = document.createElement("div");
          row.className = "admin-log-item";
          row.textContent = `${transaction.player} purchased ${transaction.item} · ${transaction.amount} credits`;
          document.querySelector("#adminLog").prepend(row);
        }
        appendAdminLog("Owner session authenticated.");
      } else if (message.type === "adminLedger" && ownerAuthenticated) {
        document.querySelector("#ownerCoins").textContent = message.ownerCoins.toLocaleString();
        appendAdminLog(`${message.transaction.player} purchased ${message.transaction.item} · ${message.transaction.amount} credits transferred.`);
      } else if (message.type === "admin") {
        appendAdminLog(message.text);
      } else if (message.type === "error") {
        toastMessage(message.message || "The server rejected that action.");
        if (/owner key not accepted|owner console is disabled/i.test(message.message || "")) {
          ownerKey = "";
          ownerAuthenticated = false;
          document.querySelector("#adminTools").classList.add("hidden");
          document.querySelector("#adminLogin").classList.remove("hidden");
        }
        if (ownerAuthenticated) appendAdminLog(message.message || "Command rejected.");
      } else if (message.type === "toast") {
        toastMessage(message.message);
      }
    });
    socket.addEventListener("close", () => {
      setConnectionStatus(false);
      ownerAuthenticated = false;
      document.querySelector("#adminOpen").classList.add("hidden");
      document.querySelector("#adminTools").classList.add("hidden");
      document.querySelector("#adminLogin").classList.remove("hidden");
      if (queueing) {
        queueing = false;
        document.querySelector("#playButtonLabel").textContent = "SERVER OFFLINE";
      }
      const wasInOnlineMatch = onlineMatch;
      onlineMatch = false;
      running = false;
      cancelAnimationFrame(raf);
      if (wasInOnlineMatch) {
        match.classList.add("hidden");
        lobby.classList.remove("hidden");
        toastMessage("The online match disconnected.");
      }
      reconnectTimer = window.setTimeout(connectSocket, 2500);
    });
    socket.addEventListener("error", () => setConnectionStatus(false));
  }

  document.querySelector("#modeToggle").addEventListener("click", () => {
    const menu = document.querySelector("#modeMenu");
    menu.classList.toggle("hidden");
    document.querySelector("#modeToggle").setAttribute("aria-expanded", String(!menu.classList.contains("hidden")));
  });
  const modeConfig = {
    skirmish: ["TEAM SKIRMISH", "BOT MATCH · FIRST TO 25", "PLAY NOW"],
    duel: ["ONLINE DUEL", "LIVE 1V1 · FIRST TO 10", "FIND A DUEL"],
    admin: ["ADMIN ABUSE", "LIVE MONTHLY EVENT · ONLINE 1V1", "FIND EVENT MATCH"],
    practice: ["PRACTICE RANGE", "SOLO AIM TRAINING · NO TIMER", "START PRACTICE"]
  };
  async function refreshAdminEventStatus() {
    if (isStaticPages) {
      adminEventAvailable = false;
      document.querySelector("#adminEventMode").disabled = true;
      document.querySelector("#adminEventModeDetails").textContent = "ONLINE EVENT · USE THE SERVER VERSION";
      document.querySelector("#adminEventStatus").textContent = "GITHUB PAGES · BOT AND PRACTICE PLAY";
      document.querySelector("#adminEventBanner").classList.remove("is-live");
      return;
    }
    try {
      const response = await fetch("/event/status", { cache: "no-store" });
      if (!response.ok) throw new Error(`Event status returned ${response.status}.`);
      const status = await response.json();
      adminEventAvailable = status.active === true;
      const modeButton = document.querySelector("#adminEventMode");
      const details = document.querySelector("#adminEventModeDetails");
      const banner = document.querySelector("#adminEventBanner");
      const bannerText = document.querySelector("#adminEventStatus");
      modeButton.disabled = !adminEventAvailable;
      banner.classList.toggle("is-live", adminEventAvailable);
      if (adminEventAvailable) {
        details.textContent = "LIVE · FAIR POWERS FOR BOTH PLAYERS";
        bannerText.textContent = "ADMIN ABUSE IS LIVE · ONLINE DUELS · FAIR POWERS FOR BOTH PLAYERS";
      } else {
        const nextStart = new Date(status.nextStart);
        if (!Number.isFinite(nextStart.getTime())) throw new Error("The event schedule is invalid.");
        const hoursUntil = Math.max(0, Math.ceil((nextStart.getTime() - Date.now()) / 3600000));
        const days = Math.floor(hoursUntil / 24);
        const hours = hoursUntil % 24;
        const countdown = days ? `${days}D ${hours}H` : `${hours}H`;
        details.textContent = `NEXT EVENT IN ${countdown} · UTC`;
        bannerText.textContent = `NEXT ADMIN ABUSE · ${countdown} · THE 5TH DAY OF EACH MONTH (UTC)`;
        if (selectedMode === "admin" && !match.classList.contains("hidden")) return;
        if (selectedMode === "admin" && !featurePage.classList.contains("hidden")) showPage("play");
        if (selectedMode === "admin") {
          selectedMode = "skirmish";
          document.querySelector("#selectedModeName").textContent = modeConfig.skirmish[0];
          document.querySelector("#selectedModeDetails").textContent = modeConfig.skirmish[1];
          document.querySelector("#playButtonLabel").textContent = modeConfig.skirmish[2];
        }
      }
    } catch (error) {
      console.error("Could not refresh the Admin Abuse schedule:", error);
      adminEventAvailable = false;
      document.querySelector("#adminEventMode").disabled = true;
      document.querySelector("#adminEventModeDetails").textContent = "EVENT SCHEDULE UNAVAILABLE";
      document.querySelector("#adminEventStatus").textContent = "ADMIN ABUSE SCHEDULE UNAVAILABLE";
    }
  }
  refreshAdminEventStatus();
  window.setInterval(refreshAdminEventStatus, 30000);
  if (isStaticPages) {
    setAccountState(false);
    document.querySelector('[data-mode="duel"]').disabled = true;
    document.querySelector('[data-mode="admin"]').disabled = true;
    document.querySelector(".quick-stats").classList.add("hidden");
    document.querySelector("#accountTitle").textContent = "LOCAL GAME PROFILE";
    document.querySelector("#accountOpen").setAttribute("aria-label", "View local game profile");
  }
  document.querySelector("#modeMenu").addEventListener("click", event => {
    const button = event.target.closest("[data-mode]");
    if (!button) return;
    if (button.disabled && isStaticPages) {
      toastMessage("Online modes require the game server.");
      return;
    }
    if (button.disabled || (button.dataset.mode === "admin" && !adminEventAvailable)) {
      toastMessage("Admin Abuse opens on the 5th day of each month (UTC).");
      return;
    }
    selectedMode = button.dataset.mode;
    document.querySelector("#selectedModeName").textContent = modeConfig[selectedMode][0];
    document.querySelector("#selectedModeDetails").textContent = modeConfig[selectedMode][1];
    document.querySelector("#playButtonLabel").textContent = (selectedMode === "duel" || selectedMode === "admin") && (!socket || socket.readyState !== WebSocket.OPEN) ? "SERVER OFFLINE" : modeConfig[selectedMode][2];
    document.querySelector("#modeMenu").classList.add("hidden");
    document.querySelector("#modeToggle").setAttribute("aria-expanded", "false");
  });
  function setSelectedMap(id) {
    const selected = mapCatalog.find(map => map.id === id);
    if (!selected) return;
    selectedMap = selected.id;
    obstacles = selected.obstacles;
    profile.selectedMap = selectedMap;
    saveProfile();
    const index = mapCatalog.indexOf(selected) + 1;
    document.querySelector("#mapCount").textContent = `${String(index).padStart(2, "0")} / 08`;
    document.querySelector("#mapDisplayName").innerHTML = escapeHtml(selected.name.toUpperCase()).replace(" ", "<br />");
    document.querySelector("#mapDisplayName").style.color = selected.color;
    document.querySelectorAll(".map-menu button").forEach(button => button.classList.toggle("selected", button.dataset.map === id));
    if (player && !running) draw();
  }
  document.querySelector("#mapMenu").innerHTML = mapCatalog.map((map, index) => `<button data-map="${map.id}"><span class="map-swatch" style="background:${map.color}"></span><strong>${map.name}</strong><small>${String(index + 1).padStart(2, "0")}/08</small></button>`).join("");
  setSelectedMap(selectedMap);
  document.querySelector("#mapToggle").addEventListener("click", () => {
    const menu = document.querySelector("#mapMenu");
    menu.classList.toggle("hidden");
    document.querySelector("#mapToggle").setAttribute("aria-expanded", String(!menu.classList.contains("hidden")));
  });
  document.querySelector("#mapToggle").addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      document.querySelector("#mapToggle").click();
    }
  });
  document.querySelector("#mapMenu").addEventListener("click", event => {
    const button = event.target.closest("[data-map]");
    if (!button) return;
    setSelectedMap(button.dataset.map);
    document.querySelector("#mapMenu").classList.add("hidden");
    document.querySelector("#mapToggle").setAttribute("aria-expanded", "false");
    toastMessage(`${mapCatalog.find(map => map.id === selectedMap).name} selected.`);
  });
  document.querySelector("#chatToggle").addEventListener("click", () => {
    chatDock.classList.toggle("collapsed");
    const collapsed = chatDock.classList.contains("collapsed");
    document.querySelector("#chatToggleIcon").textContent = collapsed ? "+" : "−";
    if (!collapsed) {
      unreadChat = 0;
      document.querySelector("#chatUnread").classList.add("hidden");
    }
  });
  document.querySelector("#chatForm").addEventListener("submit", event => {
    event.preventDefault();
    const input = event.currentTarget.elements.message;
    const text = input.value.trim();
    if (!text || !sendSocket("chat", { text })) return toastMessage("Chat is offline.");
    input.value = "";
  });
  document.querySelector("#adminOpen").addEventListener("click", () => document.querySelector("#adminModal").classList.remove("hidden"));
  document.querySelector("#adminClose").addEventListener("click", () => document.querySelector("#adminModal").classList.add("hidden"));
  document.querySelector("#adminModal").addEventListener("click", event => {
    if (event.target.id === "adminModal") event.currentTarget.classList.add("hidden");
  });
  document.querySelector("#adminLogin").addEventListener("submit", event => {
    event.preventDefault();
    const key = event.currentTarget.elements.key.value;
    if (!sendSocket("adminAuth", { key })) toastMessage("The game server is offline.");
    else {
      ownerKey = key;
      event.currentTarget.elements.key.value = "";
    }
  });
  document.querySelector("#adminCommandForm").addEventListener("submit", event => {
    event.preventDefault();
    const input = event.currentTarget.elements.command;
    if (!sendSocket("adminCommand", { text: input.value })) toastMessage("The game server is offline.");
    else input.value = "";
  });

  let currentPage = "play";
  function showPage(page) {
    if (!match.classList.contains("hidden")) {
      toastMessage("Leave the match before changing menus.");
      return;
    }
    currentPage = page;
    document.querySelectorAll(".nav-link").forEach(link => link.classList.toggle("active", link.dataset.page === page));
    if (page === "play") {
      featurePage.classList.add("hidden");
      lobby.classList.remove("hidden");
      return;
    }
    lobby.classList.add("hidden");
    featurePage.classList.remove("hidden");
    renderPage();
  }

  function pageHeader(kicker, title, description) {
    return `<div class="feature-heading"><div><span class="eyebrow">${kicker}</span><h2>${title}</h2><p>${description}</p></div><button class="back-link" data-page="play">← BACK TO LOBBY</button></div>`;
  }

  function itemCard(item, kind) {
    const slot = kind === "weapon" ? "weapon" : item.slot;
    const owned = profile.owned.includes(item.id);
    const equipped = profile.equipped[slot] === item.id;
    let action = "BUY";
    if (equipped) action = "EQUIPPED";
    else if (owned) action = "EQUIP";
    else action = `✦ ${item.price}`;
    return `<div class="item-card ${equipped ? "equipped" : ""}"><div class="item-icon">${item.icon || "⌖"}</div><div class="item-copy"><strong>${item.name}</strong><small>${item.detail}</small></div><button class="item-action ${owned ? "owned" : ""}" data-action="${owned ? "equip" : "buy"}" data-kind="${kind}" data-id="${item.id}" ${equipped ? "disabled" : ""}>${action}</button></div>`;
  }

  function renderLoadout() {
    const weapons = weaponCatalog.map(item => itemCard(item, "weapon")).join("");
    const gear = gearCatalog.map(item => itemCard(item, "gear")).join("");
    const currentWeapon = weaponCatalog.find(item => item.id === profile.equipped.weapon);
    const equippedGear = gearCatalog.filter(item => profile.equipped[item.slot] === item.id);
    featureContent.innerHTML = `${pageHeader("PLAYER KIT", "LOADOUT", "Choose from nine blasters and gear up for your next arena run.")}<div class="feature-grid"><div class="feature-panel"><h3>BLASTERS · ${weaponCatalog.length} AVAILABLE</h3><div class="item-list">${weapons}</div><span class="mini-label">EQUIPMENT · COSMETIC</span><div class="item-list">${gear}</div></div><div class="feature-panel"><h3>ACTIVE KIT</h3><div class="career-hero"><div class="item-icon">⌖</div><div class="career-info"><strong>${currentWeapon?.name || "Pulse Marker"}</strong><small>${currentWeapon?.magazine || 12}-round magazine · ${currentWeapon?.model || "MK-II"}</small></div></div>${equippedGear.map(item => `<div class="stat-row"><span>${item.slot.toUpperCase()}</span><strong>${item.name}</strong></div>`).join("")}<div class="invite-note">Choose from nine distinct blasters. Movement, armor, and reload boosts each upgrade up to level 30.</div><button class="action-button" data-page="upgrades" style="margin-top:14px">VIEW UPGRADES ↗</button></div></div>`;
  }

  function renderUpgrades() {
    const upgrades = upgradeCatalog.map(item => {
      const level = profile.upgrades[item.id];
      const maxed = level >= item.maxLevel;
      const price = 200 + level * 80;
      return `<div class="upgrade-card"><div class="item-icon">${item.icon}</div><div class="upgrade-copy"><strong>${item.name} <span class="muted">LV ${level}/${item.maxLevel}</span></strong><p>${item.detail}</p><div class="upgrade-meter"><i style="width:${level / item.maxLevel * 100}%"></i></div></div><button class="item-action" data-action="upgrade" data-id="${item.id}" ${maxed ? "disabled" : ""}>${maxed ? "MAXED" : `✦ ${price}`}</button></div>`;
    }).join("");
    featureContent.innerHTML = `${pageHeader("SPEND YOUR CREDITS", "UPGRADES", "Permanent match perks. Boost up to level 30; credits spent go to the owner wallet.")}<div class="feature-grid"><div class="feature-panel"><h3>FIELD UPGRADES</h3>${upgrades}</div><div class="feature-panel"><h3>YOUR WALLET</h3><div class="career-hero"><div class="career-level">✦</div><div class="career-info"><strong>${profile.coins.toLocaleString()} CREDITS</strong><small>Online matches award credits. Purchases fund the owner wallet.</small></div></div><div class="stat-row"><span>QUICKSTEP</span><strong>${profile.upgrades.speed}/30</strong></div><div class="stat-row"><span>IMPACT PADDING</span><strong>${profile.upgrades.armor}/30</strong></div><div class="stat-row"><span>FAST HANDS</span><strong>${profile.upgrades.reload}/30</strong></div><button class="action-button" data-page="codes" style="margin-top:15px">REDEEM A CODE ↗</button></div></div>`;
  }

  function renderCodes() {
    const codes = Object.keys(redeemableCodes).map(code => `<span class="code-pill ${profile.redeemed.includes(code) ? "used" : ""}">${code}${profile.redeemed.includes(code) ? " · CLAIMED" : ""}</span>`).join("");
    featureContent.innerHTML = `${pageHeader("BONUS DROPS", "REDEEM CODE", "Enter a drop code to add credits to your wallet. Each code works once.")}<div class="feature-grid"><div class="feature-panel"><h3>CODE REDEMPTION</h3><form class="code-form" id="redeemForm"><input name="code" autocomplete="off" maxlength="24" placeholder="ENTER CODE" aria-label="Redeem code" required /><button class="action-button" type="submit">REDEEM ↗</button></form><div class="code-list">${codes}</div><div class="invite-note">Demo drop codes: FASTSTART, NEONYARD, and SPEEDPAINT. Codes are case-insensitive and can only be claimed once per device.</div></div><div class="feature-panel"><h3>WALLET</h3><div class="career-hero"><div class="career-level">✦</div><div class="career-info"><strong>${profile.coins.toLocaleString()} CREDITS</strong><small>Use credits for blasters, equipment, and upgrades.</small></div></div><button class="action-button" data-page="loadout" style="margin-top:15px">BROWSE EQUIPMENT ↗</button></div></div>`;
  }

  function renderParty() {
    const members = profile.party.map((name, index) => `<div class="party-member"><div class="member-avatar">${escapeHtml(name.slice(0, 1).toUpperCase())}</div><div class="member-copy"><strong>${escapeHtml(name)}${index === 0 ? " · LEADER" : ""}</strong><small>${index === 0 ? "You · Ready" : "Invited · Local party"}</small></div>${index > 0 ? `<button class="remove-member" data-action="remove-member" data-index="${index}" aria-label="Remove ${escapeHtml(name)}">×</button>` : '<span class="online-dot"></span>'}</div>`).join("");
    featureContent.innerHTML = `${pageHeader("SQUAD UP", "YOUR PARTY", "Bring your crew into the next arena run. Party size is limited to four.")}<div class="feature-grid"><div class="feature-panel"><h3>SQUAD ROSTER · ${profile.party.length}/4</h3><div class="party-list">${members || '<div class="empty-state">Your party is empty.</div>'}</div><form class="invite-form" id="inviteForm"><input name="friend" autocomplete="off" maxlength="18" placeholder="PLAYER NAME" aria-label="Player name to invite" required ${profile.party.length >= 4 ? "disabled" : ""} /><button class="action-button" type="submit" ${profile.party.length >= 4 ? "disabled" : ""}>＋ INVITE</button></form><div class="invite-note">Party invites are a local demo right now; adding a name updates this device's party roster but does not contact another player.</div></div><div class="feature-panel"><h3>QUEUE SETTINGS</h3><div class="stat-row"><span>MODE</span><strong>TEAM SKIRMISH</strong></div><div class="stat-row"><span>TEAM SIZE</span><strong>4v4</strong></div><div class="stat-row"><span>IN YOUR PARTY</span><strong>${profile.party.length}/4</strong></div><button class="action-button" data-action="party-play" style="margin-top:15px">PLAY WITH PARTY ↗</button></div></div>`;
  }

  function renderCareer() {
    const progress = Math.max(0, Math.min(100, profile.xp));
    const playerRating = 1000 + profile.wins * 28 + profile.careerElims * 3 + profile.level * 12;
    const playerRank = getDummyRank(playerRating);
    featureContent.innerHTML = `${pageHeader("PLAYER RECORD", "CAREER", "Your match history and milestones on the road to the top.")}<div class="career-hero"><div class="career-level">${profile.level}</div><div class="career-info"><strong>${escapeHtml(profile.name || "RANGER_07")} · ARENA RUNNER</strong><small>LEVEL ${profile.level} · ${profile.xp}/100 XP TO NEXT LEVEL</small><div class="progress-track"><i style="width:${progress}%"></i></div></div><div class="career-rank"><small>DUMMY RANK</small><strong>${playerRank}</strong><span>${playerRating} RP</span></div></div><div class="career-stats"><div class="career-stat"><b>${profile.matches}</b><small>MATCHES</small></div><div class="career-stat"><b>${profile.wins}</b><small>WINS</small></div><div class="career-stat"><b>${profile.careerElims}</b><small>ELIMINATIONS</small></div><div class="career-stat"><b>${profile.matches ? Math.round(profile.wins / profile.matches * 100) : 0}%</b><small>WIN RATE</small></div></div><div class="feature-grid"><div class="feature-panel"><h3>CAREER MILESTONES</h3><div class="stat-row"><span>FIRST MATCH</span><strong>${profile.matches ? "COMPLETE" : "NOT STARTED"}</strong></div><div class="stat-row"><span>10 ELIMINATIONS</span><strong>${profile.careerElims >= 10 ? "COMPLETE" : `${profile.careerElims}/10`}</strong></div><div class="stat-row"><span>5 WINS</span><strong>${profile.wins >= 5 ? "COMPLETE" : `${profile.wins}/5`}</strong></div></div><div class="feature-panel"><h3>REWARDS</h3><div class="stat-row"><span>WINS EARN</span><strong>+75 CR · +60 XP</strong></div><div class="stat-row"><span>ELIMINATIONS EARN</span><strong>+10 CR · +15 XP</strong></div><div class="stat-row"><span>MATCH COMPLETE</span><strong>+50 CR · +30 XP</strong></div></div></div>`;
  }

  function getDummyRank(rating) {
    if (rating >= 2800) return "DIAMOND I";
    if (rating >= 2600) return "DIAMOND II";
    if (rating >= 2400) return "PLATINUM I";
    if (rating >= 2200) return "PLATINUM II";
    if (rating >= 1900) return "GOLD I";
    if (rating >= 1600) return "GOLD II";
    if (rating >= 1300) return "SILVER I";
    return "BRONZE";
  }

  function renderLeaderboard() {
    const playerRating = 1000 + profile.wins * 28 + profile.careerElims * 3 + profile.level * 12;
    const rows = [...dummyLeaderboard, {
      name: profile.name || "RANGER_07",
      rank: getDummyRank(playerRating),
      rating: playerRating,
      wins: profile.wins,
      elims: profile.careerElims,
      isPlayer: true
    }].sort((a, b) => b.rating - a.rating);
    const leaderboardRows = rows.map((player, index) => `
      <div class="leaderboard-row${player.isPlayer ? " is-player" : ""}">
        <span class="leaderboard-place">${String(index + 1).padStart(2, "0")}</span>
        <span class="leaderboard-avatar">${escapeHtml(player.name.slice(0, 1).toUpperCase())}</span>
        <div class="leaderboard-player"><strong>${escapeHtml(player.name)}${player.isPlayer ? " · YOU" : ""}</strong><small>${escapeHtml(player.rank)}</small></div>
        <span class="leaderboard-stat"><b>${player.wins}</b><small>WINS</small></span>
        <span class="leaderboard-stat"><b>${player.elims}</b><small>ELIMS</small></span>
        <span class="leaderboard-rating"><b>${player.rating}</b><small>RP</small></span>
      </div>`).join("");
    featureContent.innerHTML = `${pageHeader("SEASON 04", "LEADERBOARD", "Demo rankings · these players are fictional.")}<div class="leaderboard-panel"><div class="leaderboard-head"><span>RANK</span><span>PLAYER</span><span>WINS</span><span>ELIMS</span><span>RATING</span></div>${leaderboardRows}<div class="demo-leaderboard-note">Dummy leaderboard · not connected to live player rankings.</div></div>`;
  }

  function renderPage() {
    if (currentPage === "loadout") renderLoadout();
    else if (currentPage === "upgrades") renderUpgrades();
    else if (currentPage === "codes") renderCodes();
    else if (currentPage === "party") renderParty();
    else if (currentPage === "career") renderCareer();
    else if (currentPage === "leaderboard") renderLeaderboard();
  }

  document.querySelectorAll("[data-page]").forEach(button => button.addEventListener("click", () => showPage(button.dataset.page)));
  featureContent.addEventListener("click", event => {
    const pageButton = event.target.closest("[data-page]");
    if (pageButton) {
      showPage(pageButton.dataset.page);
      return;
    }
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const { action, id, kind } = button.dataset;
    if (action === "party-play") {
      toastMessage(`Queueing with ${profile.party.length} player${profile.party.length === 1 ? "" : "s"}...`);
      startMatch();
      return;
    }
    if (action === "upgrade" || action === "buy" || action === "equip") {
      if (!serverProfile || !sendSocket("purchase", { id, kind: action === "upgrade" ? "upgrade" : kind })) {
        toastMessage("Connect to the game server before spending credits.");
        return;
      }
      if (action !== "equip") toastMessage("Purchase processing...");
      return;
    }
    if (action === "remove-member") {
      profile.party.splice(Number(button.dataset.index), 1);
    }
    saveProfile();
    syncProfile();
    renderPage();
  });

  featureContent.addEventListener("submit", event => {
    event.preventDefault();
    const form = event.target;
    const data = new FormData(form);
    if (form.id === "redeemForm") {
      const code = String(data.get("code") || "").trim().toUpperCase();
      if (!sendSocket("redeem", { code })) { toastMessage("Connect to the game server to redeem codes."); return; }
    } else if (form.id === "inviteForm") {
      const name = String(data.get("friend") || "").trim().replace(/\s+/g, " ");
      if (!name) { toastMessage("Enter a player name first."); return; }
      if (profile.party.length >= 4) { toastMessage("Your party is full."); return; }
      if (profile.party.some(member => member.toLowerCase() === name.toLowerCase())) { toastMessage("That player is already in your party."); return; }
      profile.party.push(name);
      toastMessage(`${name} added to your local party.`);
    }
    if (form.id === "inviteForm") {
      saveProfile();
      syncProfile();
      renderPage();
    }
  });

  syncProfile();
  playButton.addEventListener("click", playSelectedMode);
  document.querySelector("#exitButton").addEventListener("click", endMatch);
  document.querySelector("#returnButton").addEventListener("click", () => {
    document.querySelector("#matchResult").classList.add("hidden");
    document.querySelector("#matchResult").classList.remove("result-victory", "result-defeat", "result-draw");
    document.querySelector("#victoryConfetti").replaceChildren();
    endMatch();
  });

  function playSelectedMode() {
    if (selectedMode === "duel" || selectedMode === "admin") {
      if (selectedMode === "admin" && !adminEventAvailable) {
        toastMessage("Admin Abuse only runs on the 5th day of each month (UTC).");
        return;
      }
      if (queueing) {
        sendSocket("leaveQueue");
        queueing = false;
        document.querySelector("#playButton").classList.remove("is-searching");
        document.querySelector("#playButtonLabel").textContent = "FIND A DUEL";
        return;
      }
      if (!sendSocket("queue", { mapId: selectedMap, mode: selectedMode === "admin" ? "admin-abuse" : "duel" })) return toastMessage("Online matchmaking is unavailable. Check the server connection.");
      queueing = true;
      document.querySelector("#playButton").classList.add("is-searching");
      document.querySelector("#playButtonLabel").textContent = "CANCEL SEARCH";
      return;
    }
    startMatch();
  }

  function startMatch(duel = null) {
    lobby.classList.add("hidden");
    featurePage.classList.add("hidden");
    match.classList.remove("hidden");
    document.querySelector("#matchResult").classList.add("hidden");
    document.querySelector("#matchStart").classList.remove("go");
    document.querySelector("#countNumber").textContent = "3";
    activeMode = duel ? (duel.adminEvent ? "admin" : "duel") : selectedMode;
    adminEventActive = Boolean(duel?.adminEvent);
    adminPowerCooldown = 0;
    adminPowerActive = 0;
    match.classList.toggle("admin-event-active", adminEventActive);
    chatWasCollapsed = chatDock.classList.contains("collapsed");
    chatDock.classList.add("in-match");
    if (matchMedia("(pointer: coarse), (max-width: 760px)").matches) {
      chatDock.classList.add("collapsed");
      document.querySelector("#chatToggleIcon").textContent = "+";
    }
    onlineMatch = Boolean(duel);
    duelSlot = duel?.slot ?? 0;
    document.querySelector("#matchModeName").textContent = duel ? modeConfig[activeMode][0] : modeConfig[activeMode][0];
    document.querySelector("#matchOpponent").textContent = duel ? adminEventActive ? "MONTHLY EVENT · FAIR POWERS" : duel.opponent.name : activeMode === "practice" ? "AIM TRAINING" : "NEON YARD";
    document.querySelector("#scoreCap").textContent = duel || activeMode === "admin" ? "FIRST TO 10" : activeMode === "practice" ? "PRACTICE" : "FIRST TO 25";
    document.querySelector("#chatStatus").textContent = duel ? "Duel chat · only you and your opponent can see these messages." : "Lobby chat · messages are public.";
    if (!duel) {
      player = { x: 480, y: 270, r: 13, angle: 0, speed: 0, color: colors.blue, hitFlash: 0 };
      bots = activeMode === "skirmish"
        ? Array.from({ length: 4 }, (_, i) => ({
          x: 680 + (i % 2) * 90, y: 215 + Math.floor(i / 2) * 110, r: 13, color: colors.orange,
          angle: Math.PI, speed: 37 + Math.random() * 15, cooldown: 1.3 + Math.random() * 1.3, splat: 0, alive: true, respawn: 0
        }))
        : activeMode === "practice"
          ? Array.from({ length: 3 }, (_, i) => ({
            x: 650 + i * 90, y: 170 + (i % 2) * 170, r: 13, color: colors.orange,
            angle: Math.PI, speed: 0, cooldown: 99, alive: true, respawn: 0, target: true
          }))
          : [];
      remotePlayer = null;
      adminEventActive = false;
      document.querySelector("#match").classList.remove("admin-event-active");
      remoteShots = [];
    } else {
      bots = [];
    }
    shots = []; splats = []; blueScore = 0; orangeScore = 0; elims = 0;
    selectedWeapon = weaponCatalog.find(item => item.id === profile.equipped.weapon) || weaponCatalog[0];
    maxAmmo = selectedWeapon.magazine;
    ammo = maxAmmo;
    reserveAmmo = 48;
    health = 100; timeLeft = activeMode === "duel" ? 180 : 300;
    fireCooldown = 0; reloadTimer = 0; running = false;
    if (duel?.state) applyDuelState(duel.state);
    updateHud();
    clearInterval(window.matchCountdown);
    window.matchCountdown = setInterval(() => {
      const n = Number(document.querySelector("#countNumber").textContent);
      if (n > 1) document.querySelector("#countNumber").textContent = String(n - 1);
      else {
        clearInterval(window.matchCountdown);
        document.querySelector("#countNumber").textContent = "GO!";
        running = true;
        document.querySelector("#matchStart").classList.add("go");
        lastTime = performance.now();
        raf = requestAnimationFrame(loop);
      }
    }, 750);
  }

  function endMatch() {
    if (onlineMatch) sendSocket("leaveMatch");
    running = false;
    clearInterval(window.matchCountdown);
    cancelAnimationFrame(raf);
    match.classList.add("hidden");
    chatDock.classList.remove("in-match");
    chatDock.classList.toggle("collapsed", chatWasCollapsed);
    document.querySelector("#chatToggleIcon").textContent = chatWasCollapsed ? "+" : "−";
    showPage("play");
    crosshair.style.display = "none";
    onlineMatch = false;
    remotePlayer = null;
    keys.clear();
    clearTouchControls();
  }

  function updateHud() {
    blueScoreLabel.textContent = blueScore;
    orangeScoreLabel.textContent = orangeScore;
    ammoLabel.textContent = ammo;
    document.querySelector("#ammoReserve").textContent = reserveAmmo;
    document.querySelector("#blasterModel").textContent = selectedWeapon?.model || "MK-II";
    const powerButton = document.querySelector("#adminPowerButton");
    powerButton.classList.toggle("hidden", !adminEventActive);
    powerButton.disabled = !adminEventActive || adminPowerCooldown > 0;
    powerButton.innerHTML = adminPowerCooldown > 0
      ? `⚡ DASH · ${Math.ceil(adminPowerCooldown)}S`
      : adminPowerActive > 0 ? "⚡ DASH ACTIVE" : "⚡ ADMIN DASH <small>Q</small>";
    healthLabel.textContent = health;
    healthBar.style.width = `${health}%`;
    healthBar.style.background = health <= 35 ? colors.orange : colors.lime;
    elimsLabel.textContent = elims;
    if (activeMode === "practice") {
      timerLabel.textContent = "∞";
      return;
    }
    const min = Math.floor(timeLeft / 60).toString().padStart(2, "0");
    const sec = Math.floor(timeLeft % 60).toString().padStart(2, "0");
    timerLabel.textContent = `${min}:${sec}`;
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min((now - lastTime) / 1000, .04);
    lastTime = now;
    update(dt);
    draw();
    updateHud();
    if (!onlineMatch && activeMode !== "practice" && (timeLeft <= 0 || blueScore >= 25 || orangeScore >= 25)) {
      finishRound();
      return;
    }
    raf = requestAnimationFrame(loop);
  }

  function update(dt) {
    if (!onlineMatch && activeMode !== "practice") timeLeft -= dt;
    fireCooldown = Math.max(0, fireCooldown - dt);
    if (!onlineMatch) {
      adminPowerCooldown = Math.max(0, adminPowerCooldown - dt);
      adminPowerActive = Math.max(0, adminPowerActive - dt);
    }
    player.hitFlash = Math.max(0, player.hitFlash - dt);
    if (reloadTimer > 0) {
      reloadTimer -= dt;
      if (reloadTimer <= 0) {
        const loaded = Math.min(maxAmmo - ammo, reserveAmmo);
        ammo += loaded;
        reserveAmmo -= loaded;
      }
    }
    player.angle = touchAimActive ? touchAimAngle : Math.atan2(aim.y - player.y, aim.x - player.x);
    if (touchAimActive) player.angle = applyAimAssist(player.angle);
    const dx = Math.max(-1, Math.min(1, Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft")) + touchMove.x));
    const dy = Math.max(-1, Math.min(1, Number(keys.has("s") || keys.has("arrowdown")) - Number(keys.has("w") || keys.has("arrowup")) + touchMove.y));
    if (onlineMatch) {
      lastInputSend += dt;
      if (lastInputSend >= .05) {
        sendSocket("input", { dx, dy, sprint: keys.has("shift"), aim: player.angle });
        lastInputSend = 0;
      }
    } else {
      const mag = Math.hypot(dx, dy) || 1;
      const upgradeSpeed = 1 + Math.min(30, profile.upgrades.speed) * .01;
      const speed = (keys.has("shift") ? 210 : 150) * upgradeSpeed;
      player.x += dx / mag * speed * dt;
      player.y += dy / mag * speed * dt;
      constrain(player);
    }
    if (touchFiring) shoot();
    for (const bot of bots) updateBot(bot, dt);
    for (let i = shots.length - 1; !onlineMatch && i >= 0; i--) {
      const shot = shots[i];
      shot.x += shot.vx * dt; shot.y += shot.vy * dt; shot.life -= dt;
      if (shot.life <= 0 || shot.x < 8 || shot.x > W - 8 || shot.y < 8 || shot.y > H - 8 || hitObstacle(shot.x, shot.y, 4)) {
        splats.push({ x: shot.x, y: shot.y, color: shot.team === "blue" ? colors.blue : colors.orange, size: 5 + Math.random() * 5, life: 4 });
        shots.splice(i, 1); continue;
      }
      if (shot.team === "blue") {
        const target = bots.find(bot => bot.alive && Math.hypot(bot.x - shot.x, bot.y - shot.y) < bot.r + 5);
        if (target) { target.alive = false; target.respawn = 2.2; blueScore++; elims++; profile.careerElims++; addFeed(profile.name, "TARGET", "blue"); shots.splice(i, 1); }
      } else if (Math.hypot(player.x - shot.x, player.y - shot.y) < player.r + 5) {
        health -= Math.max(4, 10 - Math.min(30, profile.upgrades.armor) * .2); player.hitFlash = .25; shots.splice(i, 1);
        if (health <= 0) {
          orangeScore++; health = 100; player.x = 480; player.y = 270;
          addFeed("RANGER_07", "TAGGED", "orange");
        }
      }
    }
    for (const splat of splats) splat.life -= dt;
    splats = splats.filter(s => s.life > 0);
  }

  function applyAimAssist(angle) {
    if (!aimAssistEnabled) return angle;
    const targets = onlineMatch ? [remotePlayer] : bots;
    let bestDelta = 0, bestMagnitude = Infinity;
    for (const target of targets) {
      if (!target || target.alive === false) continue;
      const distance = Math.hypot(target.x - player.x, target.y - player.y);
      if (distance > 380 || !hasLineOfSight(player, target)) continue;
      const targetAngle = Math.atan2(target.y - player.y, target.x - player.x);
      const delta = Math.atan2(Math.sin(targetAngle - angle), Math.cos(targetAngle - angle));
      if (Math.abs(delta) < .24 && Math.abs(delta) < bestMagnitude) {
        bestDelta = delta;
        bestMagnitude = Math.abs(delta);
      }
    }
    return angle + bestDelta * .22;
  }

  function updateBot(bot, dt) {
    if (!bot.alive) {
      bot.respawn -= dt;
      if (bot.respawn <= 0) { bot.x = 650 + Math.random() * 230; bot.y = 190 + Math.random() * 180; bot.alive = true; }
      return;
    }

    if (bot.target) return;
    bot.cooldown -= dt;
    const distance = Math.hypot(player.x - bot.x, player.y - bot.y);
    bot.angle = Math.atan2(player.y - bot.y, player.x - bot.x) + Math.sin(performance.now() / 550 + bot.x) * .14;
    if (distance > 180) {
      bot.x += Math.cos(bot.angle) * bot.speed * dt;
      bot.y += Math.sin(bot.angle) * bot.speed * dt;
      constrain(bot);
    }
    if (bot.cooldown <= 0 && distance < 500 && hasLineOfSight(bot, player)) {
      bot.cooldown = 1.6 + Math.random() * .8;
      const spread = (Math.random() - .5) * .25;
      fireShot(bot.x, bot.y, bot.angle + spread, "orange", 250);
    }
  }

  function activateAdminPower() {
    if (!running || !adminEventActive || adminPowerCooldown > 0) return;
    if (!onlineMatch || !sendSocket("adminPower")) return;
    adminPowerCooldown = 14;
    adminPowerActive = 2.5;
    updateHud();
  }

  function hasLineOfSight(a, b) {
    const steps = 20;
    for (let i = 1; i < steps; i++) {
      const x = a.x + (b.x - a.x) * i / steps, y = a.y + (b.y - a.y) * i / steps;
      if (hitObstacle(x, y, 3)) return false;
    }
    return true;
  }
  function constrain(unit) {
    unit.x = Math.max(unit.r + 12, Math.min(W - unit.r - 12, unit.x));
    unit.y = Math.max(unit.r + 12, Math.min(H - unit.r - 12, unit.y));
    if (obstacles.some(o => unit.x + unit.r > o.x && unit.x - unit.r < o.x + o.w && unit.y + unit.r > o.y && unit.y - unit.r < o.y + o.h)) {
      unit.x -= Math.cos(unit.angle) * 2;
      unit.y -= Math.sin(unit.angle) * 2;
    }
  }
  function hitObstacle(x, y, radius) {
    return obstacles.some(o => x + radius > o.x && x - radius < o.x + o.w && y + radius > o.y && y - radius < o.y + o.h);
  }
  function fireShot(x, y, angle, team, speed = 430) {
    shots.push({ x: x + Math.cos(angle) * 18, y: y + Math.sin(angle) * 18, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, team, life: 2.5 });
  }
  function shoot() {
    if (!running || fireCooldown > 0 || reloadTimer > 0) return;
    if (onlineMatch) {
      sendSocket("shoot");
      fireCooldown = selectedWeapon.interval;
      return;
    }
    if (ammo <= 0) {
      if (reserveAmmo > 0) reload();
      else toastMessage("Out of paint! No reloads left.");
      return;
    }
    ammo--;
    fireCooldown = selectedWeapon.interval;
    const pellets = selectedWeapon.id === "scatter" ? 5 : 1;
    for (let index = 0; index < pellets; index++) {
      const spread = pellets > 1 ? (index - (pellets - 1) / 2) * .09 : 0;
      fireShot(player.x, player.y, player.angle + spread, "blue", selectedWeapon.speed);
    }
    updateHud();
  }
  function reload() {
    if (!running || ammo === maxAmmo || reserveAmmo <= 0 || reloadTimer > 0) return;
    if (onlineMatch) {
      sendSocket("reload");
      return;
    }
    reloadTimer = Math.max(.4, 1 - Math.min(30, profile.upgrades.reload) * .02);
    toastMessage("Reloading blaster...");
  }
  function addFeed(name, target, team) {
    const feed = document.querySelector("#killFeed");
    const row = document.createElement("div");
    row.className = "feed-item";
    row.innerHTML = team === "blue" ? `${name}<b>●</b><span class="feed-enemy">${target}</span>` : `<span class="feed-enemy">${name}</span><b>●</b>${target}`;
    feed.prepend(row);
    while (feed.children.length > 3) feed.lastElementChild.remove();
    setTimeout(() => row.remove(), 3100);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const currentMap = mapCatalog.find(map => map.id === selectedMap) || mapCatalog[0];
    ctx.fillStyle = "#40534a";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = `${currentMap.color}18`;
    for (let y = 0; y < H; y += 46) for (let x = 0; x < W; x += 46) {
      if ((x / 46 + y / 46) % 2 === 0) ctx.fillRect(x, y, 46, 46);
    }
    ctx.strokeStyle = "#d7e3c312"; ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 46) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 46) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    drawSpawnZones();
    for (const splat of splats) {
      ctx.globalAlpha = Math.min(1, splat.life);
      ctx.fillStyle = splat.color;
      ctx.beginPath(); ctx.arc(splat.x, splat.y, splat.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    obstacles.forEach(drawObstacle);
    for (const bot of bots) if (bot.alive) drawPlayer(bot, false);
    if (player) drawPlayer(player, true);
    if (remotePlayer) drawPlayer(remotePlayer, false);
    for (const shot of [...shots, ...remoteShots]) {
      ctx.fillStyle = shot.team === (onlineMatch && duelSlot === 1 ? "orange" : "blue") ? colors.blue : colors.orange;
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 9;
      ctx.beginPath(); ctx.arc(shot.x, shot.y, 4, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    }
  }
  function drawSpawnZones() {
    ctx.fillStyle = "#52d8f111"; ctx.fillRect(0, 0, 112, H);
    ctx.fillStyle = "#ff765211"; ctx.fillRect(W - 112, 0, 112, H);
    ctx.fillStyle = "#c3d0c433"; ctx.font = "800 8px DM Sans"; ctx.textAlign = "center";
    ctx.fillText("BLUE BASE", 56, 25); ctx.fillText("ORANGE BASE", W - 56, 25);
  }
  function drawObstacle(o) {
    ctx.fillStyle = "#111b18"; ctx.fillRect(o.x + 5, o.y + 7, o.w, o.h);
    ctx.fillStyle = o.color; ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = "#ffffff2b"; ctx.fillRect(o.x, o.y, o.w, 5);
    ctx.fillStyle = "#111b1833";
    for (let x = o.x + 8; x < o.x + o.w - 4; x += 18) ctx.fillRect(x, o.y + 10, 3, o.h - 18);
    ctx.strokeStyle = "#e9efcf35"; ctx.strokeRect(o.x + .5, o.y + .5, o.w - 1, o.h - 1);
  }
  function drawPlayer(unit, isPlayer) {
    const color = unit.color;
    ctx.save();
    ctx.translate(unit.x, unit.y);
    ctx.rotate(unit.angle);
    ctx.fillStyle = "#17201c"; ctx.beginPath(); ctx.ellipse(0, 3, 13, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e8ece1"; ctx.beginPath(); ctx.ellipse(3, -3, 4, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1b2520"; ctx.fillRect(7, -3, 18, 6); ctx.fillRect(10, 3, 4, 7);
    ctx.restore();
    if (!isPlayer) {
      ctx.fillStyle = "#101614bb"; ctx.fillRect(unit.x - 16, unit.y - 22, 32, 3);
      ctx.fillStyle = unit.color || colors.orange; ctx.fillRect(unit.x - 16, unit.y - 22, 32, 3);
    }
    if (isPlayer && unit.hitFlash > 0) {
      ctx.fillStyle = "#fff"; ctx.globalAlpha = .45; ctx.beginPath(); ctx.arc(unit.x, unit.y, 17, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    }
    if (isPlayer || unit.name) {
      ctx.fillStyle = "#f4f6e9"; ctx.font = "800 8px DM Sans"; ctx.textAlign = "center"; ctx.fillText(isPlayer ? "YOU" : unit.name, unit.x, unit.y - 19);
    }
  }
  function finishRound() {
    running = false;
    const won = blueScore >= orangeScore;
    const creditReward = 50 + elims * 10 + (won ? 75 : 0);
    const xpReward = 30 + elims * 15 + (won ? 60 : 0);
    if (!serverProfile) {
      profile.matches++;
      if (won) profile.wins++;
      profile.coins += creditReward;
      profile.xp += xpReward;
      while (profile.xp >= 100) {
        profile.xp -= 100;
        profile.level++;
      }
      saveProfile();
      syncProfile();
    }
    document.querySelector("#resultTitle").textContent = won ? "VICTORY" : "DEFEAT";
    document.querySelector("#resultTitle").style.color = won ? colors.lime : colors.orange;
    document.querySelector("#resultCopy").textContent = serverProfile
      ? `Final score ${blueScore} : ${orangeScore} · Online rewards are earned in 1v1 duels.`
      : `Final score ${blueScore} : ${orangeScore} · +${creditReward} credits · +${xpReward} XP`;
    showMatchResult(won ? "victory" : "defeat");
  }

  function showMatchResult(outcome) {
    const result = document.querySelector("#matchResult");
    const isVictory = outcome === "victory";
    const confetti = document.querySelector("#victoryConfetti");
    result.classList.remove("result-victory", "result-defeat", "result-draw");
    result.classList.add(`result-${outcome}`);
    confetti.replaceChildren();
    if (isVictory) {
      for (let i = 0; i < 26; i++) {
        const piece = document.createElement("i");
        const angle = (i / 26) * Math.PI * 2;
        piece.style.setProperty("--x", `${Math.cos(angle) * (105 + (i % 4) * 26)}px`);
        piece.style.setProperty("--y", `${Math.sin(angle) * (85 + (i % 3) * 18)}px`);
        piece.style.setProperty("--delay", `${(i % 7) * 35}ms`);
        piece.style.setProperty("--spin", `${180 + (i % 5) * 90}deg`);
        confetti.append(piece);
      }
    }
    result.classList.remove("hidden");
  }

  function applyDuelState(state) {
    if (!state?.players || state.players.length < 2) return;
    adminEventActive = state.adminEvent === true;
    document.querySelector("#match").classList.toggle("admin-event-active", adminEventActive);
    const mine = state.players[duelSlot];
    const other = state.players[1 - duelSlot];
    if (!mine || !other) return;
    const myColor = duelSlot === 0 ? colors.blue : colors.orange;
    const theirColor = duelSlot === 0 ? colors.orange : colors.blue;
    player = { ...mine, r: 13, color: myColor, hitFlash: 0 };
    remotePlayer = { ...other, r: 13, color: theirColor };
    adminPowerCooldown = mine.adminPowerCooldown || 0;
    adminPowerActive = mine.adminPowerActive || 0;
    blueScore = state.players[0].score;
    orangeScore = state.players[1].score;
    health = mine.health;
    ammo = mine.ammo;
    reserveAmmo = mine.reserve;
    timeLeft = state.timeLeft;
    remoteShots = (state.shots || []).map(shot => ({
      ...shot,
      team: shot.team === duelSlot ? (duelSlot === 0 ? "blue" : "orange") : (duelSlot === 0 ? "orange" : "blue")
    }));
  }

  function pointerPosition(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * W / rect.width, y: (event.clientY - rect.top) * H / rect.height };
  }
  function bindTouchStick(element, onChange, onRelease) {
    let pointerId = null;
    const updateStick = event => {
      const rect = element.getBoundingClientRect();
      const radius = Math.max(1, rect.width * .36);
      let x = (event.clientX - (rect.left + rect.width / 2)) / radius;
      let y = (event.clientY - (rect.top + rect.height / 2)) / radius;
      const length = Math.hypot(x, y);
      if (length > 1) { x /= length; y /= length; }
      if (Math.hypot(x, y) < .12) x = y = 0;
      element.style.setProperty("--stick-x", `${x * 34}px`);
      element.style.setProperty("--stick-y", `${y * 34}px`);
      onChange(x, y);
    };
    element.addEventListener("pointerdown", event => {
      if (event.pointerType !== "touch" || !running) return;
      event.preventDefault();
      pointerId = event.pointerId;
      element.setPointerCapture(pointerId);
      updateStick(event);
    });
    element.addEventListener("pointermove", event => {
      if (event.pointerId !== pointerId) return;
      event.preventDefault();
      updateStick(event);
    });
    const release = event => {
      if (event.pointerId !== pointerId) return;
      pointerId = null;
      element.style.setProperty("--stick-x", "0px");
      element.style.setProperty("--stick-y", "0px");
      onRelease();
    };
    element.addEventListener("pointerup", release);
    element.addEventListener("pointercancel", release);
    element.addEventListener("lostpointercapture", release);
  }
  bindTouchStick(movementStick, (x, y) => { touchMove = { x, y }; }, () => { touchMove = { x: 0, y: 0 }; });
  bindTouchStick(aimStick, (x, y) => {
    if (x || y) touchAimAngle = Math.atan2(y, x);
    touchAimActive = true;
  }, () => { touchAimActive = false; });
  document.querySelector("#aimAssistToggle").addEventListener("click", event => {
    aimAssistEnabled = !aimAssistEnabled;
    event.currentTarget.setAttribute("aria-pressed", String(aimAssistEnabled));
    event.currentTarget.textContent = `AIM ASSIST ${aimAssistEnabled ? "ON" : "OFF"}`;
  });
  const touchFire = document.querySelector("#touchFire");
  touchFire.addEventListener("pointerdown", event => {
    if (event.pointerType !== "touch" || !running) return;
    event.preventDefault();
    touchFiring = true;
    touchFire.setPointerCapture(event.pointerId);
    shoot();
  });
  const stopTouchFire = () => { touchFiring = false; };
  touchFire.addEventListener("pointerup", stopTouchFire);
  touchFire.addEventListener("pointercancel", stopTouchFire);
  touchFire.addEventListener("lostpointercapture", stopTouchFire);
  document.querySelector("#touchReload").addEventListener("click", reload);
  document.querySelector("#adminPowerButton").addEventListener("click", activateAdminPower);

  function clearTouchControls() {
    touchMove = { x: 0, y: 0 };
    touchAimActive = false;
    touchFiring = false;
    for (const stick of [movementStick, aimStick]) {
      stick.style.setProperty("--stick-x", "0px");
      stick.style.setProperty("--stick-y", "0px");
    }
  }
  canvas.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return;
    aim = pointerPosition(event);
    const rect = canvas.getBoundingClientRect();
    crosshair.style.display = running ? "block" : "none";
    crosshair.style.left = `${event.clientX - rect.left}px`;
    crosshair.style.top = `${event.clientY - rect.top}px`;
  });
  canvas.addEventListener("pointerdown", event => { if (event.pointerType !== "touch" && event.button === 0) shoot(); });
  window.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();
    if (event.ctrlKey && event.altKey && key === "o") {
      event.preventDefault();
      document.querySelector("#adminModal").classList.remove("hidden");
      return;
    }
    if (["w", "a", "s", "d", "shift", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) { keys.add(key); event.preventDefault(); }
    if (key === "r") reload();
    if (key === "q") activateAdminPower();
    if (key === "escape" && !match.classList.contains("hidden")) endMatch();
    if (key === "enter" && !lobby.classList.contains("hidden") && !["INPUT", "TEXTAREA", "BUTTON"].includes(event.target.tagName)) playSelectedMode();
  });
  window.addEventListener("keyup", event => keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => { keys.clear(); clearTouchControls(); });

  function lobbyPreview() {
    if (!match.classList.contains("hidden")) return;
    if (!player) {
      player = { x: 480, y: 270, r: 13, angle: -0.5, color: colors.blue };
      bots = [{ x: 686, y: 270, r: 13, angle: Math.PI, color: colors.orange, alive: true }];
      shots = []; splats = [];
    }
    draw();
    requestAnimationFrame(lobbyPreview);
  }
  lobbyPreview();
  connectSocket();
})();
