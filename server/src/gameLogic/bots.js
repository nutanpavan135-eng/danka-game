/**
 * Play with Computer (7.2) — server-side bots.
 *
 * Bots are ordinary players in the room (isBot flag, no real socket).
 * Every bot action goes through the exact same socket event handlers
 * a human tap uses — via an internal fake socket per bot — so rules,
 * turns, pot and settlement stay authoritative and identical.
 *
 * Decisions are hand-strength based with personality noise, so bots
 * feel human rather than perfect: they blind-bet a few turns, open
 * and judge their cards, bluff occasionally, ask Side with strong
 * hands, Show with decent ones, and drop weak ones.
 */
const { rooms } = require("../rooms/roomStore");
const { generateRoomCode, createPlayer, createRoom } = require("../rooms/roomFactory");
const { getRoomStateForPlayer, broadcastPrivateRoomState } = require("../rooms/roomState");
const { evaluateHand } = require("./handEvaluator");
const { registerRoomEvents } = require("../socket/roomEvents");
const { registerSetupEvents } = require("../socket/setupEvents");
const { registerBettingEvents } = require("../socket/bettingEvents");
const { registerAdvancedEvents } = require("../socket/advancedEvents");

const BOT_NAMES = ["Arjun", "Kavya", "Rohit", "Sneha", "Vikram", "Ananya"];
const timers = new Map(); // roomCode -> timeout (never on the room: it is JSON-saved)
const botSockets = new Map(); // bot playerId -> fake socket with real handlers
let ioRef = null;

const rand = (min, max) => min + Math.random() * (max - min);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** Internal socket whose handlers are the real game handlers. */
function botSocket(bot) {
  if (botSockets.has(bot.id)) return botSockets.get(bot.id);
  const handlers = {};
  const socket = {
    id: bot.id,
    on: (event, fn) => { handlers[event] = fn; },
    join: () => {},
    leave: () => {},
    emit: () => {},
    handlers,
  };
  registerRoomEvents(ioRef, socket);
  registerSetupEvents(ioRef, socket);
  registerBettingEvents(ioRef, socket);
  registerAdvancedEvents(ioRef, socket);
  botSockets.set(bot.id, socket);
  return socket;
}

function botAct(room, bot, event, payload = {}) {
  const socket = botSocket(bot);
  const handler = socket.handlers[event];
  if (!handler) return;
  handler({ roomCode: room.roomCode, playerId: bot.id, ...payload }, () => {});
}

function botChat(room, bot, phrase) {
  if (!ioRef) return;
  ioRef.to(room.roomCode).emit("quickChat", {
    id: `${Date.now()}-${bot.id}`,
    playerId: bot.id,
    name: bot.name,
    phrase,
  });
}

/* ------------------------- hand strength ------------------------- */

/** Rough 0..1 strength from the evaluated hand category + high cards. */
function handStrength(room, bot) {
  const hand = evaluateHand(bot.cards, room.roundType, room.oneCardMode);
  const top = hand.score?.[1] || 2;
  const byName = {
    Danka: 0.97,
    Flash: 0.88,
    Tick: 0.78,
    Color: 0.66,
    Pair: room.roundType === "two" ? 0.82 : 0.5 + (top / 14) * 0.16,
    "High Card": 0.08 + ((top - 2) / 12) * 0.34,
    "Highest Card": (top - 2) / 12,
    "Lowest Card": (top - 1) / 13,
  };
  return Math.max(0, Math.min(1, byName[hand.name] ?? 0.3));
}

function previousActive(room, fromIndex) {
  for (let step = 1; step <= room.players.length; step++) {
    const p = room.players[(fromIndex - step + room.players.length) % room.players.length];
    if (!p.folded) return p;
  }
  return null;
}

function cutRequired(room, bot) {
  if (bot.sawCards || bot.folded || (bot.cutLockTurns || 0) > 0) return false;
  const prev = previousActive(room, room.turnIndex);
  if (!prev?.sawCards) return false;
  for (let step = 1; step < room.players.length; step++) {
    const p = room.players[(room.turnIndex + step) % room.players.length];
    if (!p.folded && !p.sawCards) return true;
  }
  return false;
}

