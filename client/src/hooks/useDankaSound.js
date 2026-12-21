import { useEffect, useRef } from 'react';

/** Calm synthesized cues, carried over from 5.25 and softened. */
export function useDankaSound(room, enabled) {
  const audioRef = useRef(null);
  const unlockedRef = useRef(false);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const previousRef = useRef({
    status: null, pot: null, winnerId: null, wellCutId: null, oneCardId: null,
  });

  function getAudioContext() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioRef.current) audioRef.current = new AudioContextClass();
    return audioRef.current;
  }

  function tone(frequency, duration = 0.09, type = 'sine', volume = 0.028, delay = 0) {
    if (!enabledRef.current || !unlockedRef.current) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.03);
  }

  function play(name) {
    if (name === 'deal') {
      [294, 349, 392].forEach((freq, i) => tone(freq, 0.06, 'triangle', 0.02, i * 0.06));
    } else if (name === 'flip') {
      tone(523, 0.07, 'sine', 0.022, 0);
      tone(784, 0.09, 'sine', 0.022, 0.06);
    } else if (name === 'coin') {
      tone(880, 0.05, 'triangle', 0.02, 0);
      tone(1175, 0.07, 'triangle', 0.018, 0.05);
    } else if (name === 'winner') {
      [523, 659, 784].forEach((freq, i) => tone(freq, 0.16, 'sine', 0.028, i * 0.1));
    } else if (name === 'wellCut') {
      [262, 392, 523, 784].forEach((freq, i) => tone(freq, 0.18, 'triangle', 0.026, i * 0.09));
    }
  }

  useEffect(() => {
    const handler = () => {
      const ctx = getAudioContext();
      if (ctx?.state === 'suspended') ctx.resume();
      unlockedRef.current = true;
    };
    window.addEventListener('pointerdown', handler, { once: true });
    window.addEventListener('keydown', handler, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handler);
      window.removeEventListener('keydown', handler);
    };
  }, []);

  useEffect(() => {
    if (!room) return;
    const prev = previousRef.current;
    if (prev.status && prev.status !== room.status) {
      if (room.status === 'betting') play('deal');
      if (room.status === 'roundOver' || room.status === 'cycleBreak') play('winner');
    }
    if (prev.pot !== null && room.pot > prev.pot) play('coin');
    if (prev.winnerId !== room.winnerAnnouncement?.id && room.winnerAnnouncement?.id) play('winner');
    if (prev.wellCutId !== room.wellCutAnnouncement?.id && room.wellCutAnnouncement?.id) play('wellCut');
    if (prev.oneCardId !== room.oneCardModeAnnouncement?.id && room.oneCardModeAnnouncement?.id) play('flip');
    previousRef.current = {
      status: room.status,
      pot: room.pot,
      winnerId: room.winnerAnnouncement?.id || null,
      wellCutId: room.wellCutAnnouncement?.id || null,
      oneCardId: room.oneCardModeAnnouncement?.id || null,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.status, room?.pot, room?.winnerAnnouncement?.id, room?.wellCutAnnouncement?.id, room?.oneCardModeAnnouncement?.id]);
}
