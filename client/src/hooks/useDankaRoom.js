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
  const [room, setRoom] = useState(null);
  const [roomCode, setRoomCode] = useState('');
  const [playerId, setPlayerId] = useState('');
  const [error, setError] = useState('');
  const [rejoining, setRejoining] = useState(() => readSession()?.roomCode || '');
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
    const onDisconnect = () => setConnected(false);
    const onRoomUpdated = (updatedRoom) => {
      setError('');
      setRoom(updatedRoom);
      if (updatedRoom?.status === 'sessionEnded') clearSession();
    };
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('roomUpdated', onRoomUpdated);
    if (socket.connected) onConnect();
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('roomUpdated', onRoomUpdated);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function emitAction(event, payload = {}, onSuccess) {
    setError('');
    socket.emit(event, { roomCode, playerId, ...payload }, (response) => {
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
    socket.emit('createRoom', { playerName, startingCoins, cyclesPerRound }, (response) => {
      if (!response?.success) return setError(response?.error || 'Unable to create room.');
      adoptRoom(response, playerName);
    });
  }

  function joinRoom({ roomCode: code, playerName }) {
    setError('');
    socket.emit('joinRoom', { roomCode: code, playerName }, (response) => {
      if (!response?.success) return setError(response?.error || 'Unable to join room.');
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
    socket.emit('pickPlaceCutCard', { roomCode, playerId, deckIndex }, (response) => {
      if (!response?.success) return setError(response?.error || 'Unable to pick Place Cut card.');
    });
  }

  function leaveGameAtCycleBreak() {
    emitAction('leaveGameAtCycleBreak', {}, () => {
      clearSession();
      identityRef.current = { roomCode: '', playerId: '', name: identityRef.current.name };
      setRoom(null);
      setRoomCode('');
      setPlayerId('');
    });
  }

  function endSession() {
    emitAction('endSession', {}, () => clearSession());
  }

  return {
    connected, room, roomCode, playerId, error, setError, rejoining, cancelRejoin,
    createRoom, joinRoom, startNewGame, pickPlaceCutCard,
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
    leaveGameAtCycleBreak,
    endSession,
  };
}
