import { useEffect, useRef, useState } from 'react';
import { socket, connectSocket } from '../socket';

/**
 * Socket protocol is unchanged from Prototype 5.25, with one addition in
 * 6.2: `rejoinRoom` reattaches a refreshed/reconnected socket to the
 * playerId it was originally issued, so a page reload returns to the
 * same seat. Session { roomCode, playerId, name } is kept in
 * localStorage while in a room and cleared on leave / end / new game.
 */
const SESSION_KEY = 'danka.session';

function readSession() {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.roomCode && parsed?.playerId) return parsed;
  } catch { /* private mode / corrupt value */ }
  return null;
}

function saveSession(session) {
  try { window.localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch { /* private mode */ }
}

function clearSession() {
  try { window.localStorage.removeItem(SESSION_KEY); } catch { /* private mode */ }
}

export function useDankaRoom() {
  const [connected, setConnected] = useState(socket.connected);
  const [latencyMs, setLatencyMs] = useState(null);
  const [room, setRoom] = useState(null);
  const [roomCode, setRoomCode] = useState('');
  const [playerId, setPlayerId] = useState('');
  const [error, setError] = useState('');
  const [rejoining, setRejoining] = useState(() => readSession()?.roomCode || '');
  const [quickChats, setQuickChats] = useState({});
  const [exitSettlement, setExitSettlement] = useState(null);
  const chatTimersRef = useRef({});
  const identityRef = useRef({ roomCode: '', playerId: '', name: '' });
  const rejoinAttemptedRef = useRef(false);

  function adoptRoom(response, name) {
    identityRef.current = {
      roomCode: response.roomCode,
      playerId: response.playerId,
      name: name || identityRef.current.name || '',
    };
    setRoomCode(response.roomCode);
    setPlayerId(response.playerId);
    setRoom(response.room);
    if (response.room?.status === 'sessionEnded') {
      clearSession();
    } else {
      saveSession(identityRef.current);
    }
  }

  function attemptRejoin(session, { quiet = false } = {}) {
    if (!session?.roomCode || !session?.playerId) return;
    if (!quiet) setRejoining(session.roomCode);
    const finish = () => { if (!quiet) setRejoining(''); };
    try {
      socket.timeout(7000).emit(
        'rejoinRoom',
        { roomCode: session.roomCode, playerId: session.playerId },
        (timeoutError, response) => {
          finish();
          if (timeoutError || !response?.success) {
            if (!quiet) {
              clearSession();
              identityRef.current = { roomCode: '', playerId: '', name: session.name || '' };
              setError('Your previous room has ended, so we brought you back home.');
            }
            return;
          }
          setError('');
          adoptRoom(response, session.name);
        },
      );
    } catch {
      finish();
      if (!quiet) {
        clearSession();
        setError('Your previous room has ended, so we brought you back home.');
      }
    }
  }

  useEffect(() => {
    connectSocket();
    const onConnect = () => {
      setConnected(true);
      const stored = readSession();
      if (!rejoinAttemptedRef.current && stored && !identityRef.current.roomCode) {
        rejoinAttemptedRef.current = true;
        attemptRejoin(stored);
      } else if (identityRef.current.roomCode && identityRef.current.playerId) {
        // Socket dropped and reconnected mid-game: reattach quietly.
        attemptRejoin(identityRef.current, { quiet: true });
      }
    };
    const onDisconnect = () => { setConnected(false); setLatencyMs(null); };
    // Connection quality: engine.io ping/pong latency, guarded so any
    // socket.io internals change simply leaves the indicator hidden.
    let onPong = null;
    try {
      const engine = socket.io?.engine;
      if (engine?.on) {
        onPong = (ms) => { if (Number.isFinite(ms)) setLatencyMs(Math.round(ms)); };
        engine.on('pong', onPong);
      }
    } catch { /* indicator only */ }
    const onVisibility = () => {
      // Returning to the tab: reconnect immediately if needed and
      // quietly reattach to the seat.
      if (document.visibilityState === 'visible' && !socket.connected) connectSocket();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const onQuickChat = (chat) => {
      if (!chat?.playerId || !chat?.phrase) return;
      setQuickChats((current) => ({ ...current, [chat.playerId]: chat }));
      window.clearTimeout(chatTimersRef.current[chat.playerId]);
      chatTimersRef.current[chat.playerId] = window.setTimeout(() => {
        setQuickChats((current) => {
          if (current[chat.playerId]?.id !== chat.id) return current;
          const next = { ...current };
          delete next[chat.playerId];
          return next;
        });
      }, 3200);
    };
    const onRoomUpdated = (updatedRoom) => {
      // Keep a visible error until dismissed or the next action:
      // clearing it here hid duplicate-tap rejections (7.0 lag fix).
      setRoom(updatedRoom);
      if (updatedRoom?.status === 'sessionEnded') clearSession();
    };
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('roomUpdated', onRoomUpdated);
    socket.on('quickChat', onQuickChat);
    if (socket.connected) onConnect();
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('roomUpdated', onRoomUpdated);
      socket.off('quickChat', onQuickChat);
      document.removeEventListener('visibilitychange', onVisibility);
      try { socket.io?.engine?.off?.('pong', onPong); } catch { /* noop */ }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function emitAction(event, payload = {}, onSuccess) {
    setError('');
    if (!socket.connected) {
      setError('Connection lost — reconnecting. Your seat is kept; try again in a moment.');
      connectSocket();
      return;
    }
    const sentAt = performance.now();
    // 8s ack timeout: a tap must never hang silently. The dock locks
    // until the room update lands, so this cannot double-send.
    socket.timeout(8000).emit(event, { roomCode, playerId, ...payload }, (timeoutError, response) => {
      setLatencyMs(Math.round(performance.now() - sentAt));
      if (timeoutError) {
        setError('That took too long — the connection looks slow. Check the table before tapping again.');
        return;
      }
      if (!response?.success) {
        setError(response?.error || `Unable to complete ${event}.`);
        return;
      }
      if (response?.room) setRoom(response.room);
      onSuccess?.(response);
    });
  }

  function createRoom({ playerName, startingCoins, cyclesPerRound }) {
    setError('');
    socket.timeout(10000).emit('createRoom', { playerName, startingCoins, cyclesPerRound }, (timeoutError, response) => {
      if (timeoutError) return setError('Creating the room timed out — check your connection and try again.');
      if (!response?.success) return setError(response?.error || 'Unable to create room.');
      adoptRoom(response, playerName);
    });
  }

  function joinRoom({ roomCode: code, playerName }) {
    setError('');
    socket.timeout(10000).emit('joinRoom', { roomCode: code, playerName }, (timeoutError, response) => {
      if (timeoutError) return setError('Joining timed out — check your connection and try again.');
      if (!response?.success) return setError(response?.error || 'Unable to join room.');
      adoptRoom(response, playerName);
    });
  }

  function playWithComputer({ playerName, startingCoins, cyclesPerRound, botCount }) {
    setError('');
    socket.timeout(10000).emit('playWithComputer', { playerName, startingCoins, cyclesPerRound, botCount }, (timeoutError, response) => {
      if (timeoutError) return setError('Starting the computer table timed out — check your connection and try again.');
      if (!response?.success) return setError(response?.error || 'Unable to start computer table.');
      adoptRoom(response, playerName);
    });
  }

  function cancelRejoin() {
    clearSession();
    identityRef.current = { roomCode: '', playerId: '', name: identityRef.current.name };
    rejoinAttemptedRef.current = true;
    setRejoining('');
  }

  function startNewGame() {
    setError('');
    clearSession();
    identityRef.current = { roomCode: '', playerId: '', name: identityRef.current.name };
    setRoom(null);
    setRoomCode('');
    setPlayerId('');
  }

  function pickPlaceCutCard(deckIndex = null) {
    setError('');
    socket.timeout(8000).emit('pickPlaceCutCard', { roomCode, playerId, deckIndex }, (timeoutError, response) => {
      if (timeoutError) return setError('That pick took too long — check the table before tapping again.');
      if (!response?.success) return setError(response?.error || 'Unable to pick Place Cut card.');
    });
  }

  // 7.2.1: exit only once all cycles are complete. Server returns the
  // settlement snapshot; it pops up over the home screen.
  function exitGame() {
    emitAction('exitGame', {}, (response) => {
      clearSession();
      identityRef.current = { roomCode: '', playerId: '', name: identityRef.current.name };
      setRoom(null);
      setRoomCode('');
      setPlayerId('');
      setQuickChats({});
      if (response?.settlement) setExitSettlement(response.settlement);
    });
  }

  function sendQuickChat(phrase) {
    if (!socket.connected || !roomCode || !playerId) return;
    const chat = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      playerId,
      phrase,
    };
    // Optimistic bubble on my own board; the server echo replaces it
    // with the same id, so there is no flicker or duplicate.
    setQuickChats((current) => ({ ...current, [playerId]: chat }));
    window.clearTimeout(chatTimersRef.current[playerId]);
    chatTimersRef.current[playerId] = window.setTimeout(() => {
      setQuickChats((current) => {
        if (current[playerId]?.id !== chat.id) return current;
        const next = { ...current };
        delete next[playerId];
        return next;
      });
    }, 3200);
    socket.emit('quickChat', { roomCode, playerId, phrase, chatId: chat.id });
  }

  function endSession() {
    emitAction('endSession', {}, () => clearSession());
  }

  return {
    connected, latencyMs, room, roomCode, playerId, error, setError, rejoining, cancelRejoin,
    createRoom, joinRoom, playWithComputer, startNewGame, pickPlaceCutCard,
    startGame: () => emitAction('startGame'),
    runPlaceCut: () => emitAction('runPlaceCut'),
    chooseSeat: (seatIndex) => emitAction('chooseSeat', { seatIndex }),
    seeCards: () => emitAction('seeCards'),
    blindBet: () => emitAction('blindBet'),
    cut: () => emitAction('cut'),
    openBet: () => emitAction('openBet'),
    drop: () => emitAction('drop'),
    askShow: () => emitAction('askShow'),
    askSide: () => emitAction('askSide'),
    startNextRound: () => emitAction('startNextRound'),
    chooseOneCardMode: (mode) => emitAction('chooseOneCardMode', { mode }),
    requestPlaceCut: () => emitAction('requestPlaceCut'),
    continueSamePlayers: () => emitAction('continueSamePlayers'),
    exitGame,
    leaveGameAtCycleBreak: exitGame,
    quickChats,
    sendQuickChat,
    exitSettlement,
    dismissExitSettlement: () => setExitSettlement(null),
    endSession,
  };
}
