"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const mapCatalog = require("./maps.js");

const ROOT = __dirname;
const STATIC_FILES = new Set(["index.html", "style.css", "game.js", "maps.js"]);
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || "0.0.0.0";
const OWNER_NAME = (process.env.OWNER_NAME || "davidorire348-star").trim().slice(0, 18);
const ROBLOX_CLIENT_ID = process.env.ROBLOX_CLIENT_ID || "";
const ROBLOX_CLIENT_SECRET = process.env.ROBLOX_CLIENT_SECRET || "";
const ROBLOX_REDIRECT_URI = process.env.ROBLOX_REDIRECT_URI || "";
const CONFIGURED_OWNER_KEY = process.env.OWNER_ADMIN_KEY || "";
const OWNER_ADMIN_KEY = Buffer.byteLength(CONFIGURED_OWNER_KEY) >= 32 && !CONFIGURED_OWNER_KEY.startsWith("REPLACE_WITH_")
  ? CONFIGURED_OWNER_KEY
  : "";
const STATE_FILE = process.env.GAME_STATE_FILE || path.join(ROOT, "data", "game-state.json");
const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const MAX_MESSAGE_BYTES = 4096;
const VALID_USERNAME = /^[a-zA-Z0-9_-]{2,18}$/;
const weapons = {
  pulse: { price: 0, magazine: 12, interval: .23, speed: 430, pellets: 1 },
  repeater: { price: 350, magazine: 18, interval: .16, speed: 400, pellets: 1 },
  longshot: { price: 500, magazine: 8, interval: .34, speed: 560, pellets: 1 },
  scatter: { price: 420, magazine: 6, interval: .48, speed: 390, pellets: 5 },
  stinger: { price: 620, magazine: 14, interval: .20, speed: 500, pellets: 1 },
  heavy: { price: 760, magazine: 24, interval: .27, speed: 365, pellets: 1 },
  comet: { price: 900, magazine: 10, interval: .29, speed: 620, pellets: 1 },
  sidekick: { price: 280, magazine: 15, interval: .13, speed: 350, pellets: 1 },
  cyclone: { price: 1100, magazine: 20, interval: .19, speed: 510, pellets: 1 }
};
const catalogs = {
  items: { ...Object.fromEntries(Object.entries(weapons).map(([id, weapon]) => [id, weapon.price])), "mask-basic": 0, "mask-prism": 220, "vest-basic": 0, "vest-neon": 280, "boots-basic": 0, "boots-rush": 300 },
  upgrades: ["speed", "armor", "reload"],
  codes: { FASTSTART: 200, NEONYARD: 150, SPEEDPAINT: 250 }
};
const MAP_IDS = mapCatalog.map(map => map.id);
const upgradePrice = level => 200 + level * 80;

fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
let database = { players: {}, ownerCoins: 0, transactions: [], authSessions: {} };
try {
  if (fs.existsSync(STATE_FILE)) database = { ...database, ...JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) };
} catch (error) {
  console.error(`Could not read game state at ${STATE_FILE}:`, error.message);
  process.exit(1);
}
function persist() {
  const temp = `${STATE_FILE}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(database, null, 2), { mode: 0o600 });
  fs.renameSync(temp, STATE_FILE);
}

function defaultProfile(id, name) {
  return {
    id, name, coins: id === "owner" ? 0 : 850, level: 12, xp: 42, matches: 0, wins: 0, careerElims: 0,
    owned: ["pulse", "mask-basic", "vest-basic", "boots-basic"],
    equipped: { weapon: "pulse", mask: "mask-basic", vest: "vest-basic", boots: "boots-basic" },
    upgrades: { speed: 0, armor: 0, reload: 0 }, redeemed: [], muted: false
  };
}

function getProfile(id, name) {
  if (!database.players[id]) {
    database.players[id] = defaultProfile(id, name);
    persist();
  } else if (name && id !== "owner") {
    database.players[id].name = name;
  }
  return database.players[id];
}

function publicProfile(profile) {
  return {
    coins: profile.coins, level: profile.level, xp: profile.xp, matches: profile.matches, wins: profile.wins,
    careerElims: profile.careerElims, owned: profile.owned, equipped: profile.equipped,
    upgrades: profile.upgrades, redeemed: profile.redeemed, name: profile.name
  };
}

function encodeFrame(payload, opcode = 1) {
  const body = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
  let header;
  if (body.length < 126) {
    header = Buffer.from([0x80 | opcode, body.length]);
  } else if (body.length <= 65535) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(body.length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(body.length), 2);
  }
  return Buffer.concat([header, body]);
}

function send(client, type, data = {}) {
  if (client.closed) return;
  const text = JSON.stringify({ type, ...data });
  try { client.socket.write(encodeFrame(text)); } catch { disconnect(client); }
}

function broadcast(type, data, predicate = () => true) {
  for (const client of clients) if (client.ready && predicate(client)) send(client, type, data);
}

function sendRoom(room, type, data) {
  for (const client of room.clients) send(client, type, data);
}

function decodeFrames(client) {
  while (client.buffer.length >= 2) {
    const first = client.buffer[0];
    const second = client.buffer[1];
    const opcode = first & 0x0f;
    const masked = Boolean(second & 0x80);
    let length = second & 0x7f;
    let offset = 2;
    if (length === 126) {
      if (client.buffer.length < 4) return;
      length = client.buffer.readUInt16BE(2);
      offset = 4;
    } else if (length === 127) {
      if (client.buffer.length < 10) return;
      const wideLength = client.buffer.readBigUInt64BE(2);
      if (wideLength > BigInt(MAX_MESSAGE_BYTES)) return closeSocket(client, 1009, "Message too large");
      length = Number(wideLength);
      offset = 10;
    }
    if (!masked || length > MAX_MESSAGE_BYTES) return closeSocket(client, 1009, "Invalid frame");
    if (client.buffer.length < offset + 4 + length) return;
    const mask = client.buffer.subarray(offset, offset + 4);
    offset += 4;
    const payload = Buffer.from(client.buffer.subarray(offset, offset + length));
    client.buffer = client.buffer.subarray(offset + length);
    for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
    if (opcode === 8) return closeSocket(client, 1000, "");
    if (opcode === 9) { client.socket.write(encodeFrame(payload, 10)); continue; }
    if (opcode !== 1) continue;
    try {
      handleMessage(client, JSON.parse(payload.toString("utf8")));
    } catch (error) {
      if (error instanceof SyntaxError) send(client, "error", { message: "Invalid message." });
      else console.error("Message handler error:", error);
    }
  }
}

function closeSocket(client, code = 1000, reason = "") {
  if (client.closed) return;
  const message = Buffer.from(reason);
  const payload = Buffer.alloc(2 + message.length);
  payload.writeUInt16BE(code);
  message.copy(payload, 2);
  try { client.socket.write(encodeFrame(payload, 8)); } catch {}
  client.socket.end();
  disconnect(client);
}

const clients = new Set();
const queue = [];
const rooms = new Set();
const adminAttempts = new Map();
const authAttempts = new Map();
const pendingRobloxLogins = new Map();

function isAdminAbuseDay(now = new Date()) {
  return now.getUTCDate() === 5;
}

function ensureGuest(client, message) {
  if (client.ready) return true;
  if (message.type !== "hello") {
    send(client, "error", { message: "Reconnect with a valid player profile." });
    return false;
  }
  if (client.authenticatedId) {
    client.id = client.authenticatedId;
    client.profile = getProfile(client.id);
    client.name = client.profile.name;
    client.authenticated = true;
  } else {
    if (typeof message.id !== "string" || !/^[a-zA-Z0-9-]{16,64}$/.test(message.id)) {
      send(client, "error", { message: "Reconnect with a valid player profile." });
      return false;
    }
    const name = typeof message.name === "string" && VALID_USERNAME.test(message.name.trim()) ? message.name.trim() : "Guest";
    client.id = message.id;
    client.name = name;
    client.profile = getProfile(client.id, name);
    client.authenticated = false;
  }
  if (client.id === "owner") client.id = crypto.randomUUID();
  client.ready = true;
  client.chatLast = [];
  client.wrongKeys = 0;
  client.owner = false;
  client.room = null;
  client.input = { dx: 0, dy: 0, aim: 0 };
  send(client, "welcome", {
    id: client.id,
    profile: publicProfile(client.profile),
    authenticated: client.authenticated,
    ownerName: OWNER_NAME,
    playerCount: [...clients].filter(other => other.ready && other !== client).length + 1,
    paymentTransfers: database.transactions.length
  });
  broadcast("presence", { playerCount: [...clients].filter(other => other.ready).length });
  return true;
}

function handleChat(client, text) {
  const now = Date.now();
  client.chatLast = client.chatLast.filter(time => now - time < 5000);
  if (client.profile.muted) return send(client, "error", { message: "Chat is disabled for this account." });
  if (client.chatLast.length >= 5) return send(client, "error", { message: "Slow down before sending another message." });
  const message = String(text || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 180);
  if (!message) return;
  client.chatLast.push(now);
  const packet = { name: client.name, text: message, at: now, room: client.room?.id || "lobby" };
  if (client.room) sendRoom(client.room, "chat", packet);
  else broadcast("chat", packet, peer => !peer.room);
}

function enterQueue(client, mapId) {
  if (client.room) return send(client, "error", { message: "Leave your current match before queueing." });
  if (queue.includes(client)) return;
  const queueMode = client.queueMode === "admin-abuse" ? "admin-abuse" : "duel";
  if (queueMode === "admin-abuse" && !isAdminAbuseDay()) {
    client.queueMode = "duel";
    return send(client, "error", { message: "Admin Abuse is only open on the 5th day of each month (UTC)." });
  }
  client.queueMap = MAP_IDS.includes(mapId) ? mapId : null;
  client.queueMode = queueMode;
  queue.push(client);
  send(client, "queue", { status: "waiting", playersAhead: queue.length - 1 });
  const firstIndex = queue.indexOf(client);
  const secondIndex = queue.findIndex((peer, index) => index !== firstIndex && peer.queueMode === queueMode);
  if (secondIndex >= 0) {
    const [second] = queue.splice(secondIndex, 1);
    const [first] = queue.splice(queue.indexOf(client), 1);
    if (!first || !second || first.closed || second.closed) return;
    if (queueMode === "admin-abuse" && !isAdminAbuseDay()) {
      for (const peer of [first, second]) send(peer, "error", { message: "Admin Abuse ended at midnight UTC. Join the regular Online Duel queue instead." });
      return;
    }
    createDuel(first, second, first.queueMap || MAP_IDS[crypto.randomInt(MAP_IDS.length)], queueMode === "admin-abuse");
  } else {
    broadcast("queue", { status: "waiting", playersAhead: 0 }, peer => peer !== client && queue.includes(peer));
  }
}

function createDuel(first, second, mapId, adminEvent = false) {
  const players = [first, second].map((client, index) => {
    const weapon = weapons[client.profile.equipped.weapon] || weapons.pulse;
    return {
      id: client.id, name: client.name, x: index === 0 ? 170 : 790, y: 270, angle: index === 0 ? 0 : Math.PI,
      health: 100, score: 0, fireCooldown: 0, reload: 0, ammo: weapon.magazine, reserve: weapon.magazine * 4,
      weaponId: client.profile.equipped.weapon, magazine: weapon.magazine, interval: weapon.interval, shotSpeed: weapon.speed,
      upgrades: { ...client.profile.upgrades }, adminPowerActive: 0, adminPowerCooldown: 0
    };
  });
  const room = {
    id: crypto.randomUUID(),
    clients: new Set([first, second]),
    players,
    shots: [],
    mapId,
    adminEvent,
    timeLeft: 180,
    finished: false,
    last: Date.now(),
    interval: null
  };
  rooms.add(room);
  first.room = room;
  second.room = room;
  first.roomIndex = 0;
  second.roomIndex = 1;
  for (let i = 0; i < 2; i++) send([first, second][i], "duel", {
    roomId: room.id,
    slot: i,
    mode: adminEvent ? "ADMIN ABUSE" : "DUEL",
    adminEvent,
    mapId,
    opponent: { name: [second, first][i].name },
    state: roomSnapshot(room)
  });
  room.interval = setInterval(() => tickDuel(room), 50);
}

function roomSnapshot(room) {
  return {
    adminEvent: room.adminEvent,
    players: room.players.map(({ id, name, x, y, angle, health, score, ammo, reserve, adminPowerActive, adminPowerCooldown }) => ({ id, name, x, y, angle, health, score, ammo, reserve, adminPowerActive, adminPowerCooldown })),
    shots: room.shots.map(({ x, y, team }) => ({ x, y, team })),
    timeLeft: Math.max(0, Math.ceil(room.timeLeft))
  };
}

function hitsCover(x, y, radius, mapId) {
  const map = mapCatalog.find(entry => entry.id === mapId) || mapCatalog[0];
  return map.obstacles.some(obstacle => {
    const nearestX = Math.max(obstacle.x, Math.min(x, obstacle.x + obstacle.w));
    const nearestY = Math.max(obstacle.y, Math.min(y, obstacle.y + obstacle.h));
    return Math.hypot(x - nearestX, y - nearestY) < radius;
  });
}

function tickDuel(room) {
  if (room.finished) return;
  const now = Date.now();
  const dt = Math.min((now - room.last) / 1000, .1);
  room.last = now;
  room.timeLeft -= dt;
  for (let i = 0; i < room.players.length; i++) {
    const player = room.players[i];
    const client = [...room.clients].find(peer => peer.roomIndex === i);
    if (!client || client.closed) continue;
    player.fireCooldown = Math.max(0, player.fireCooldown - dt);
    player.reload = Math.max(0, player.reload - dt);
    player.adminPowerActive = Math.max(0, player.adminPowerActive - dt);
    player.adminPowerCooldown = Math.max(0, player.adminPowerCooldown - dt);
    if (player.reload === 0 && player.ammo < player.magazine && player._reload) {
      const loaded = Math.min(player.magazine - player.ammo, player.reserve);
      player.ammo += loaded;
      player.reserve -= loaded;
      player._reload = false;
    }
    const input = client.input;
    const magnitude = Math.hypot(input.dx, input.dy) || 1;
    const eventBoost = player.adminPowerActive > 0 ? 1.7 : 1;
    const speed = (input.sprint ? 210 : 150) * (1 + player.upgrades.speed * .01) * eventBoost;
    const nextX = Math.max(18, Math.min(942, player.x + input.dx / magnitude * speed * dt));
    const nextY = Math.max(18, Math.min(522, player.y + input.dy / magnitude * speed * dt));
    if (!hitsCover(nextX, player.y, 13, room.mapId)) player.x = nextX;
    if (!hitsCover(player.x, nextY, 13, room.mapId)) player.y = nextY;
    player.angle = input.aim;
  }
  for (let i = room.shots.length - 1; i >= 0; i--) {
    const shot = room.shots[i];
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    shot.life -= dt;
    const target = room.players[1 - shot.team];
    if (hitsCover(shot.x, shot.y, 4, room.mapId)) {
      room.shots.splice(i, 1);
    } else if (Math.hypot(target.x - shot.x, target.y - shot.y) < 17) {
      target.health -= Math.max(4, 10 - target.upgrades.armor * .2);
      room.shots.splice(i, 1);
      if (target.health <= 0) {
        room.players[shot.team].score++;
        target.health = 100;
        target.x = target.id === room.players[0].id ? 170 : 790;
        target.y = 270;
      }
    } else if (shot.life <= 0 || shot.x < 0 || shot.x > 960 || shot.y < 0 || shot.y > 540) {
      room.shots.splice(i, 1);
    }
  }
  if (room.players.some(player => player.score >= 10) || room.timeLeft <= 0) return finishDuel(room);
  sendRoom(room, "state", roomSnapshot(room));
}

function finishDuel(room, forfeitSlot = -1) {
  if (room.finished) return;
  room.finished = true;
  clearInterval(room.interval);
  const winnerIndex = forfeitSlot >= 0 ? 1 - forfeitSlot : room.players[0].score === room.players[1].score ? -1 : (room.players[0].score > room.players[1].score ? 0 : 1);
  for (let index = 0; index < 2; index++) {
    const client = [...room.clients].find(peer => peer.roomIndex === index);
    if (client && !client.closed) {
      client.profile.matches++;
      if (winnerIndex === index) client.profile.wins++;
      const forfeited = index === forfeitSlot;
      const credits = forfeited ? 0 : 50 + (winnerIndex === index ? 75 : 0);
      client.profile.coins += credits;
      client.profile.xp += forfeited ? 0 : winnerIndex === index ? 90 : 30;
      while (client.profile.xp >= 100) { client.profile.xp -= 100; client.profile.level++; }
      persist();
      send(client, "duelEnd", {
        winner: winnerIndex,
        score: room.players.map(player => player.score),
        credits,
        profile: publicProfile(client.profile)
      });
      client.room = null;
      client.input = { dx: 0, dy: 0, aim: 0 };
    }
  }
  rooms.delete(room);
}

function purchase(client, id, kind) {
  if (client.room) return send(client, "error", { message: "Shop purchases are available from the lobby." });
  if (kind === "upgrade") {
    if (!catalogs.upgrades.includes(id)) return send(client, "error", { message: "That upgrade is unavailable." });
    const level = client.profile.upgrades[id];
    if (level >= 30) return send(client, "error", { message: "That upgrade is already at level 30." });
    const price = upgradePrice(level);
    if (client.profile.coins < price) return send(client, "error", { message: "Not enough credits." });
    client.profile.coins -= price;
    client.profile.upgrades[id]++;
    return transferCoins(client, price, id);
  }
  const price = catalogs.items[id];
  if (price === undefined) return send(client, "error", { message: "That item is unavailable." });
  if (client.profile.owned.includes(id)) {
    const slot = itemSlot(id);
    client.profile.equipped[slot] = id;
    persist();
    return send(client, "profile", { profile: publicProfile(client.profile), ownerCoins: client.owner ? database.ownerCoins : undefined });
  }
  if (client.profile.coins < price) return send(client, "error", { message: "Not enough credits." });
  client.profile.coins -= price;
  client.profile.owned.push(id);
  const slot = itemSlot(id);
  client.profile.equipped[slot] = id;
  transferCoins(client, price, id);
}

function transferCoins(client, amount, item) {
  database.ownerCoins += amount;
  const transaction = { at: new Date().toISOString(), player: client.name, item, amount };
  database.transactions.push(transaction);
  database.transactions = database.transactions.slice(-500);
  persist();
  send(client, "profile", { profile: publicProfile(client.profile), transferred: amount });
  broadcast("adminLedger", { ownerCoins: database.ownerCoins, transaction }, peer => peer.owner);
  send(client, "toast", { message: `Purchased! ${amount} credits transferred to the owner.` });
}

function itemSlot(id) {
  if (Object.hasOwn(weapons, id)) return "weapon";
  if (id.startsWith("mask-")) return "mask";
  if (id.startsWith("vest-")) return "vest";
  return "boots";
}

function redeem(client, code) {
  const normalized = String(code || "").trim().toUpperCase();
  const amount = catalogs.codes[normalized];
  if (!amount) return send(client, "error", { message: "That code isn't active." });
  if (client.profile.redeemed.includes(normalized)) return send(client, "error", { message: "You've already redeemed that code." });
  client.profile.redeemed.push(normalized);
  client.profile.coins += amount;
  persist();
  send(client, "profile", { profile: publicProfile(client.profile) });
  send(client, "toast", { message: `Code accepted: +${amount} credits.` });
}

function adminCommand(client, raw) {
  if (!client.owner) return send(client, "error", { message: "Owner authorization required." });
  const args = String(raw || "").trim().split(/\s+/);
  const command = (args.shift() || "").toLowerCase();
  if (command === "/help") {
    return send(client, "admin", { text: "/help · /grant <player name> <credits> · /announce <message> · /mute <player name> · /unmute <player name> · /balance" });
  }
  if (command === "/balance") {
    return send(client, "admin", { text: `Owner wallet: ${database.ownerCoins.toLocaleString()} credits · ${database.transactions.length} recorded purchases.` });
  }
  if (command === "/announce") {
    const text = args.join(" ").slice(0, 160);
    if (!text) return send(client, "error", { message: "Usage: /announce <message>" });
    broadcast("announcement", { text, by: OWNER_NAME });
    return send(client, "admin", { text: "Announcement sent." });
  }
  const name = args.shift();
  const target = [...clients].find(peer => peer.ready && peer.name.toLowerCase() === String(name || "").toLowerCase());
  if (!target) return send(client, "error", { message: "That player is not online. Use their exact online name." });
  if (command === "/grant") {
    const amount = Number(args.shift());
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 100000) return send(client, "error", { message: "Usage: /grant <player name> <1-100000 credits>" });
    target.profile.coins += amount;
    persist();
    send(target, "profile", { profile: publicProfile(target.profile) });
    return send(client, "admin", { text: `Granted ${amount} credits to ${target.name}.` });
  }
  if (command === "/mute" || command === "/unmute") {
    target.profile.muted = command === "/mute";
    persist();
    send(target, "toast", { message: target.profile.muted ? "Chat muted by the owner." : "Chat unmuted." });
    return send(client, "admin", { text: `${target.name} ${target.profile.muted ? "muted" : "unmuted"}.` });
  }
  send(client, "error", { message: "Unknown command. Type /help." });
}

function handleMessage(client, message) {
  if (!message || typeof message !== "object" || Array.isArray(message)) return;
  const now = Date.now();
  client.messageTimes = (client.messageTimes || []).filter(time => now - time < 1000);
  if (client.messageTimes.length >= 80) return closeSocket(client, 1008, "Message rate exceeded");
  client.messageTimes.push(now);
  if (!ensureGuest(client, message)) return;
  if (message.type === "chat") return handleChat(client, message.text);
  if (message.type === "queue") {
    client.queueMode = message.mode === "admin-abuse" ? "admin-abuse" : "duel";
    return enterQueue(client, message.mapId);
  }
  if (message.type === "leaveQueue") {
    const index = queue.indexOf(client);
    if (index >= 0) queue.splice(index, 1);
    return send(client, "queue", { status: "cancelled" });
  }
  if (message.type === "leaveMatch" && client.room) return finishDuel(client.room, client.roomIndex);
  if (message.type === "input" && client.room) {
    if (now - (client.lastInputAt || 0) < 35) return;
    client.lastInputAt = now;
    client.input = {
      dx: Math.max(-1, Math.min(1, Number(message.dx) || 0)),
      dy: Math.max(-1, Math.min(1, Number(message.dy) || 0)),
      aim: Number.isFinite(Number(message.aim)) ? Number(message.aim) : 0,
      sprint: Boolean(message.sprint)
    };
    return;
  }
  if (message.type === "shoot" && client.room) {
    const player = client.room.players[client.roomIndex];
    if (player.fireCooldown > 0 || player.ammo <= 0 || player.reload > 0) return;
    player.fireCooldown = player.interval;
    player.ammo--;
    const weapon = weapons[player.weaponId] || weapons.pulse;
    for (let index = 0; index < weapon.pellets; index++) {
      const spread = weapon.pellets > 1 ? (index - (weapon.pellets - 1) / 2) * .09 : 0;
      const angle = player.angle + spread;
      client.room.shots.push({
        x: player.x + Math.cos(angle) * 18, y: player.y + Math.sin(angle) * 18,
        vx: Math.cos(angle) * player.shotSpeed, vy: Math.sin(angle) * player.shotSpeed,
        team: client.roomIndex, life: 3
      });
    }
    return;
  }
  if (message.type === "reload" && client.room) {
    const player = client.room.players[client.roomIndex];
    if (player.ammo < player.magazine && player.reserve > 0 && player.reload <= 0) {
      player.reload = Math.max(.4, 1 - client.profile.upgrades.reload * .02);
      player._reload = true;
    }
    return;
  }
  if (message.type === "adminPower" && client.room?.adminEvent) {
    const player = client.room.players[client.roomIndex];
    if (player.adminPowerCooldown > 0) return;
    player.adminPowerActive = 2.5;
    player.adminPowerCooldown = 14;
    return send(client, "toast", { message: "ADMIN DASH ACTIVATED · 2.5 SEC SPEED BOOST" });
  }
  if (message.type === "purchase") return purchase(client, String(message.id || ""), String(message.kind || ""));
  if (message.type === "redeem") return redeem(client, message.code);
  if (message.type === "profileRequest") {
    return send(client, "profile", { profile: publicProfile(client.profile), ownerCoins: client.owner ? database.ownerCoins : undefined });
  }
  if (message.type === "adminAuth") {
    if (!OWNER_ADMIN_KEY) return send(client, "error", { message: "Owner console is disabled. Set a random OWNER_ADMIN_KEY of at least 32 characters on the server." });
    const address = client.socket.remoteAddress || "unknown";
    const attempts = adminAttempts.get(address) || { count: 0, expires: Date.now() + 60000 };
    if (Date.now() > attempts.expires) { attempts.count = 0; attempts.expires = Date.now() + 60000; }
    if (attempts.count >= 5) return closeSocket(client, 1008, "Too many failed owner logins");
    const provided = String(message.key || "");
    const expected = Buffer.from(OWNER_ADMIN_KEY);
    const actual = Buffer.from(provided);
    const valid = actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
    if (!valid) {
      client.wrongKeys++;
      attempts.count++;
      adminAttempts.set(address, attempts);
      if (client.wrongKeys >= 5 || attempts.count >= 5) closeSocket(client, 1008, "Too many failed owner logins");
      return send(client, "error", { message: "Owner key not accepted." });
    }
    adminAttempts.delete(address);
    client.owner = true;
    client.wrongKeys = 0;
    send(client, "adminAuth", { ok: true, ownerCoins: database.ownerCoins, transactions: database.transactions.slice(-50) });
    return;
  }
  if (message.type === "adminCommand") return adminCommand(client, message.text);
}

function disconnect(client) {
  if (client.closed) return;
  client.closed = true;
  clients.delete(client);
  const queued = queue.indexOf(client);
  if (queued >= 0) queue.splice(queued, 1);
  if (client.room) {
    const room = client.room;
    clearInterval(room.interval);
    room.finished = true;
    rooms.delete(room);
    const other = [...room.clients].find(peer => peer !== client && !peer.closed);
    if (other) {
      other.room = null;
      other.profile.matches++;
      other.profile.wins++;
      other.profile.coins += 125;
      other.profile.xp += 90;
      while (other.profile.xp >= 100) { other.profile.xp -= 100; other.profile.level++; }
      send(other, "duelEnd", { winner: other.roomIndex, score: room.players.map(player => player.score), opponentLeft: true, credits: 125, profile: publicProfile(other.profile) });
      persist();
    }
    client.room = null;
  }
  if (client.ready) broadcast("presence", { playerCount: [...clients].filter(peer => peer.ready).length });
}

function jsonResponse(res, status, body, headers = {}) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    ...headers
  });
  res.end(JSON.stringify(body));
}

function sameOriginRequest(req) {
  try {
    return Boolean(req.headers.origin && req.headers.host && new URL(req.headers.origin).host === req.headers.host);
  } catch {
    return false;
  }
}

function isSecureRequest(req) {
  return Boolean(req.socket.encrypted || req.headers["x-forwarded-proto"] === "https");
}

function authSessionForRequest(req) {
  const cookie = String(req.headers.cookie || "").split(";").map(part => part.trim())
    .find(part => part.startsWith("vp_session="))?.slice("vp_session=".length);
  if (!cookie || !/^[A-Za-z0-9_-]{40,48}$/.test(cookie)) return null;
  const key = crypto.createHash("sha256").update(cookie).digest("hex");
  const session = database.authSessions[key];
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    delete database.authSessions[key];
    persist();
    return null;
  }
  return session;
}

function ownerCookie(token, req, maxAge) {
  const secure = isSecureRequest(req) ? "; Secure" : "";
  return `vp_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

function authRateLimit(req) {
  const address = req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const recent = (authAttempts.get(address) || []).filter(timestamp => now - timestamp < 60000);
  if (recent.length >= 12) return false;
  recent.push(now);
  authAttempts.set(address, recent);
  return true;
}

function authCookie(req, name, value, path, maxAge) {
  const secure = isSecureRequest(req) ? "; Secure" : "";
  return `${name}=${value}; Path=${path}; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function readCookie(req, name) {
  return String(req.headers.cookie || "").split(";").map(part => part.trim())
    .find(part => part.startsWith(`${name}=`))?.slice(name.length + 1) || "";
}

function robloxAuthConfigured() {
  if (!ROBLOX_CLIENT_ID || !ROBLOX_CLIENT_SECRET || !ROBLOX_REDIRECT_URI) return false;
  try {
    const redirect = new URL(ROBLOX_REDIRECT_URI);
    return redirect.pathname === "/auth/roblox/callback"
      && (redirect.protocol === "https:" || ["localhost", "127.0.0.1", "::1"].includes(redirect.hostname));
  } catch {
    return false;
  }
}

function finishAuthRedirect(res, outcome, headers = {}) {
  res.writeHead(302, { location: `/?signin=${outcome}`, "cache-control": "no-store", ...headers });
  res.end();
}

function createPlayerSession(id, now = Date.now()) {
  for (const [sessionKey, session] of Object.entries(database.authSessions)) {
    if (!session || session.expiresAt <= now) delete database.authSessions[sessionKey];
  }
  const token = crypto.randomBytes(32).toString("base64url");
  const sessionKey = crypto.createHash("sha256").update(token).digest("hex");
  database.authSessions[sessionKey] = { id, expiresAt: now + 30 * 24 * 60 * 60 * 1000 };
  persist();
  return token;
}

async function handleAuthRoute(req, res, pathname) {
  if (pathname === "/auth/config") {
    if (req.method !== "GET") {
      jsonResponse(res, 405, { message: "Method not allowed." }, { allow: "GET" });
      return true;
    }
    jsonResponse(res, 200, robloxAuthConfigured()
      ? { provider: "Roblox", configured: true }
      : { provider: "Roblox", configured: false, message: "Roblox sign-in is not configured on this game server yet." });
    return true;
  }
  if (pathname !== "/auth/roblox" && pathname !== "/auth/roblox/callback" && pathname !== "/auth/logout") return false;
  if (pathname !== "/auth/logout" && req.method !== "GET") {
    jsonResponse(res, 405, { message: "Method not allowed." }, { allow: "GET" });
    return true;
  }
  if (pathname === "/auth/logout") {
    if (req.method !== "POST") {
      jsonResponse(res, 405, { message: "Method not allowed." }, { allow: "POST" });
      return true;
    }
    if (!sameOriginRequest(req)) {
      jsonResponse(res, 403, { message: "Sign-out requests must come from this game." });
      return true;
    }
    const cookie = String(req.headers.cookie || "").split(";").map(part => part.trim())
      .find(part => part.startsWith("vp_session="))?.slice("vp_session=".length);
    if (cookie && /^[A-Za-z0-9_-]{40,48}$/.test(cookie)) {
      delete database.authSessions[crypto.createHash("sha256").update(cookie).digest("hex")];
      persist();
    }
    jsonResponse(res, 200, { ok: true }, { "set-cookie": ownerCookie("", req, 0) });
    return true;
  }
  if (!robloxAuthConfigured()) {
    finishAuthRedirect(res, "failed");
    return true;
  }
  if (!authRateLimit(req)) {
    jsonResponse(res, 429, { message: "Too many sign-in attempts. Please wait a minute and try again." });
    return true;
  }

  if (pathname === "/auth/roblox") {
    const now = Date.now();
    for (const [state, login] of pendingRobloxLogins) {
      if (login.expiresAt <= now) pendingRobloxLogins.delete(state);
    }
    if (pendingRobloxLogins.size >= 1000) {
      jsonResponse(res, 503, { message: "Too many sign-in attempts are in progress. Please try again shortly." });
      return true;
    }
    const state = crypto.randomBytes(32).toString("base64url");
    const verifier = crypto.randomBytes(32).toString("base64url");
    const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
    pendingRobloxLogins.set(state, { verifier, expiresAt: now + 10 * 60 * 1000 });
    const authorization = new URL("https://apis.roblox.com/oauth/v1/authorize");
    authorization.searchParams.set("client_id", ROBLOX_CLIENT_ID);
    authorization.searchParams.set("redirect_uri", ROBLOX_REDIRECT_URI);
    authorization.searchParams.set("response_type", "code");
    authorization.searchParams.set("scope", "openid profile");
    authorization.searchParams.set("state", state);
    authorization.searchParams.set("code_challenge", challenge);
    authorization.searchParams.set("code_challenge_method", "S256");
    res.writeHead(302, {
      location: authorization.toString(),
      "cache-control": "no-store",
      "set-cookie": authCookie(req, "vp_oauth_state", state, "/auth/roblox/callback", 600)
    });
    res.end();
    return true;
  }

  const requestUrl = new URL(req.url, "http://localhost");
  const state = requestUrl.searchParams.get("state") || "";
  const savedLogin = pendingRobloxLogins.get(state);
  pendingRobloxLogins.delete(state);
  const stateCookie = readCookie(req, "vp_oauth_state");
  const validState = /^[A-Za-z0-9_-]{40,48}$/.test(state) && /^[A-Za-z0-9_-]{40,48}$/.test(stateCookie)
    && crypto.timingSafeEqual(Buffer.from(state), Buffer.from(stateCookie));
  const clearStateCookie = authCookie(req, "vp_oauth_state", "", "/auth/roblox/callback", 0);
  if (!savedLogin || savedLogin.expiresAt <= Date.now() || !validState) {
    finishAuthRedirect(res, "failed", { "set-cookie": clearStateCookie });
    return true;
  }
  if (requestUrl.searchParams.has("error")) {
    finishAuthRedirect(res, "cancelled", { "set-cookie": clearStateCookie });
    return true;
  }
  if (!requestUrl.searchParams.get("code")) {
    finishAuthRedirect(res, "failed", { "set-cookie": clearStateCookie });
    return true;
  }

  try {
    const tokenResponse = await fetch("https://apis.roblox.com/oauth/v1/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: requestUrl.searchParams.get("code"),
        redirect_uri: ROBLOX_REDIRECT_URI,
        client_id: ROBLOX_CLIENT_ID,
        client_secret: ROBLOX_CLIENT_SECRET,
        code_verifier: savedLogin.verifier
      }),
      redirect: "error",
      signal: AbortSignal.timeout(8000)
    });
    if (!tokenResponse.ok) {
      finishAuthRedirect(res, "failed", { "set-cookie": clearStateCookie });
      return true;
    }
    const tokenData = await tokenResponse.json();
    if (typeof tokenData.access_token !== "string" || tokenData.token_type?.toLowerCase() !== "bearer") {
      finishAuthRedirect(res, "failed", { "set-cookie": clearStateCookie });
      return true;
    }
    const userResponse = await fetch("https://apis.roblox.com/oauth/v1/userinfo", {
      headers: { authorization: `Bearer ${tokenData.access_token}`, accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(8000)
    });
    if (!userResponse.ok) {
      finishAuthRedirect(res, "failed", { "set-cookie": clearStateCookie });
      return true;
    }
    const claims = await userResponse.json();
    if (!/^[0-9]{1,20}$/.test(String(claims.sub || ""))) {
      finishAuthRedirect(res, "failed", { "set-cookie": clearStateCookie });
      return true;
    }
    const id = `roblox:${claims.sub}`;
    const rawName = typeof claims.preferred_username === "string" ? claims.preferred_username
      : typeof claims.nickname === "string" ? claims.nickname
        : typeof claims.name === "string" ? claims.name : "";
    const safeName = rawName.normalize("NFKD").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 18);
    const playerName = VALID_USERNAME.test(safeName) ? safeName : `RBLX_${String(claims.sub).slice(-5)}`;
    getProfile(id, playerName);
    const token = createPlayerSession(id);
    finishAuthRedirect(res, "success", {
      "set-cookie": [
        clearStateCookie,
        ownerCookie(token, req, 30 * 24 * 60 * 60)
      ]
    });
  } catch (error) {
    console.error("Roblox sign-in verification failed:", error.message);
    finishAuthRedirect(res, "failed", { "set-cookie": clearStateCookie });
  }
  return true;
}

function serveStatic(req, res) {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/event/status") {
    const now = new Date();
    const nextStart = new Date(Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth() + (now.getUTCDate() >= 5 ? 1 : 0),
      5
    ));
    res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    return res.end(JSON.stringify({ active: isAdminAbuseDay(now), nextStart: nextStart.toISOString() }));
  }
  if (url.pathname === "/health") {
    res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    return res.end(JSON.stringify({ ok: true, players: [...clients].filter(client => client.ready).length, queued: queue.length, matches: rooms.size }));
  }
  let requested;
  try { requested = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname); }
  catch { res.writeHead(400); return res.end("Bad request"); }
  const file = path.resolve(ROOT, `.${requested}`);
  if (!file.startsWith(`${ROOT}${path.sep}`)) { res.writeHead(403); return res.end("Forbidden"); }
  if (path.dirname(file) !== ROOT || !STATIC_FILES.has(path.basename(file))) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8", "x-content-type-options": "nosniff" });
    return res.end("Not found");
  }
  fs.readFile(file, (error, content) => {
    if (error) {
      res.writeHead(error.code === "ENOENT" ? 404 : 500, { "content-type": "text/plain; charset=utf-8" });
      return res.end(error.code === "ENOENT" ? "Not found" : "Server error");
    }
    const type = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml" }[path.extname(file)] || "application/octet-stream";
    res.writeHead(200, {
      "content-type": type,
      "x-content-type-options": "nosniff",
      "referrer-policy": "same-origin",
      "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws: wss:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'",
      "cache-control": "no-cache"
    });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  let pathname;
  try { pathname = new URL(req.url, "http://localhost").pathname; }
  catch { res.writeHead(400); return res.end("Bad request"); }
  if (pathname.startsWith("/auth/")) {
    try {
      if (await handleAuthRoute(req, res, pathname)) return;
    } catch (error) {
      console.error("Authentication route failed:", error.message);
      if (!res.headersSent) jsonResponse(res, 500, { message: "Authentication could not be completed." });
      else res.destroy();
      return;
    }
  }
  serveStatic(req, res);
});
server.on("upgrade", (req, socket) => {
  if (new URL(req.url, "http://localhost").pathname !== "/online") {
    socket.write("HTTP/1.1 404 Not Found\r\n\r\n");
    return socket.destroy();
  }
  const key = req.headers["sec-websocket-key"];
  try {
    if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) {
      socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
      return socket.destroy();
    }
  } catch {
    socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
    return socket.destroy();
  }
  if (!key || req.headers.upgrade?.toLowerCase() !== "websocket") {
    socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
    return socket.destroy();
  }
  const accept = crypto.createHash("sha1").update(key + WS_GUID).digest("base64");
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  const session = authSessionForRequest(req);
  const client = { socket, ready: false, closed: false, buffer: Buffer.alloc(0), authenticatedId: session?.id || null };
  clients.add(client);
  socket.on("data", data => { client.buffer = Buffer.concat([client.buffer, data]); decodeFrames(client); });
  socket.on("close", () => disconnect(client));
  socket.on("error", () => disconnect(client));
});

if (!OWNER_ADMIN_KEY) console.warn("OWNER_ADMIN_KEY is unset. The owner console will stay disabled.");
server.listen(PORT, HOST, () => console.log(`Velocity Paintball online at http://${HOST}:${PORT}; owner: ${OWNER_NAME}; admin: ${OWNER_ADMIN_KEY ? "enabled" : "disabled"}`));
