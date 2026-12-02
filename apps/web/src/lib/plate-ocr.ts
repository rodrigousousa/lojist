'use client';

import { extractPlateCandidates } from '@lojist/shared';
import type { Worker } from 'tesseract.js';

/**
 * Leitura de placa no próprio aparelho (tesseract.js). A imagem não sai do
 * celular. Os arquivos do reconhecedor são servidos pelo próprio Lojist
 * (public/ocr) e ficam em cache após o primeiro uso.
 */
let workerPromise: Promise<Worker> | null = null;

export function getPlateWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker, PSM, OEM } = await import('tesseract.js');
      const worker = await createWorker('eng', OEM.LSTM_ONLY, {
        workerPath: '/ocr/worker.min.js',
        corePath: '/ocr/core',
        langPath: '/ocr/lang',
        gzip: true,
      });
      await worker.setParameters({
        tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-',
        tessedit_pageseg_mode: PSM.SINGLE_LINE,
      });
      return worker;
    })().catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

/**
 * Prepara a imagem para o OCR: amplia trechos pequenos, converte para tons
 * de cinza e estica o contraste (placas sujas, reflexo, pouca luz).
 */
export function preprocess(source: CanvasImageSource, sw: number, sh: number, crop?: { x: number; y: number; w: number; h: number }, targetWidth = 900) {
  const c = crop ?? { x: 0, y: 0, w: sw, h: sh };
  // Normaliza o tamanho nos dois sentidos: letras pequenas demais ou grandes
  // demais (foto muito próxima) prejudicam o reconhecimento.
  const scale = Math.min(4, Math.max(0.2, targetWidth / c.w));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(c.w * scale);
  canvas.height = Math.round(c.h * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, c.x, c.y, c.w, c.h, 0, 0, canvas.width, canvas.height);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  let min = 255;
  let max = 0;
  for (let i = 0; i < d.length; i += 4) {
    const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    d[i] = g;
    if (g < min) min = g;
    if (g > max) max = g;
  }
  const range = Math.max(1, max - min);
  for (let i = 0; i < d.length; i += 4) {
    const v = ((d[i] - min) * 255) / range;
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export interface PlateReading {
  plate: string | null;
  candidates: string[];
  confidence: number;
  text: string;
}

export async function readPlate(canvas: HTMLCanvasElement, mode: 'line' | 'sparse' | 'block' = 'line'): Promise<PlateReading> {
  const worker = await getPlateWorker();
  const { PSM } = await import('tesseract.js');
  await worker.setParameters({ tessedit_pageseg_mode: mode === 'line' ? PSM.SINGLE_LINE : mode === 'block' ? PSM.SINGLE_BLOCK : PSM.SPARSE_TEXT });
  const { data } = await worker.recognize(canvas);
  const candidates = extractPlateCandidates(data.text);
  return { plate: candidates[0] ?? null, candidates, confidence: data.confidence, text: data.text };
}

/** Foto inteira (galeria/câmera nativa): procura a placa em toda a imagem. */
export async function readPlateFromFile(file: File): Promise<PlateReading> {
  const bitmap = await createImageBitmap(file);
  try {
    const W = bitmap.width;
    const H = bitmap.height;
    const band = { x: Math.round(W * 0.05), y: Math.round(H * 0.25), w: Math.round(W * 0.9), h: Math.round(H * 0.5) };
    // Tentativas em ordem de custo: escalas e modos diferentes, imagem inteira e faixa central.
    const attempts: { crop?: typeof band; width: number; mode: 'line' | 'sparse' | 'block' }[] = [
      { width: 1000, mode: 'sparse' },
      { width: 640, mode: 'block' },
      { crop: band, width: 640, mode: 'block' },
      { width: 420, mode: 'block' }, // foto muito próxima: letras enormes
      { crop: band, width: 420, mode: 'block' },
      { crop: band, width: 1000, mode: 'sparse' },
      { width: 1600, mode: 'sparse' },
    ];
    let last: PlateReading = { plate: null, candidates: [], confidence: 0, text: '' };
    for (const a of attempts) {
      last = await readPlate(preprocess(bitmap, W, H, a.crop, a.width), a.mode);
      if (last.plate) return last;
    }
    return last;
  } finally {
    bitmap.close();
  }
}
