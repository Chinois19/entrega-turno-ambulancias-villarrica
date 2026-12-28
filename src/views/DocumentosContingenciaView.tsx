import React, { useState } from 'react';
import {
  Download,
  Truck,
  HeartPulse,
  CheckCircle2,
  WifiOff,
  Info,
  Clock
} from 'lucide-react';
import { generarPdfContingenciaConductor, generarPdfContingenciaTens } from '../utils/contingenciaPdf';

export const DocumentosContingenciaView: React.FC = () => {
  const [downloadingConductor, setDownloadingConductor] = useState(false);
  const [downloadingTens, setDownloadingTens] = useState(false);

  const handleDownloadConductor = () => {
    setDownloadingConductor(true);
    try {
      generarPdfContingenciaConductor();
    } catch (e) {
      console.error(e);
    } finally {
      setTimeout(() => setDownloadingConductor(false), 800);
    }
  };

  const handleDownloadTens = () => {
    setDownloadingTens(true);
    try {
      generarPdfContingenciaTens();
    } catch (e) {
      console.error(e);
    } finally {
      setTimeout(() => setDownloadingTens(false), 800);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Banner Principal de Contingencia */}
      <div className="bg-gradient-to-r from-amber-700 via-orange-700 to-slate-900 dark:from-amber-900/90 dark:via-slate-900 dark:to-slate-950 rounded-2xl p-6 sm:p-7 text-white shadow-lg border border-amber-600/30 dark:border-slate-800 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/25 text-amber-200 text-xs font-bold mb-3 border border-amber-300/30">
              <WifiOff className="w-4 h-4 text-amber-300" />
              <span>Protocolo de Contingencia Operacional y Red Caída</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Documentos Oficiales de Contingencia
            </h1>
            <p className="text-sm text-amber-100/90 mt-2 max-w-2xl leading-relaxed">
              Descargue e imprima los formularios físicos ante indisponibilidad técnica o cortes de red informática.
              Incluyen registro horario para turnos Diurno (08:00 - 17:00), Día (08:00 - 20:00) y Noche (20:00 - 08:00).
            </p>
          </div>
        </div>
      </div>

      {/* Alerta Informativa del Flujo */}
      <div className="bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 rounded-2xl p-4 sm:p-5 flex items-start gap-3.5">
        <div className="p-2 rounded-xl bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 flex-shrink-0 mt-0.5">
          <Info className="w-5 h-5" />
        </div>
        <div className="text-xs text-sky-950 dark:text-sky-100 space-y-1">
          <h4 className="font-bold text-sm">Procedimiento ante Fallas de Conectividad:</h4>
          <p className="leading-relaxed text-sky-900 dark:text-sky-200/90">
            1. Imprima o mantenga copias de respaldo impresas en la central de ambulancias y box clínico.
          </p>
          <p className="leading-relaxed text-sky-900 dark:text-sky-200/90">
            2. El personal saliente y entrante completa la hora de registro, franja de turno y firma físicamente la pauta correspondiente.
          </p>
          <p className="leading-relaxed text-sky-900 dark:text-sky-200/90">
            3. Una vez restablecida la red, el <strong>Encargado de Transporte</strong> o personal asignado regulariza los datos en la plataforma.
          </p>
        </div>
      </div>

      {/* Tarjetas de Descarga de Formularios */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Tarjeta Conductor */}
        <div className="clinical-card rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                <Truck className="w-6 h-6" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                Pauta Mecánica
              </span>
            </div>

            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Formulario Contingencia: Conductores
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
              Código institucional: <strong className="font-mono text-slate-700 dark:text-slate-200">CONT-COND-01</strong> • Revisión Técnico-Mecánica
            </p>

            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-3 mb-6">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                <span>Turnos Diurno (08-17), Día (08-20), Noche (20-08) y hora de registro</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                <span>Niveles de fluidos (aceite, agua/refrigerante, frenos, combustible y Sistema AdBlue)</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                <span>Cinturones de seguridad, neumáticos, plumillas y luces de emergencia</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                <span>Permiso de circulación, revisión técnica, herramientas y prueba en ruta</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                <span>Espacio para observaciones mecánicas y firmas manuscritas</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadConductor}
            disabled={downloadingConductor}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold text-xs shadow-md shadow-emerald-600/20 transition-all"
          >
            <Download className="w-4 h-4" />
            <span>{downloadingConductor ? "Generando Formulario..." : "Descargar Formulario Conductor (PDF)"}</span>
          </button>
        </div>

        {/* Tarjeta TENS */}
        <div className="clinical-card rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-2xl bg-teal-100 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300 flex items-center justify-center">
                <HeartPulse className="w-6 h-6" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-500/15 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-500/30">
                Pauta Cabina Sanitaria
              </span>
            </div>

            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Formulario Contingencia: TENS
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
              Código institucional: <strong className="font-mono text-slate-700 dark:text-slate-200">CONT-TENS-02</strong> • Fijaciones y Equipamiento
            </p>

            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-3 mb-6">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 flex-shrink-0" />
                <span>Turnos Diurno (08-17), Día (08-20), Noche (20-08) y hora de registro</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 flex-shrink-0" />
                <span>Sujeción de camilla (correas superior/inferior y anclaje al piso)</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 flex-shrink-0" />
                <span>Cinturones de asientos cabina sanitaria y anclaje silla de ruedas</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 flex-shrink-0" />
                <span>Fijación de desfibrilador, monitor, bombas y control de oxígeno</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 flex-shrink-0" />
                <span>Espacio para novedades clínicas y firmas manuscritas</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadTens}
            disabled={downloadingTens}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 font-bold text-xs shadow-md shadow-teal-600/20 transition-all"
          >
            <Download className="w-4 h-4" />
            <span>{downloadingTens ? "Generando Formulario..." : "Descargar Formulario TENS (PDF)"}</span>
          </button>
        </div>
      </div>

      {/* Recordatorio de Regularización */}
      <div className="bg-slate-900 dark:bg-slate-900/90 text-slate-300 rounded-2xl p-5 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center flex-shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h5 className="font-bold text-white text-xs sm:text-sm">Regularización Oportuna en el Sistema</h5>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Una vez restablecida la red informática, los registros en papel deben ingresarse al sistema dentro del mismo turno laboral.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
