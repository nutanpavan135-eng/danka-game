const { rooms } = require("../rooms/roomStore");
const { generateRoomCode, createPlayer, createRoom } = require("../rooms/roomFactory");
const { getRoomStateForPlayer, broadcastPrivateRoomState } = require("../rooms/roomState");
const { calculateCycleTarget, attachSocketToPlayer } = require("../rooms/roomHelpers");
const { createDeck, shuffleDeck } = require("../gameLogic/cards");
const { LIMITS } = require("../../../shared/ruleConstants");

const QUICK_CHAT_PHRASES = [
  "Nice!", "Well played", "Come on!", "Show me",
  "Too much!", "I'm out", "One more cycle", "Good game",
];

function registerRoomEvents(io, socket) {
  socket.on("createRoom", ({ playerName, startingCoins, cyclesPerRound }, callback) => {
    const safeCoins = Number(startingCoins) > 0 ? Number(startingCoins) : 100;
    const rawCycles = Number(cyclesPerRound);
    const safeCyclesPerRound = Number.isFinite(rawCycles) && rawCycles > 0 ? Math.max(1, Math.min(Math.floor(rawCycles), 50)) : 20;
    const roomCode = generateRoomCode();
    const adminPlayer = createPlayer({ socketId: socket.id, name: playerName, isAdmin: true, startingCoins: safeCoins });
    const room = createRoom({ roomCode, adminPlayer, startingCoins: safeCoins, cyclesPerRound: safeCyclesPerRound });
    rooms.set(roomCode, room);
    socket.join(roomCode);
    callback?.({ success: true, roomCode, playerId: adminPlayer.id, room: getRoomStateForPlayer(room, adminPlayer.id) });
    broadcastPrivateRoomState(io, room);
  });

  socket.on("joinRoom", ({ roomCode, playerName }, callback) => {
    const room = rooms.get(String(roomCode || "").trim());
    if (!room) return callback?.({ success: false, error: "Room not found. The server may have restarted and this room expired. Please create a new room." });
    if (room.status !== "lobby") return callback?.({ success: false, error: "Game has already started." });
    if (room.players.length >= LIMITS.MAX_PLAYERS) return callback?.({ success: false, error: "Room is full." });
    if (room.players.some((p) => p.name.toLowerCase() === String(playerName || "").trim().toLowerCase())) {
      return callback?.({ success: false, error: "Name already exists in this room." });
    }
    const player = createPlayer({ socketId: socket.id, name: playerName, isAdmin: false, startingCoins: room.startingCoins });
    room.players.push(player);
    room.lastActionMessage = `${player.name} joined the room.`;
    socket.join(room.roomCode);
    callback?.({ success: true, roomCode: room.roomCode, playerId: player.id, room: getRoomStateForPlayer(room, player.id) });
    broadcastPrivateRoomState(io, room);
  });

  // Prototype 6.2: reattach a refreshed/reconnected socket to its existing
  // player (same playerId the client was issued) and return its private
  // room view. No game state or rules are changed.
  socket.on("rejoinRoom", ({ roomCode, playerId }, callback) => {
    const room = rooms.get(String(roomCode || "").trim());
    if (!room) return callback?.({ success: false, error: "Room not found. The server may have restarted and this room expired. Please create a new room." });
    const player = attachSocketToPlayer(room, socket, playerId);
    if (!player) return callback?.({ success: false, error: "Your seat in this room could not be found." });
    if (room.status === "lobby" && ["Blind", "Open"].includes(player.status)) player.status = "Waiting";
    if (room.status === "placeCut" && ["Blind", "Open"].includes(player.status)) {
      player.status = room.placeCutPicks?.some((pick) => pick.playerId === player.id) ? "Picked Place Cut" : "Waiting to Pick";
    }
    callback?.({ success: true, roomCode: room.roomCode, playerId: player.id, room: getRoomStateForPlayer(room, player.id) });
    broadcastPrivateRoomState(io, room);
  });

  socket.on("startGame", ({ roomCode, playerId }, callback) => {
    const room = rooms.get(String(roomCode || "").trim());
    if (!room) return callback?.({ success: false, error: "Room not found. The server may have restarted and this room expired. Please create a new room." });
    attachSocketToPlayer(room, socket, playerId);
    if (playerId !== room.adminPlayerId) return callback?.({ success: false, error: "Only admin can start." });
    if (room.players.length < LIMITS.MIN_PLAYERS) return callback?.({ success: false, error: "At least 2 players required." });
    room.status = "placeCut";
    room.cycleTarget = room.cyclesPerRound || calculateCycleTarget(room.players.length);
    room.placeCutDeck = shuffleDeck(createDeck());
    room.placeCutPicks = [];
    room.placeCutOrder = [];
    room.seatCount = room.players.length;
    room.chosenSeatIndex = null;
    room.players = room.players.map((p) => ({ ...p, status: "Waiting to Pick" }));
    room.lastActionMessage = "Place Cut — pick a card.";
    callback?.({ success: true });
    broadcastPrivateRoomState(io, room);
  });

  socket.on("leaveRoom", ({ roomCode, playerId }, callback) => {
    const room = rooms.get(String(roomCode || "").trim());
    if (!room) return callback?.({ success: false, error: "Room not found. The server may have restarted and this room expired. Please create a new room." });
    attachSocketToPlayer(room, socket, playerId);
    const idx = room.players.findIndex((p) => p.socketId === socket.id);
    if (idx === -1) return callback?.({ success: false, error: "Player not found." });
    const [leaving] = room.players.splice(idx, 1);
    socket.leave(room.roomCode);
    if (room.players.length === 0) { rooms.delete(room.roomCode); return callback?.({ success: true }); }
    if (leaving.id === room.adminPlayerId) { room.adminPlayerId = room.players[0].id; room.players[0].role = "admin"; }
    room.lastActionMessage = `${leaving.name} left the room.`;
    callback?.({ success: true });
    broadcastPrivateRoomState(io, room);
  });

  // 7.2 quick chat: tap-to-send phrases, relayed to the whole room.
  // Whitelist + light rate limit; no game state is touched.
  socket.on("quickChat", ({ roomCode, playerId, phrase, chatId }, callback) => {
    const room = rooms.get(String(roomCode || "").trim());
    if (!room) return callback?.({ success: false, error: "Room not found." });
    const player = attachSocketToPlayer(room, socket, playerId);
    if (!player) return callback?.({ success: false, error: "Player not found." });
    if (!QUICK_CHAT_PHRASES.includes(phrase)) return callback?.({ success: false, error: "Unknown phrase." });
    const now = Date.now();
    if (player.lastQuickChatAt && now - player.lastQuickChatAt < 700) {
      return callback?.({ success: false, error: "Too fast." });
    }
    player.lastQuickChatAt = now;
    io.to(room.roomCode).emit("quickChat", {
      id: String(chatId || `${now}-${player.id}`),
      playerId: player.id,
      name: player.name,
      phrase,
    });
    callback?.({ success: true });
  });
}
module.exports = { registerRoomEvents };
