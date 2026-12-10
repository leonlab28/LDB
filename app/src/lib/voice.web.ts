// Sprach-Slot in der Web-App: MediaRecorder statt expo-audio, Blob statt Datei im Cache-Ordner.
// Safari auf dem iPhone nimmt AAC im MP4-Container auf, also dasselbe Format wie die native App (M4A).
import { useRef, useState } from 'react';
import type { Api } from './api';

export { mmss } from './time';

const MIN_MS = 700;
const MAX_MS = 3 * 60_000;

export type RecState = 'idle' | 'recording' | 'sending';

function recorderMime(): string | undefined {
  for (const t of ['audio/mp4', 'audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/webm']) {
    if (MediaRecorder.isTypeSupported?.(t)) return t;
  }
  return undefined;
}

function stopTracks(stream: MediaStream) {
  for (const t of stream.getTracks()) t.stop();
}

type Running = { recorder: MediaRecorder; stream: MediaStream; chunks: Blob[]; began: number };

/** Gedrückt halten nimmt auf, loslassen schickt ab. */
export function useHoldToRecord(api: Api, tz: string, onSent: () => void, onError: (msg: string) => void) {
  const [state, setState] = useState<RecState>('idle');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const holding = useRef(false);
  const running = useRef<Running | null>(null);
  const maxTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function start() {
    if (state !== 'idle' || running.current) return;
    holding.current = true;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      holding.current = false;
      onError('Dieser Browser kann nicht aufnehmen.');
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      holding.current = false;
      onError('Mikrofonzugriff ist nicht erlaubt (Einstellungen › Apps › Safari › Mikrofon).');
      return;
    }
    // Losgelassen, während die Erlaubnis-Abfrage offen war: nicht aufnehmen.
    if (!holding.current) {
      stopTracks(stream);
      return;
    }
    const mimeType = recorderMime();
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 128_000 } : undefined);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.start();
    const began = Date.now();
    running.current = { recorder, stream, chunks, began };
    setStartedAt(began);
    setState('recording');
    maxTimer.current = setTimeout(() => stop(), MAX_MS);
  }

  async function stop() {
    holding.current = false;
    if (maxTimer.current) clearTimeout(maxTimer.current);
    const r = running.current;
    if (!r) return;
    running.current = null;
    const durationMs = Date.now() - r.began;
    setStartedAt(null);
    try {
      const blob = await new Promise<Blob>((resolve, reject) => {
        r.recorder.onstop = () => resolve(new Blob(r.chunks, { type: r.recorder.mimeType || 'audio/mp4' }));
        r.recorder.onerror = () => reject(new Error('Aufnahme fehlgeschlagen'));
        r.recorder.stop();
      });
      stopTracks(r.stream);
      if (durationMs < MIN_MS || !blob.size) {
        onError('Zum Aufnehmen gedrückt halten.');
        return;
      }
      setState('sending');
      await api.uploadVoice(new Uint8Array(await blob.arrayBuffer()), { duration_ms: durationMs, waveform: null, tz });
      onSent();
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    } finally {
      stopTracks(r.stream);
      setState('idle');
    }
  }

  return { state, startedAt, start, stop };
}

// Ein einziges Audio-Element: iOS erlaubt Wiedergabe nur, wenn das Element einmal im Tipp-Ereignis gestartet wurde.
// Das Laden und Entschlüsseln dauert länger, deshalb wird es vorher mit Stille freigeschaltet.
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
let player: HTMLAudioElement | null = null;
let currentUrl: string | null = null;
let generation = 0;

function audioType(bytes: Uint8Array): string {
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return 'audio/webm';
  return 'audio/mp4';
}

export function stopVoice() {
  generation++;
  if (!player) return;
  player.onended = null;
  player.pause();
  if (currentUrl) {
    URL.revokeObjectURL(currentUrl);
    currentUrl = null;
  }
}

/** Spielt die Nachricht des Partners ab. Das entschlüsselte Audio liegt nur im Arbeitsspeicher. */
export async function playPartnerVoice(api: Api, id: string, onEnd: () => void): Promise<void> {
  stopVoice();
  const mine = generation;
  player ??= new Audio();
  const el = player;
  // Noch im Tipp-Ereignis, vor dem ersten await.
  el.src = SILENCE;
  el.play().catch(() => {});

  const bytes = await api.partnerVoice(id);
  if (mine !== generation) return; // inzwischen gestoppt
  currentUrl = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: audioType(bytes) }));
  el.src = currentUrl;
  el.onended = () => {
    stopVoice();
    onEnd();
  };
  await el.play();
}
