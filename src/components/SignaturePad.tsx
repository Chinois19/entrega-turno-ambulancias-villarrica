import React, { useRef, useState, useEffect } from 'react';
import { RotateCcw, Check, PenLine, AlertCircle } from 'lucide-react';

interface SignaturePadProps {
  label: string;
  funcionarioNombre: string;
  funcionarioRut: string;
  onSave: (dataUrl: string) => void;
  savedSignature?: string;
  disabled?: boolean;
  required?: boolean;
  showError?: boolean;
}

export const SignaturePad: React.FC<SignaturePadProps> = ({
  label,
  funcionarioNombre,
  funcionarioRut,
  onSave,
  savedSignature,
  disabled = false,
  required = true,
  showError = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(Boolean(savedSignature));
  const hasDrawnStrokeRef = useRef<boolean>(Boolean(savedSignature));
  const strokePointsRef = useRef<number>(0);

  const isRemoteUrl = Boolean(savedSignature && savedSignature.startsWith('http'));

  useEffect(() => {
    const exists = Boolean(savedSignature);
    setHasSignature(exists);
    hasDrawnStrokeRef.current = exists;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Handle high DPI
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    canvas.width = canvas.offsetWidth * ratio;
    canvas.height = canvas.offsetHeight * ratio;
    ctx.scale(ratio, ratio);

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Only draw base64 data URLs onto canvas (remote URLs render via <img> overlay so canvas never gets CORS-tainted)
    if (savedSignature && savedSignature.startsWith('data:image/')) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.offsetWidth, canvas.offsetHeight);
      };
      img.src = savedSignature;
    }
  }, [savedSignature]);

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();

    if ('touches' in e) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      };
    } else {
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    if (disabled || isRemoteUrl) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    strokePointsRef.current = 0;
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || disabled || isRemoteUrl) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    strokePointsRef.current += 1;
    if (strokePointsRef.current >= 2) {
      hasDrawnStrokeRef.current = true;
      setHasSignature(true);
    }
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas && hasDrawnStrokeRef.current) {
      onSave(canvas.toDataURL('image/png'));
    }
  };

  const clear = () => {
    if (disabled) return;
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    hasDrawnStrokeRef.current = false;
    strokePointsRef.current = 0;
    setHasSignature(false);
    onSave('');
  };

  const isMissingError = showError && required && !hasSignature;

  return (
    <div
      className={`bg-white dark:bg-slate-900 rounded-xl border p-4 shadow-sm transition-colors ${
        isMissingError
          ? 'border-rose-400 dark:border-rose-500 ring-2 ring-rose-500/20'
          : 'border-slate-200 dark:border-slate-700/80'
      }`}
    >
      <div className="flex items-center justify-between mb-2.5">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-block text-[11px] font-bold tracking-wide text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15 border border-sky-200/70 dark:border-sky-500/30 px-2.5 py-0.5 rounded-full">
              {label}
            </span>
            {required && !hasSignature && (
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  isMissingError
                    ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-500/40'
                    : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                }`}
              >
                Obligatoria
              </span>
            )}
          </div>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1.5 uppercase">
            {funcionarioNombre ? funcionarioNombre.toLocaleUpperCase('es-CL') : "Seleccionar funcionario"}
          </p>
          <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
            RUT: {funcionarioRut || "S/I"}
          </p>
        </div>
        {!disabled && (
          <button
            type="button"
            onClick={clear}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 transition-colors px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-500/15 border border-slate-200 dark:border-slate-700"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {isRemoteUrl ? "Reemplazar" : "Limpiar"}
          </button>
        )}
      </div>

      {/* Lienzo de firma oficial: siempre fondo blanco puro con tinta oscura para nitidez en PDF de Acreditación */}
      <div
        className={`relative border-2 border-dashed rounded-lg bg-white overflow-hidden h-32 shadow-inner ${
          isMissingError
            ? 'border-rose-400 dark:border-rose-500'
            : 'border-slate-300 dark:border-slate-600'
        }`}
      >
        {isRemoteUrl && savedSignature ? (
          <img
            src={savedSignature}
            alt={label}
            className="w-full h-full object-contain p-2 pointer-events-none select-none"
          />
        ) : (
          <canvas
            ref={canvasRef}
            onMouseDown={startDrawing}
            onMouseMove={draw}
            onMouseUp={stopDrawing}
            onMouseLeave={stopDrawing}
            onTouchStart={startDrawing}
            onTouchMove={draw}
            onTouchEnd={stopDrawing}
            className={`w-full h-full sig-canvas ${disabled ? 'cursor-not-allowed opacity-80' : 'cursor-crosshair'}`}
          />
        )}
        {!hasSignature && !disabled && (
          <div
            className={`absolute inset-0 flex items-center justify-center pointer-events-none gap-2 ${
              isMissingError ? 'text-rose-500' : 'text-slate-400'
            }`}
          >
            <PenLine className="w-4 h-4" />
            <span className="text-xs font-medium">
              {isMissingError
                ? "Firma obligatoria: dibuje aquí con dedo o mouse"
                : "Dibujar firma digital con dedo o mouse"}
            </span>
          </div>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 gap-2">
        <span>Hoja oficial blanca para PDF • Hospital de Villarrica</span>
        {hasSignature ? (
          <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
            <Check className="w-3.5 h-3.5" /> Firma registrada
          </span>
        ) : isMissingError ? (
          <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400 font-semibold">
            <AlertCircle className="w-3.5 h-3.5" /> Firma faltante
          </span>
        ) : null}
      </div>
    </div>
  );
};
