// Fotos in der Web-App: Auswahl über <input type="file">, Verkleinern und Neukodieren auf einem Canvas.
// Die Zeichenfläche hat gleich die Zielgröße: iOS begrenzt Canvas auf ~16,7 Mio. Pixel, ein 24- oder 48-MP-Foto
// in voller Größe zu zeichnen ergäbe ein leeres Bild. Neu kodieren entfernt auch EXIF-Daten (z. B. GPS-Position).
import { rememberOwnPhoto } from '../components/PhotoThumb';
import type { Api } from './api';

const MAX_PICK = 10;

// Gleiche Stufen wie in photos.ts (Server-Grenzen: Vollbild 4 MB, Vorschau 512 KB, jeweils plus Umschlag).
const FULL = { side: 2560, steps: [0.88, 0.8, 0.7, 0.6], max: 3.8 * 1024 * 1024 };
const THUMB = { side: 1200, steps: [0.82, 0.72, 0.62, 0.5], max: 480 * 1024 };

function pickFiles(): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    Object.assign(input.style, { position: 'fixed', left: '-1000px', top: '0', opacity: '0' });
    document.body.appendChild(input);
    let done = false;
    const finish = (files: File[]) => {
      if (done) return;
      done = true;
      input.remove();
      resolve(files);
    };
    input.addEventListener('change', () => finish(Array.from(input.files ?? [])));
    input.addEventListener('cancel', () => finish([]));
    input.click(); // muss im Tipp-Ereignis passieren, also vor jedem await
  });
}

async function loadImage(file: File): Promise<{ img: HTMLImageElement; release: () => void }> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('Dieses Bildformat kann der Browser nicht öffnen.');
  }
  return { img, release: () => URL.revokeObjectURL(url) };
}

async function jpeg(img: HTMLImageElement, longSide: number, quality: number) {
  const w0 = img.naturalWidth;
  const h0 = img.naturalHeight;
  const scale = Math.min(1, longSide / Math.max(w0, h0, 1));
  const width = Math.max(1, Math.round(w0 * scale));
  const height = Math.max(1, Math.round(h0 * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Bild konnte nicht verarbeitet werden');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', quality));
  // Speicher sofort freigeben, iOS hält Canvas-Speicher sonst bis zur Speicherbereinigung fest.
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) throw new Error('Bild konnte nicht gelesen werden');
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width, height };
}

async function encode(img: HTMLImageElement, spec: typeof FULL) {
  let out = await jpeg(img, spec.side, spec.steps[0]);
  for (const q of spec.steps.slice(1)) {
    if (out.bytes.length <= spec.max) break;
    out = await jpeg(img, spec.side, q);
  }
  return out;
}

/**
 * Öffnet direkt die Mehrfachauswahl (bis 10) und lädt nacheinander verschlüsselt hoch.
 * Gibt die Anzahl geteilter Fotos zurück; 0 bei Abbruch.
 */
export async function pickAndSharePhotos(
  api: Api,
  caption: string | null,
  onProgress: (done: number, total: number) => void,
): Promise<number> {
  const files = (await pickFiles()).slice(0, MAX_PICK);
  if (!files.length) return 0;
  const total = files.length;
  let done = 0;
  onProgress(0, total);
  try {
    for (const file of files) {
      const { img, release } = await loadImage(file);
      try {
        const full = await encode(img, FULL);
        const thumb = await encode(img, THUMB);
        const id = await api.uploadPhoto(full.bytes, thumb.bytes, { caption, width: full.width, height: full.height });
        rememberOwnPhoto(id, 'thumb', thumb.bytes);
      } finally {
        release();
      }
      done++;
      onProgress(done, total);
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(done > 0 ? `${done} von ${total} Fotos geteilt. Danach: ${msg}` : msg);
  }
  return done;
}
