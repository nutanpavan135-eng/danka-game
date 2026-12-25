const { rooms } = require("../rooms/roomStore");
const { broadcastPrivateRoomState } = require("../rooms/roomState");
const { evaluateHand, compareScores } = require("../gameLogic/handEvaluator");
const { completeRound, startNextRoundFromRoundOver, prepareFreshCycle, dealCardsDirectly } = require("../gameLogic/roundFlow");
const { calculateSettlement } = require("../gameLogic/settlement");
const { getCurrentPlayer, getActivePlayers, nextActiveIndex, isCurrentPlayersSocket, attachSocketToPlayer, findPreviousActiveIndex, findDealerLeftIndex, markAction } = require("../rooms/roomHelpers");

function compareSideHands(requesterCards, opponentCards, roundType, oneCardMode) {
  const requesterHand = evaluateHand(requesterCards, roundType, oneCardMode);
  const opponentHand = evaluateHand(opponentCards, roundType, oneCardMode);
  return compareScores(requesterHand, opponentHand);
}

function registerAdvancedEvents(io, socket) {
  socket.on("askSide", ({ roomCode, playerId }, callback) => {
    const room = rooms.get(String(roomCode || "").trim());
    if (!room) return callback?.({ success: false, error: "Room not found. The server may have restarted and this room expired. Please create a new room." });
    attachSocketToPlayer(room, socket, playerId);
    if (room.status !== "betting") return callback?.({ success: false, error: "Side only during betting." });
    if (!isCurrentPlayersSocket(room, socket.id)) return callback?.({ success: false, error: "It is not your turn." });
    const active = getActivePlayers(room);
    if (active.length <= 2) return callback?.({ success: false, error: "Use Show when only two players remain." });
    if (!active.every((p) => p.sawCards)) return callback?.({ success: false, error: "Side only after all active players are Open." });
    const requester = getCurrentPlayer(room);
    if (!requester.sawCards) return callback?.({ success: false, error: "You must be Open before Side." });
    const opponentIndex = findPreviousActiveIndex(room, room.turnIndex);
    const opponent = room.players[opponentIndex];
    requester.coins -= 2;
    requester.status = "Asked Side";
    room.pot += 2;
    room.sideReveal = {
      viewerIds: [requester.id, opponent.id],
      participantIds: [requester.id, opponent.id],
      message: `Side: ${requester.name} vs ${opponent.name}`,
    };
    const comparison = compareSideHands(requester.cards, opponent.cards, room.roundType, room.oneCardMode);
    // Side compares full hand strength first: Danka > Flash > Tick > Color > Pair > High Card.
    // Hand tie-breakers are handled by the normal hand score. If fully tied, the requester loses/drops.
    const winner = comparison > 0 ? requester : opponent;
    const loser = comparison > 0 ? opponent : requester;
    loser.folded = true;
    loser.status = "Dropped by Side";
    winner.status = "Won Side";
    const remaining = getActivePlayers(room);
    if (remaining.length === 1) {
      markAction(room, "side", requester);
      completeRound(room, remaining[0], "");
    } else {
      room.turnIndex = nextActiveIndex(room, room.turnIndex);
      markAction(room, "side", requester);
      room.lastActionMessage = `${winner.name} won Side · ${loser.name} dropped.`;
    }
    callback?.({ success: true });
    broadcastPrivateRoomState(io, room);
  });


  socket.on("chooseOneCardMode", ({ roomCode, mode, playerId }, callback) => {
    const room = rooms.get(String(roomCode || "").trim());
    if (!room) return callback?.({ success: false, error: "Room not found. The server may have restarted and this room expired. Please create a new room." });
    attachSocketToPlayer(room, socket, playerId);
    if (room.status !== "chooseOneCardMode") return callback?.({ success: false, error: "Single-card mode choice is not available now." });
    const chooserIndex = findDealerLeftIndex(room);
    const chooser = room.players[chooserIndex];
    if (!chooser || chooser.socketId !== socket.id) {
      return callback?.({ success: false, error: `Only ${chooser?.name || "the dealer's left-side player"} can choose Highest or Lowest for this single-card cycle.` });
    }
    const selectedMode = mode === "lowest" ? "lowest" : "highest";
    room.oneCardMode = selectedMode;
    room.roundType = "one";
    const label = selectedMode === "lowest" ? "Lowest Card Wins" : "Highest Card Wins";
    room.oneCardModeAnnouncement = {
      id: Date.now(),
      text: label,
      mode: selectedMode,
    };
    dealCardsDirectly(room, `${chooser.name} confirmed ${label} for this single-card cycle.`);
    callback?.({ success: true });
    broadcastPrivateRoomState(io, room);
  });

  socket.on("startNextRound", ({ roomCode, playerId }, callback) => {
    const room = rooms.get(String(roomCode || "").trim());
    if (!room) return callback?.({ success: false, error: "Room not found. The server may have restarted and this room expired. Please create a new room." });
    attachSocketToPlayer(room, socket, playerId);
    if (room.status !== "roundOver") return callback?.({ success: false, error: "Next round only after round over." });
    const dealer = room.players[room.dealerIndex];
    if (dealer?.socketId !== socket.id) return callback?.({ success: false, error: `Only ${dealer?.name || "the dealer"} can deal the next cycle.` });
    startNextRoundFromRoundOver(room);
    callback?.({ success: true });
    broadcastPrivateRoomState(io, room);
  });

  socket.on("requestPlaceCut", ({ roomCode, playerId }, callback) => {
    const room = rooms.get(String(roomCode || "").trim());
    if (!room) return callback?.({ success: false, error: "Room not found. The server may have restarted and this room expired. Please create a new room." });
    attachSocketToPlayer(room, socket, playerId);
    if (room.status !== "cycleBreak") return callback?.({ success: false, error: "Place Cut only at cycle break." });
    const requester = room.players.find((p) => p.socketId === socket.id);
    if (!requester) return callback?.({ success: false, error: "Player not found." });
    prepareFreshCycle(room, "Place Cut — pick a card.");
    callback?.({ success: true });
    broadcastPrivateRoomState(io, room);
  });

  socket.on("continueSamePlayers", ({ roomCode, playerId }, callback) => {
    const room = rooms.get(String(roomCode || "").trim());
    if (!room) return callback?.({ success: false, error: "Room not found. The server may have restarted and this room expired. Please create a new room." });
    attachSocketToPlayer(room, socket, playerId);
    if (room.status !== "cycleBreak") return callback?.({ success: false, error: "Continue only at cycle break." });
    if (playerId !== room.adminPlayerId) return callback?.({ success: false, error: "Only admin can continue." });
    prepareFreshCycle(room, "Place Cut — pick a card.");
    callback?.({ success: true });
    broadcastPrivateRoomState(io, room);
  });

  // 7.2.1 (Nutan correction): exit ONLY once all cycles set at room
  // creation are complete (cycleBreak) — not after each cycle and
  // never mid-session. Settlement is snapshotted
  // including the leaver; remaining players' startCoins reset to
  // current so their later settlement balances among themselves.
  // The table stays in the same state: the dealer can still deal,
  // and if the dealer/winner left, dealing passes to the next player.
  function exitGame({ roomCode, playerId }, callback) {
    const room = rooms.get(String(roomCode || "").trim());
    if (!room) return callback?.({ success: false, error: "Room not found. The server may have restarted and this room expired. Please create a new room." });
    attachSocketToPlayer(room, socket, playerId);
    if (room.status !== "cycleBreak") {
      return callback?.({ success: false, error: "Exit is available once all cycles are complete." });
    }
    const idx = room.players.findIndex((p) => p.socketId === socket.id);
    if (idx === -1) return callback?.({ success: false, error: "Player not found." });
    const settlement = { ...calculateSettlement(room.players), id: Date.now(), reason: "exit" };
    const [leaving] = room.players.splice(idx, 1);
    socket.leave(room.roomCode);
    room.settlement = settlement;
    if (room.players.length < 2 || room.players.every((p) => p.isBot)) {
      room.status = "sessionEnded";
      room.lastActionMessage = `${leaving.name} left. Session ended.`;
    } else {
      if (leaving.id === room.adminPlayerId) { room.adminPlayerId = room.players[0].id; room.players[0].role = "admin"; }
      if (idx < room.dealerIndex) room.dealerIndex -= 1;
      else if (idx === room.dealerIndex) room.dealerIndex = idx % room.players.length;
      room.turnIndex = (room.dealerIndex + 1) % room.players.length;
      room.players = room.players.map((p) => ({ ...p, startCoins: p.coins }));
      room.lastActionMessage = `${leaving.name} left the table.`;
    }
    callback?.({ success: true, settlement });
    broadcastPrivateRoomState(io, room);
  }
  socket.on("exitGame", exitGame);
  socket.on("leaveGameAtCycleBreak", exitGame);

  socket.on("endSession", ({ roomCode, playerId }, callback) => {
    const room = rooms.get(String(roomCode || "").trim());
    if (!room) return callback?.({ success: false, error: "Room not found. The server may have restarted and this room expired. Please create a new room." });
    attachSocketToPlayer(room, socket, playerId);
    if (playerId !== room.adminPlayerId) return callback?.({ success: false, error: "Only admin can end session." });
    const safeEndStatuses = ["lobby", "cycleBreak"];
    if (!safeEndStatuses.includes(room.status)) {
      return callback?.({ success: false, error: "End Session is available once all cycles are complete." });
    }
    room.status = "sessionEnded";
    room.settlement = { ...calculateSettlement(room.players), id: Date.now(), reason: "sessionEnded" };
    room.lastActionMessage = "Session ended.";
    callback?.({ success: true, settlement: room.settlement });
    broadcastPrivateRoomState(io, room);
  });
}
module.exports = { registerAdvancedEvents };
