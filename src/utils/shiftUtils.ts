import { TipoTurno } from '../types';

export interface ShiftMetadata {
  value: TipoTurno;
  shortLabel: string;
  schedule: string;
  durationLabel: string;
  description: string;
  accent: 'amber' | 'sky' | 'indigo';
  /** Start hour in 24h decimal (e.g., 8 = 08:00) */
  startHour: number;
  /** End hour in 24h decimal (e.g., 17 = 17:00) */
  endHour: number;
}

export const SHIFT_OPTIONS: ShiftMetadata[] = [
  {
    value: 'Diurno (08:00 - 17:00)',
    shortLabel: 'Diurno',
    schedule: '08:00 - 17:00',
    durationLabel: 'Jornada 9h',
    description: 'Jornada administrativa / apoyo diurno',
    accent: 'amber',
    startHour: 8,
    endHour: 17,
  },
  {
    value: 'Día (08:00 - 20:00)',
    shortLabel: 'Turno Día',
    schedule: '08:00 - 20:00',
    durationLabel: 'Turno 12h',
    description: 'Turno largo diurno continuo',
    accent: 'sky',
    startHour: 8,
    endHour: 20,
  },
  {
    value: 'Noche (20:00 - 08:00)',
    shortLabel: 'Turno Noche',
    schedule: '20:00 - 08:00',
    durationLabel: 'Turno 12h',
    description: 'Turno nocturno continuo',
    accent: 'indigo',
    startHour: 20,
    endHour: 8,
  },
];

export function getShiftMetadata(turnoTipo?: string): ShiftMetadata {
  return (
    SHIFT_OPTIONS.find((s) => s.value === turnoTipo) || SHIFT_OPTIONS[1]
  );
}

export interface TrazabilidadHoraria {
  horaExacta: string;
  enHorario: boolean;
  estadoTexto: 'En horario' | 'Fuera de franja';
  detalle: string;
}

/**
 * Evaluates whether the handover timestamp matches the operational time window
 * of the selected shift (allowing a standard ±45 min handover buffer at start/end).
 */
export function evaluarTrazabilidadHoraria(
  fechaIso?: string,
  turnoTipo?: string
): TrazabilidadHoraria {
  if (!fechaIso) {
    return {
      horaExacta: '--:--',
      enHorario: true,
      estadoTexto: 'En horario',
      detalle: 'Sin marca horaria registrada',
    };
  }

  const d = new Date(fechaIso);
  if (Number.isNaN(d.getTime())) {
    return {
      horaExacta: '--:--',
      enHorario: true,
      estadoTexto: 'En horario',
      detalle: 'Fecha no válida',
    };
  }

  const mins = d.getHours() * 60 + d.getMinutes();
  const horaExacta = d.toLocaleTimeString('es-CL', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const buffer = 45; // 45 min handover tolerance

  if (turnoTipo === 'Diurno (08:00 - 17:00)') {
    const enHorario = mins >= 8 * 60 - buffer && mins <= 17 * 60 + buffer;
    return {
      horaExacta,
      enHorario,
      estadoTexto: enHorario ? 'En horario' : 'Fuera de franja',
      detalle: enHorario
        ? `Registrado a las ${horaExacta} hrs dentro de franja Diurna (08:00 - 17:00)`
        : `Registrado a las ${horaExacta} hrs (franja esperada Diurna: 08:00 - 17:00)`,
    };
  }

  if (turnoTipo === 'Noche (20:00 - 08:00)') {
    const enHorario = mins >= 20 * 60 - buffer || mins <= 8 * 60 + buffer;
    return {
      horaExacta,
      enHorario,
      estadoTexto: enHorario ? 'En horario' : 'Fuera de franja',
      detalle: enHorario
        ? `Registrado a las ${horaExacta} hrs dentro de franja Noche (20:00 - 08:00)`
        : `Registrado a las ${horaExacta} hrs (franja esperada Noche: 20:00 - 08:00)`,
    };
  }

  // Default: Día (08:00 - 20:00)
  const enHorario = mins >= 8 * 60 - buffer && mins <= 20 * 60 + buffer;
  return {
    horaExacta,
    enHorario,
    estadoTexto: enHorario ? 'En horario' : 'Fuera de franja',
    detalle: enHorario
      ? `Registrado a las ${horaExacta} hrs dentro de franja Día (08:00 - 20:00)`
      : `Registrado a las ${horaExacta} hrs (franja esperada Día: 08:00 - 20:00)`,
  };
}

export function getShiftBadgeClasses(turnoTipo?: string): string {
  if (turnoTipo === 'Diurno (08:00 - 17:00)') {
    return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30';
  }
  if (turnoTipo === 'Noche (20:00 - 08:00)') {
    return 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30';
  }
  return 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30';
}

/**
 * Formats an ISO string (or current time if omitted) into local YYYY-MM-DDTHH:mm
 * for HTML <input type="datetime-local"> without UTC timezone drift.
 */
export function isoToLocalDateTimeInput(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())}T${pad(safe.getHours())}:${pad(safe.getMinutes())}`;
}

/**
 * Converts a local YYYY-MM-DDTHH:mm string back to ISO string.
 */
export function localDateTimeInputToIso(localValue: string): string {
  if (!localValue) return new Date().toISOString();
  const d = new Date(localValue);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}
