import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { SignaturePlacement } from './AnnotationLayer';

interface Props {
  onReady: (placement: SignaturePlacement) => void;
}

type Mode = 'draw' | 'type' | 'upload';

export default function SignaturePad({ onReady }: Props) {
  const [mode, setMode] = useState<Mode>('draw');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [typed, setTyped] = useState('');
  const [hasInk, setHasInk] = useState(false);

  const ctx = () => canvasRef.current?.getContext('2d') ?? null;

  const start = (e: ReactPointerEvent) => {
    const c = ctx();
    if (!c) return;
    drawing.current = true;
    const r = canvasRef.current!.getBoundingClientRect();
    c.beginPath();
    c.moveTo(e.clientX - r.left, e.clientY - r.top);
  };
  const move = (e: ReactPointerEvent) => {
    if (!drawing.current) return;
    const c = ctx();
    if (!c) return;
    const r = canvasRef.current!.getBoundingClientRect();
    c.lineWidth = 2.5;
    c.lineCap = 'round';
    c.strokeStyle = '#0b3d91';
    c.lineTo(e.clientX - r.left, e.clientY - r.top);
    c.stroke();
    setHasInk(true);
  };
  const end = () => (drawing.current = false);

  const clear = () => {
    const c = ctx();
    if (c && canvasRef.current) c.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    setHasInk(false);
  };

  const fromTyped = (): string => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 160;
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#0b3d91';
    c.font = '64px "Brush Script MT", "Segoe Script", cursive';
    c.textBaseline = 'middle';
    c.fillText(typed || 'Assinatura', 16, 90);
    return canvas.toDataURL('image/png');
  };

  const confirm = () => {
    let dataUrl: string | null = null;
    if (mode === 'draw') {
      if (!hasInk) return;
      dataUrl = canvasRef.current!.toDataURL('image/png');
    } else if (mode === 'type') {
      if (!typed.trim()) return;
      dataUrl = fromTyped();
    }
    if (dataUrl) onReady({ dataUrl, width: 160, height: 50 });
  };

  const onUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const w = 160;
        const h = Math.max(30, Math.round((img.height / img.width) * w));
        onReady({ dataUrl: reader.result as string, width: w, height: h });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="sig-pad">
      <div className="seg">
        <button className={mode === 'draw' ? 'on' : ''} onClick={() => setMode('draw')}>Desenhar</button>
        <button className={mode === 'type' ? 'on' : ''} onClick={() => setMode('type')}>Escrever</button>
        <button className={mode === 'upload' ? 'on' : ''} onClick={() => setMode('upload')}>Imagem</button>
      </div>

      {mode === 'draw' && (
        <>
          <canvas
            ref={canvasRef}
            width={280}
            height={110}
            className="sig-canvas"
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
            onPointerLeave={end}
          />
          <div className="row">
            <button onClick={clear}>Limpar</button>
            <button className="primary" disabled={!hasInk} onClick={confirm}>Usar assinatura</button>
          </div>
        </>
      )}

      {mode === 'type' && (
        <>
          <input
            className="sig-type"
            placeholder="Escreva o seu nome"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
          <button className="primary" disabled={!typed.trim()} onClick={confirm}>Usar assinatura</button>
        </>
      )}

      {mode === 'upload' && (
        <label className="upload-sig">
          <input type="file" accept="image/*" onChange={onUpload} />
          Escolher imagem da assinatura
        </label>
      )}

      <p className="hint">Depois de confirmar, clique no documento para colocar a assinatura. Clique duplo numa assinatura para a remover.</p>
    </div>
  );
}