/* ------------------------- bot decisions ------------------------- */

function decideBetting(room, bot) {
  const active = room.players.filter((p) => !p.folded);
  const aggression = bot.botStyle?.aggression ?? 0.5;
  const bluffiness = bot.botStyle?.bluff ?? 0.08;

  // Per-cycle counters (reset when a new cycle is dealt).
  const cycleKey = `${room.completedRounds}-${room.roundType}`;
  if (bot.botCycleKey !== cycleKey) {
    bot.botCycleKey = cycleKey;
    bot.botBlindTurns = 0;
    bot.botBetTurns = 0;
  }

  if (cutRequired(room, bot)) {
    return Math.random() < 0.9 ? "cut" : "drop";
  }

  if (!bot.sawCards) {
    // Blind for a few turns like a person, sooner to look when the
    // table is opening up around them.
    const openCount = active.filter((p) => p.sawCards).length;
    const seeChance = 0.3 + bot.botBlindTurns * 0.22 + openCount * 0.09 - aggression * 0.12;
    if (bot.botBlindTurns >= 4 || Math.random() < seeChance) return "seeCards";
    bot.botBlindTurns += 1;
    return "blindBet";
  }

  const strength = handStrength(room, bot) + rand(-0.09, 0.09);
  const potPressure = Math.min(0.16, room.pot / 260); // big pot: call lighter
  const tired = bot.botBetTurns >= 7; // long cycle: resolve it
  bot.botBetTurns += 1;

  if (active.length === 2) {
    // Show available.
    if (strength > 0.52 - potPressure || (tired && strength > 0.4)) return "askShow";
    if (strength > 0.34 - aggression * 0.08 - potPressure) return "openBet";
    if (Math.random() < bluffiness) return Math.random() < 0.5 ? "askShow" : "openBet";
    return "drop";
  }

  const allOpen = active.every((p) => p.sawCards);
  if (allOpen && strength > 0.7 && Math.random() < 0.65) {
    if (Math.random() < 0.18) botChat(room, bot, pick(["Come on!", "Show me"]));
    return "askSide";
  }
  if (tired && allOpen && strength > 0.55) return "askSide";
  if (strength > 0.36 - aggression * 0.1 - potPressure) return "openBet";
  if (Math.random() < bluffiness) return "openBet";
  return "drop";
}

/* ------------------------- scheduling ------------------------- */

function nextBotStep(room) {
  const bots = room.players.filter((p) => p.isBot);
  if (!bots.length) return null;
  const humans = room.players.filter((p) => !p.isBot);
  if (!humans.length) return null; // human left: table rests

  switch (room.status) {
    case "placeCut": {
      const bot = bots.find((b) => !room.placeCutPicks?.some((pk) => pk.playerId === b.id));
      return bot && { delay: rand(600, 1500), run: () => botAct(room, bot, "pickPlaceCutCard", { deckIndex: Math.floor(Math.random() * 40) }) };
    }
    case "chooseSeat": {
      const bot = bots.find((b) => b.id === room.placeCutOrder?.[0]?.playerId);
      return bot && {
        delay: rand(900, 1700),
        run: () => botAct(room, bot, "chooseSeat", { seatIndex: Math.floor(Math.random() * room.players.length) }),
      };
    }
    case "chooseOneCardMode": {
      const chooser = room.players[(room.dealerIndex - 1 + room.players.length) % room.players.length];
      return chooser?.isBot && {
        delay: rand(900, 1600),
        run: () => botAct(room, chooser, "chooseOneCardMode", { mode: Math.random() < 0.6 ? "highest" : "lowest" }),
      };
    }
    case "betting": {
      const current = room.players[room.turnIndex];
      return current?.isBot && {
        delay: rand(950, 2300),
        run: () => botAct(room, current, decideBetting(room, current)),
      };
    }
    case "roundOver": {
      const dealer = room.players[room.dealerIndex];
      const viewingMs = room.players.length > 3 ? 3000 : 2000;
      return dealer?.isBot && {
        delay: viewingMs + rand(700, 1800),
        run: () => botAct(room, dealer, "startNextRound"),
      };
    }
    case "cycleBreak": {
      // Human host decides; if a bot somehow holds admin, keep playing.
      const admin = room.players.find((p) => p.id === room.adminPlayerId);
      return admin?.isBot && {
        delay: rand(1600, 2800),
        run: () => botAct(room, admin, "continueSamePlayers"),
      };
    }
    default:
      return null;
  }
}

