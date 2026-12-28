import React from 'react';
import { TipoTurno } from '../types';
import { SHIFT_OPTIONS } from '../utils/shiftUtils';
import { SunMedium, Sun, Moon, Check } from 'lucide-react';

interface ShiftSelectorProps {
  value: TipoTurno;
  onChange: (value: TipoTurno) => void;
  compact?: boolean;
}

export const ShiftSelector: React.FC<ShiftSelectorProps> = ({
  value,
  onChange,
  compact = false,
}) => {
  const renderIcon = (accent: 'amber' | 'sky' | 'indigo', active: boolean) => {
    const cls = `w-4 h-4 flex-shrink-0 ${
      active
        ? accent === 'amber'
          ? 'text-amber-600 dark:text-amber-300'
          : accent === 'sky'
          ? 'text-sky-600 dark:text-sky-300'
          : 'text-indigo-600 dark:text-indigo-300'
        : 'text-slate-400 dark:text-slate-500'
    }`;
    if (accent === 'amber') return <SunMedium className={cls} />;
    if (accent === 'sky') return <Sun className={cls} />;
    return <Moon className={cls} />;
  };

  return (
    <div
      role="radiogroup"
      aria-label="Seleccionar tipo de turno"
      className={`grid grid-cols-1 sm:grid-cols-3 ${compact ? 'gap-2' : 'gap-2.5'}`}
    >
      {SHIFT_OPTIONS.map((opt) => {
        const isActive = value === opt.value;
        const activeClasses =
          opt.accent === 'amber'
            ? 'border-amber-500 bg-amber-50/90 text-amber-950 ring-2 ring-amber-500/20 dark:border-amber-400/70 dark:bg-amber-500/15 dark:text-amber-100'
            : opt.accent === 'sky'
            ? 'border-sky-500 bg-sky-50/90 text-sky-950 ring-2 ring-sky-500/20 dark:border-sky-400/70 dark:bg-sky-500/15 dark:text-sky-100'
            : 'border-indigo-500 bg-indigo-50/90 text-indigo-950 ring-2 ring-indigo-500/20 dark:border-indigo-400/70 dark:bg-indigo-500/15 dark:text-indigo-100';

        const inactiveClasses =
          'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800/80';

        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => onChange(opt.value)}
            className={`relative text-left rounded-xl border transition-all duration-150 ${
              compact ? 'p-2.5' : 'p-3'
            } ${isActive ? activeClasses : inactiveClasses}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {renderIcon(opt.accent, isActive)}
                <span className="text-xs font-bold truncate">{opt.shortLabel}</span>
              </div>
              {isActive && (
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 ${
                    opt.accent === 'amber'
                      ? 'bg-amber-500 text-white'
                      : opt.accent === 'sky'
                      ? 'bg-sky-600 text-white'
                      : 'bg-indigo-600 text-white'
                  }`}
                >
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center justify-between gap-1">
              <span className="font-mono text-[11px] font-semibold tabular-nums opacity-90">
                {opt.schedule}
              </span>
              <span className="text-[10px] font-medium opacity-75">
                {opt.durationLabel}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
};
