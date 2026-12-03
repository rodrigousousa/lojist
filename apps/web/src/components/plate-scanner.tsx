'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, ImageUp, Keyboard, Loader2, X } from 'lucide-react';
import { formatPlate } from '@lojist/shared';
import { getPlateWorker, preprocess, readPlate, readPlateFromFile } from '@/lib/plate-ocr';
import { Button } from './ui';

type Status = 'starting' | 'loading-ocr' | 'scanning' | 'reading-file' | 'error';

/**
 * Leitor de placa pela câmera. Lê continuamente o trecho dentro da moldura e
 * propõe a placa quando a mesma leitura se repete (evita leituras falsas).
 * O usuário sempre confirma ou corrige antes de usar.
 */
export function PlateScanner({ onResult, onClose }: { onResult: (plate: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const guideRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const busy = useRef(false);
  const lastRead = useRef<string | null>(null);
  const tick = useRef(0);
  const misses = useRef(0);
  const [status, setStatus] = useState<Status>('starting');
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('error');
        setError('Este navegador não permite usar a câmera aqui. Envie uma foto da placa ou digite manualmente.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setStatus('loading-ocr');
        await getPlateWorker();
        if (!cancelled) setStatus('scanning');
      } catch (err) {
        setStatus('error');
        setError(
          (err as Error)?.name === 'NotAllowedError'
            ? 'Permissão da câmera negada. Libere o acesso nas configurações do navegador, envie uma foto ou digite a placa.'
            : 'Não foi possível abrir a câmera. Envie uma foto da placa ou digite manualmente.',
        );
      }
    })();
    return () => {
      cancelled = true;
      stop();
    };
  }, [stop]);

  /** Recorta do vídeo exatamente a área da moldura exibida na tela. */
  const captureGuide = useCallback(() => {
    const video = videoRef.current;
    const guide = guideRef.current;
    if (!video || !guide || !video.videoWidth) return null;
    const vr = video.getBoundingClientRect();
    const gr = guide.getBoundingClientRect();
    const scale = Math.max(vr.width / video.videoWidth, vr.height / video.videoHeight);
    const ox = (video.videoWidth * scale - vr.width) / 2;
    const oy = (video.videoHeight * scale - vr.height) / 2;
    // Lê uma área um pouco maior que a moldura: tolera placa encostando nas bordas.
    const padX = gr.width * 0.12;
    const padY = gr.height * 0.25;
    const x = Math.max(0, (gr.left - padX - vr.left + ox) / scale);
    const y = Math.max(0, (gr.top - padY - vr.top + oy) / scale);
    const crop = {
      x,
      y,
      w: Math.min(video.videoWidth - x, (gr.width + 2 * padX) / scale),
      h: Math.min(video.videoHeight - y, (gr.height + 2 * padY) / scale),
    };
    // Alterna escalas entre leituras para cobrir placas próximas e distantes.
    const widths = [640, 900, 420];
    return preprocess(video, video.videoWidth, video.videoHeight, crop, widths[tick.current++ % widths.length]);
  }, []);

  const scanOnce = useCallback(
    async (manual = false) => {
      if (busy.current) return;
      const canvas = captureGuide();
      if (!canvas) return;
      busy.current = true;
      try {
        const r = await readPlate(canvas, 'line');
        if (process.env.NODE_ENV !== 'production' || (window as any).__LOJIST_OCR_DEBUG) console.debug('[ocr]', JSON.stringify(r.text), r.confidence, r.candidates);
        if (!r.plate) {
          misses.current++;
          if (manual) setHint('Não consegui ler. Enquadre a placa inteira na moldura, sem reflexo.');
          else if (misses.current >= 6) setHint('Afaste um pouco o celular para a placa inteira caber na moldura.');
          lastRead.current = null;
          return;
        }
        misses.current = 0;
        // Confirma quando a mesma placa é lida duas vezes seguidas, ou na captura manual.
        if (manual || lastRead.current === r.plate || r.confidence >= 85) {
          setFound(r.plate);
          stop();
        } else {
          lastRead.current = r.plate;
          setHint(`Lendo… ${formatPlate(r.plate)}`);
        }
      } finally {
        busy.current = false;
      }
    },
    [captureGuide, stop],
  );

  useEffect(() => {
    if (status !== 'scanning' || found) return;
    const t = setInterval(() => scanOnce(false), 700);
    return () => clearInterval(t);
  }, [status, found, scanOnce]);

  async function fromFile(file: File | undefined) {
    if (!file) return;
    stop();
    setStatus('reading-file');
    setError(null);
    try {
      const r = await readPlateFromFile(file);
      if (r.plate) setFound(r.plate);
      else {
        setStatus('error');
        setError('Não encontrei uma placa na foto. Tente outra foto, mais próxima, ou digite manualmente.');
      }
    } catch {
      setStatus('error');
      setError('Não foi possível ler a foto. Digite a placa manualmente.');
    }
  }

  function close() {
    stop();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black text-white" role="dialog" aria-modal="true" aria-label="Ler placa pela câmera">
      <div className="flex items-center justify-between px-4 py-3">
        <p className="text-sm font-medium">Ler placa</p>
        <button onClick={close} className="rounded-full p-2 hover:bg-white/10" aria-label="Fechar"><X className="size-5" /></button>
      </div>

      <div className="relative flex-1 overflow-hidden">
        <video ref={videoRef} playsInline muted className="absolute inset-0 h-full w-full object-cover" />
        {/* Moldura guia: o OCR lê somente esta área */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div ref={guideRef} className="relative aspect-[3.1/1] w-[82%] max-w-md rounded-lg border-2 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]">
            <span className="absolute -top-7 left-0 right-0 text-center text-xs text-white/80">Enquadre a placa aqui</span>
          </div>
        </div>
        {(status === 'starting' || status === 'loading-ocr' || status === 'reading-file') && (
          <div className="absolute inset-x-0 bottom-6 flex items-center justify-center gap-2 text-sm">
            <Loader2 className="size-4 animate-spin" />
            {status === 'starting' ? 'Abrindo câmera…' : status === 'loading-ocr' ? 'Preparando leitor (só na primeira vez)…' : 'Procurando a placa na foto…'}
          </div>
        )}
        {status === 'scanning' && !found && <p className="absolute inset-x-0 bottom-6 text-center text-sm text-white/90">{hint ?? 'Aponte a câmera para a placa'}</p>}
        {error && (
          <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 rounded-xl bg-white p-4 text-sm text-slate-900">{error}</div>
        )}
        {found && (
          <div className="absolute inset-x-4 bottom-6 rounded-2xl bg-white p-5 text-slate-900 shadow-xl">
            <p className="text-xs text-slate-500">Placa identificada — confira</p>
            <p className="mt-1 text-center font-mono text-3xl font-semibold tracking-[0.2em]">{formatPlate(found)}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => { setFound(null); lastRead.current = null; setHint(null); onClose(); }}>Corrigir</Button>
              <Button onClick={() => onResult(found)}>Usar placa</Button>
            </div>
          </div>
        )}
      </div>

      {!found && (
        <div className="grid grid-cols-3 gap-2 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button onClick={() => fileRef.current?.click()} className="flex flex-col items-center gap-1 rounded-xl py-2 text-xs hover:bg-white/10">
            <ImageUp className="size-5" /> Foto
          </button>
          <button onClick={() => scanOnce(true)} disabled={status !== 'scanning'} className="flex flex-col items-center gap-1 rounded-xl bg-white py-2 text-xs font-medium text-black disabled:opacity-40">
            <Camera className="size-5" /> Capturar
          </button>
          <button onClick={close} className="flex flex-col items-center gap-1 rounded-xl py-2 text-xs hover:bg-white/10">
            <Keyboard className="size-5" /> Digitar
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => fromFile(e.target.files?.[0])} />
        </div>
      )}
    </div>
  );
}