/** Called after every room broadcast; keeps bot turns flowing. */
function scheduleBots(room) {
  if (!room?.players?.some((p) => p.isBot)) return;
  const existing = timers.get(room.roomCode);
  if (existing) clearTimeout(existing);
  const step = nextBotStep(room);
  if (!step) return;
  const timer = setTimeout(() => {
    timers.delete(room.roomCode);
    // Re-validate: the room may have moved on while we waited.
    const live = rooms.get(room.roomCode);
    if (!live || live !== room) return;
    const fresh = nextBotStep(live);
    if (fresh) {
      try { fresh.run(); } catch (err) { console.warn("Bot action failed:", err.message); }
    }
  }, step.delay);
  if (timer.unref) timer.unref();
  timers.set(room.roomCode, timer);
}

/** Occasional tasteful bot quick chat at cycle end. */
function maybeBotChat(room) {
  if (room.status !== "roundOver") return;
  const bots = room.players.filter((p) => p.isBot);
  if (!bots.length || Math.random() > 0.4) return;
  const winnerBot = bots.find((b) => b.id === room.winnerId);
  const delay = rand(1200, 2600);
  const timer = setTimeout(() => {
    if (rooms.get(room.roomCode) !== room || room.status !== "roundOver") return;
    if (winnerBot) botChat(room, winnerBot, pick(["Nice!", "Good game"]));
    else botChat(room, pick(bots), pick(["Well played", "Nice!", "One more cycle"]));
  }, delay);
  if (timer.unref) timer.unref();
}

/* ------------------------- entry point ------------------------- */

function registerBotEvents(io, socket) {
  ioRef = io;
  socket.on("playWithComputer", ({ playerName, startingCoins, cyclesPerRound, botCount }, callback) => {
    const safeCoins = Number(startingCoins) > 0 ? Number(startingCoins) : 100;
    const rawCycles = Number(cyclesPerRound);
    const safeCycles = Number.isFinite(rawCycles) && rawCycles > 0
      ? Math.max(1, Math.min(Math.floor(rawCycles), 50)) : 20;
    const count = Math.max(1, Math.min(5, Math.floor(Number(botCount)) || 4));
    const roomCode = generateRoomCode();
    const human = createPlayer({ socketId: socket.id, name: playerName, isAdmin: true, startingCoins: safeCoins });
    const room = createRoom({ roomCode, adminPlayer: human, startingCoins: safeCoins, cyclesPerRound: safeCycles });
    room.isBotGame = true;
    const names = [...BOT_NAMES].sort(() => Math.random() - 0.5).slice(0, count);
    names.forEach((name, i) => {
      const bot = createPlayer({
        socketId: `bot-${roomCode}-${i}-${Date.now()}`,
        name,
        isAdmin: false,
        startingCoins: safeCoins,
      });
      bot.isBot = true;
      bot.botStyle = { aggression: rand(0.25, 0.8), bluff: rand(0.04, 0.14) };
      room.players.push(bot);
    });
    room.lastActionMessage = "Table ready.";
    rooms.set(roomCode, room);
    socket.join(roomCode);
    callback?.({ success: true, roomCode, playerId: human.id, room: getRoomStateForPlayer(room, human.id) });
    broadcastPrivateRoomState(io, room);
  });
}

module.exports = { registerBotEvents, scheduleBots, maybeBotChat };
