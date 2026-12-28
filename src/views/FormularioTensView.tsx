import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Ambulancia, ChecklistTens, TurnoEntrega, Novedad, TipoTurno } from '../types';
import {
  getAmbulancias,
  getTurnos,
  findMatchingOpenTurno,
  getLocalDateKey,
  saveTurno,
  updateTurnoParcial,
  saveNovedad,
  uploadSignature,
  getUsuarios,
} from '../firebase/firestoreService';
import { SignaturePad } from '../components/SignaturePad';
import { ShiftSelector } from '../components/ShiftSelector';
import { isoToLocalDateTimeInput, localDateTimeInputToIso } from '../utils/shiftUtils';
import { formatProperName, toUpperNameInput } from '../utils/authUtils';
import {
  HeartPulse,
  CheckCircle,
  AlertCircle,
  ShieldCheck,
  Check,
  Activity,
  Layers,
  X,
  Clock,
  Calendar,
  Trash2,
  Link2,
} from 'lucide-react';

export interface FormularioTensViewProps {
  turnoAEditar?: TurnoEntrega;
  onSaved?: (message: string) => void;
  onCancel?: () => void;
  onRequestDelete?: () => void;
}

const DEFAULT_CHECKLIST_TENS: ChecklistTens = {
  camillaSujecionSuperior: 'Operativo',
  camillaSujecionInferior: 'Operativo',
  camillaAnclajePiso: 'Operativo',
  cinturonAsientoCabecera: 'Operativo',
  cinturonAsientosLaterales: 'Operativo',
  sillaRuedasAnclaje: 'Operativo',
  incubadoraAnclaje: 'No Aplica',
  fijacionBombaInfusion: 'Operativo',
  fijacionDesfibrilador: 'Operativo',
  fijacionMonitorSignos: 'Operativo',
  fijacionBombaAspiracion: 'Operativo',
  gavetasAlmacenamiento: 'Operativo',
  cabinaLimpiaDesinfectada: true,
  oxigenoCilindroLleno: true,
};

export const FormularioTensView: React.FC<FormularioTensViewProps> = ({
  turnoAEditar,
  onSaved,
  onCancel,
  onRequestDelete,
}) => {
  const isEditMode = Boolean(turnoAEditar);
  const { currentUser } = useAuth();
  const [ambulancias, setAmbulancias] = useState<Ambulancia[]>([]);
  const [tensList, setTensList] = useState<{ rut: string; nombre: string }[]>([]);
  const [selectedPatente, setSelectedPatente] = useState(turnoAEditar?.patente || '');
  const [fechaEntrega, setFechaEntrega] = useState<string>(() =>
    isoToLocalDateTimeInput(turnoAEditar?.fecha)
  );
  const [turnoTipo, setTurnoTipo] = useState<TipoTurno>(
    turnoAEditar?.turnoTipo || 'Día (08:00 - 20:00)'
  );
  const [turnosAbiertos, setTurnosAbiertos] = useState<TurnoEntrega[]>([]);
  const [turnoSeleccionadoId, setTurnoSeleccionadoId] = useState<string>(
    turnoAEditar ? turnoAEditar.id : 'nuevo'
  );

  // TENS Saliente y Entrante
  const [nombreSaliente, setNombreSaliente] = useState(
    formatProperName(turnoAEditar ? turnoAEditar.tensSaliente?.nombre : currentUser?.nombre)
  );
  const [rutSaliente, setRutSaliente] = useState(
    turnoAEditar ? turnoAEditar.tensSaliente?.rut || '' : currentUser?.rut || ''
  );
  const [firmaSaliente, setFirmaSaliente] = useState(
    turnoAEditar?.tensSaliente?.firmaDataUrl || turnoAEditar?.tensSaliente?.firmaUrl || ''
  );
  const [obsSaliente, setObsSaliente] = useState(turnoAEditar?.observacionesTensSaliente || '');

  const [nombreEntrante, setNombreEntrante] = useState(
    formatProperName(turnoAEditar?.tensEntrante?.nombre)
  );
  const [rutEntrante, setRutEntrante] = useState(turnoAEditar?.tensEntrante?.rut || '');
  const [firmaEntrante, setFirmaEntrante] = useState(
    turnoAEditar?.tensEntrante?.firmaDataUrl || turnoAEditar?.tensEntrante?.firmaUrl || ''
  );
  const [obsEntrante, setObsEntrante] = useState(turnoAEditar?.observacionesTensEntrante || '');

  // Checklist Cabina Sanitaria (Fijaciones y Equipamiento)
  const [checklist, setChecklist] = useState<ChecklistTens>(() =>
    turnoAEditar?.checklistTens
      ? { ...DEFAULT_CHECKLIST_TENS, ...turnoAEditar.checklistTens }
      : { ...DEFAULT_CHECKLIST_TENS }
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [triedSubmit, setTriedSubmit] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const firmasCompletas = Boolean(firmaSaliente && firmaEntrante);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const ambs = await getAmbulancias();
    setAmbulancias(ambs);
    if (!turnoAEditar && ambs.length > 0 && !selectedPatente) {
      setSelectedPatente(ambs[0].patente);
    }
    const t = await getTurnos();
    const pendientes = t.filter(x => x.estado === 'pendiente_tens' || !x.tensSaliente);
    setTurnosAbiertos(pendientes);

    const users = await getUsuarios();
    const list = users
      .filter(u => u.rol === 'tens' && u.activo && !u.eliminado)
      .map(u => ({ rut: u.rut, nombre: formatProperName(u.nombre) }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    setTensList(list);
  };

  const handleSalienteSelect = (nombre: string) => {
    setNombreSaliente(nombre);
    const found = tensList.find(t => t.nombre === nombre);
    if (found) setRutSaliente(found.rut);
  };

  const handleEntranteSelect = (nombre: string) => {
    setNombreEntrante(nombre);
    const found = tensList.find(t => t.nombre === nombre);
    if (found) setRutEntrante(found.rut);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTriedSubmit(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!selectedPatente) {
      setErrorMessage("Debe seleccionar la ambulancia a inspeccionar.");
      return;
    }

    if (!nombreSaliente || !nombreEntrante) {
      setErrorMessage("Debe seleccionar tanto al TENS saliente como al entrante.");
      return;
    }

    if (!firmaSaliente || !firmaEntrante) {
      if (!firmaSaliente && !firmaEntrante) {
        setErrorMessage("No se puede registrar el documento sin firmas: son obligatorias las firmas digitales del TENS Saliente y del TENS Entrante.");
      } else if (!firmaSaliente) {
        setErrorMessage("No se puede registrar el documento: falta la firma digital obligatoria del TENS Saliente.");
      } else {
        setErrorMessage("No se puede registrar el documento: falta la firma digital obligatoria del TENS Entrante.");
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date().toISOString();
      const fechaIso = localDateTimeInputToIso(fechaEntrega);

      // Si no se seleccionó manualmente un turno pendiente, buscar coincidencia automática
      // por misma patente + mismo día calendario + mismo tipo de turno.
      let turnoExistente: TurnoEntrega | null =
        !turnoAEditar && turnoSeleccionadoId !== 'nuevo'
          ? turnosAbiertos.find(t => t.id === turnoSeleccionadoId) || null
          : null;
      let autoLinked = false;

      if (!turnoAEditar && !turnoExistente) {
        const match = await findMatchingOpenTurno({
          patente: selectedPatente,
          fechaIso,
          turnoTipo,
          roleToFill: 'tens',
        });
        if (match) {
          turnoExistente = match;
          autoLinked = true;
        }
      }

      const folio = turnoAEditar
        ? turnoAEditar.codigoFolio
        : turnoExistente
        ? turnoExistente.codigoFolio
        : `ENT-TENS-${Date.now().toString().slice(-8)}`;

      // Upload only newly drawn base64 signatures; preserve existing remote URLs untouched
      let urlSaliente = turnoAEditar?.tensSaliente?.firmaUrl || '';
      let dataUrlSaliente = turnoAEditar?.tensSaliente?.firmaDataUrl;
      if (firmaSaliente.startsWith('data:image/')) {
        urlSaliente = await uploadSignature(folio, 'tens_saliente', firmaSaliente);
        dataUrlSaliente = firmaSaliente;
      } else if (!firmaSaliente) {
        urlSaliente = '';
        dataUrlSaliente = undefined;
      } else if (firmaSaliente.startsWith('http')) {
        urlSaliente = firmaSaliente;
      }

      let urlEntrante = turnoAEditar?.tensEntrante?.firmaUrl || '';
      let dataUrlEntrante = turnoAEditar?.tensEntrante?.firmaDataUrl;
      if (firmaEntrante.startsWith('data:image/')) {
        urlEntrante = await uploadSignature(folio, 'tens_entrante', firmaEntrante);
        dataUrlEntrante = firmaEntrante;
      } else if (!firmaEntrante) {
        urlEntrante = '';
        dataUrlEntrante = undefined;
      } else if (firmaEntrante.startsWith('http')) {
        urlEntrante = firmaEntrante;
      }

      // ─── MODO EDICIÓN / COMPLETACIÓN DESDE AUDITORÍA ───
      if (turnoAEditar) {
        const updates: Partial<TurnoEntrega> = {
          patente: selectedPatente,
          fecha: fechaIso,
          turnoTipo,
          tensSaliente: {
            nombre: nombreSaliente.trim(),
            rut: rutSaliente || turnoAEditar.tensSaliente?.rut || '',
            firmaUrl: urlSaliente,
            ...(dataUrlSaliente ? { firmaDataUrl: dataUrlSaliente } : {}),
            fechaHora: turnoAEditar.tensSaliente?.fechaHora || fechaIso,
          },
          tensEntrante: {
            nombre: nombreEntrante.trim(),
            rut: rutEntrante || turnoAEditar.tensEntrante?.rut || '',
            firmaUrl: urlEntrante,
            ...(dataUrlEntrante ? { firmaDataUrl: dataUrlEntrante } : {}),
            fechaHora: turnoAEditar.tensEntrante?.fechaHora || fechaIso,
          },
          observacionesTensSaliente: obsSaliente.trim(),
          observacionesTensEntrante: obsEntrante.trim(),
          checklistTens: checklist,
          estado: turnoAEditar.conductorSaliente
            ? turnoAEditar.estado === 'con_novedades'
              ? 'con_novedades'
              : 'completo'
            : 'pendiente_conductor',
          actualizadoEn: now,
        };

        await updateTurnoParcial(turnoAEditar.id, updates);
        setTriedSubmit(false);
        const msg = `Documento de TENS (${folio}) actualizado correctamente.`;
        if (onSaved) {
          onSaved(msg);
        } else {
          setSuccessMessage(msg);
        }
        return;
      }

      // ─── MODO NUEVO REGISTRO / VINCULACIÓN ───
      const novedades: Novedad[] = [];

      if (
        checklist.camillaSujecionSuperior === 'No Operativo' ||
        checklist.camillaSujecionInferior === 'No Operativo' ||
        checklist.camillaAnclajePiso === 'No Operativo'
      ) {
        novedades.push({
          id: `nov-tens-${Date.now()}-1`,
          turnoId: folio,
          folioTurno: folio,
          patente: selectedPatente,
          tipoOrigen: 'tens',
          categoria: 'cabina_sanitaria',
          itemAfectado: 'Sistema de Sujeción / Anclaje de Camilla',
          descripcion: 'Falla detectada en sujeción de paciente o anclaje de camilla al piso de la cabina sanitaria.',
          criticidad: 'critica',
          estado: 'pendiente',
          reportadoPor: nombreSaliente,
          reportadoEn: now,
          asignadoA: 'calidad'
        });
      }

      if (checklist.fijacionDesfibrilador === 'No Operativo' || checklist.fijacionMonitorSignos === 'No Operativo') {
        novedades.push({
          id: `nov-tens-${Date.now()}-2`,
          turnoId: folio,
          folioTurno: folio,
          patente: selectedPatente,
          tipoOrigen: 'tens',
          categoria: 'equipamiento_biomedico',
          itemAfectado: 'Fijación Desfibrilador / Monitor Cardiaco',
          descripcion: 'Soporte o anclaje de desfibrilador/monitor suelto o no operativo en cabina sanitaria.',
          criticidad: 'alta',
          estado: 'pendiente',
          reportadoPor: nombreSaliente,
          reportadoEn: now,
          asignadoA: 'calidad'
        });
      }

      if (checklist.fijacionBombaAspiracion === 'No Operativo' || checklist.fijacionBombaInfusion === 'No Operativo') {
        novedades.push({
          id: `nov-tens-${Date.now()}-3`,
          turnoId: folio,
          folioTurno: folio,
          patente: selectedPatente,
          tipoOrigen: 'tens',
          categoria: 'equipamiento_biomedico',
          itemAfectado: 'Fijación Bomba de Aspiración / Infusión',
          descripcion: 'Sistema de fijación de bombas biomédicas presenta anomalía.',
          criticidad: 'media',
          estado: 'pendiente',
          reportadoPor: nombreSaliente,
          reportadoEn: now,
          asignadoA: 'calidad'
        });
      }

      for (const nov of novedades) {
        await saveNovedad(nov);
      }

      let turnoAGuardar: TurnoEntrega;

      if (turnoExistente) {
        turnoAGuardar = {
          ...turnoExistente,
          turnoTipo: turnoTipo,
          tensSaliente: {
            nombre: nombreSaliente,
            rut: rutSaliente,
            firmaUrl: urlSaliente,
            firmaDataUrl: firmaSaliente,
            fechaHora: fechaIso
          },
          tensEntrante: {
            nombre: nombreEntrante,
            rut: rutEntrante,
            firmaUrl: urlEntrante,
            firmaDataUrl: firmaEntrante,
            fechaHora: fechaIso
          },
          observacionesTensSaliente: obsSaliente,
          observacionesTensEntrante: obsEntrante,
          checklistTens: checklist,
          estado:
            novedades.length > 0 || turnoExistente.estado === 'con_novedades'
              ? 'con_novedades'
              : 'completo',
          actualizadoEn: now
        };
      } else {
        turnoAGuardar = {
          id: folio,
          codigoFolio: folio,
          patente: selectedPatente,
          fecha: fechaIso,
          turnoTipo: turnoTipo,
          kilometraje: 0,
          estado: novedades.length > 0 ? 'con_novedades' : 'pendiente_conductor',
          tensSaliente: {
            nombre: nombreSaliente,
            rut: rutSaliente,
            firmaUrl: urlSaliente,
            firmaDataUrl: firmaSaliente,
            fechaHora: fechaIso
          },
          tensEntrante: {
            nombre: nombreEntrante,
            rut: rutEntrante,
            firmaUrl: urlEntrante,
            firmaDataUrl: firmaEntrante,
            fechaHora: fechaIso
          },
          observacionesTensSaliente: obsSaliente,
          observacionesTensEntrante: obsEntrante,
          checklistTens: checklist,
          creadoEn: now,
          actualizadoEn: now,
          creadoPor: currentUser?.nombre || nombreSaliente
        };
      }

      await saveTurno(turnoAGuardar);
      setTriedSubmit(false);
      if (autoLinked && turnoExistente) {
        const conductorNombre = formatProperName(turnoExistente.conductorSaliente?.nombre) || 'CONDUCTOR';
        setSuccessMessage(
          `Vinculación automática completada: su entrega de TENS se unió con el registro de Conductor de ${conductorNombre} (${selectedPatente} • ${turnoTipo}) como turno completo.`
        );
      } else if (turnoExistente) {
        setSuccessMessage(
          `Entrega de TENS vinculada al turno de ${selectedPatente} (${turnoTipo}). Registro completado para acreditación.`
        );
      } else {
        setSuccessMessage(
          `Checklist de Cabina Sanitaria ${folio} (${turnoTipo}) guardado exitosamente. Se integró a la acreditación de Calidad.`
        );
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });

      setFirmaSaliente('');
      setFirmaEntrante('');
      setObsSaliente('');
      setObsEntrante('');
      setTurnoSeleccionadoId('nuevo');
      setFechaEntrega(isoToLocalDateTimeInput());
      loadData();
    } catch (err: any) {
      setErrorMessage(err.message || "Error al registrar la entrega de TENS.");
      if (!isEditMode) window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const statusTone = (val: string) =>
    val === 'No Operativo'
      ? 'border-rose-400 dark:border-rose-500/70 bg-rose-50/70 dark:bg-rose-500/15 text-rose-800 dark:text-rose-200'
      : '';

  const selectBoxClass =
    'w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500';

  const patenteNotInList = selectedPatente && !ambulancias.some(a => a.patente === selectedPatente);
  const salienteNotInList = nombreSaliente && !tensList.some(t => t.nombre === nombreSaliente);
  const entranteNotInList = nombreEntrante && !tensList.some(t => t.nombre === nombreEntrante);

  const formatTurnoPendienteLabel = (t: TurnoEntrega) => {
    const amb = ambulancias.find(a => a.patente === t.patente);
    const vehiculoDesc = amb?.nombreMovil ? `${t.patente} — ${amb.nombreMovil}` : t.patente;
    const nombreResponsable =
      formatProperName(t.conductorSaliente?.nombre || t.tensSaliente?.nombre) || 'SIN RESPONSABLE';
    const fechaTxt = new Date(t.fecha).toLocaleDateString('es-CL');
    return `${vehiculoDesc} • ${nombreResponsable} • ${fechaTxt} • ${t.turnoTipo}`;
  };

  const autoMatchPreview =
    !isEditMode && turnoSeleccionadoId === 'nuevo' && selectedPatente && fechaEntrega
      ? turnosAbiertos.find(
          (t) =>
            t.patente.trim().toUpperCase() === selectedPatente.trim().toUpperCase() &&
            t.turnoTipo === turnoTipo &&
            getLocalDateKey(t.fecha) === getLocalDateKey(localDateTimeInputToIso(fechaEntrega))
        ) || null
      : null;

  return (
    <div className={isEditMode ? "space-y-5" : "max-w-5xl mx-auto space-y-6 pb-12"}>
      {/* Banner */}
      <div className="bg-gradient-to-r from-teal-800 via-teal-900 to-slate-900 dark:from-teal-950 dark:via-slate-900 dark:to-slate-950 rounded-2xl p-5 sm:p-6 text-white shadow-lg border border-teal-700/30 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-400/20 text-teal-200 text-xs font-semibold border border-teal-400/20">
              <HeartPulse className="w-3.5 h-3.5" />
              {isEditMode ? 'Edición / Completación desde Auditoría' : 'Módulo Cabina Sanitaria TENS'}
            </span>
            {turnoAEditar && (
              <span className="px-2.5 py-1 rounded-full bg-white/10 text-white text-xs font-mono font-bold border border-white/15">
                Folio: {turnoAEditar.codigoFolio}
              </span>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Entrega y Recepción Cabina Sanitaria (TENS)
          </h2>
          <p className="text-xs sm:text-sm text-teal-100/80 mt-1">
            Pauta Oficial de Fijaciones, Equipamiento Biomédico y Trazabilidad Horaria
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold">
            <Clock className="w-4 h-4 text-teal-300" />
            <span className="font-mono tabular-nums">{turnoTipo}</span>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Cerrar formulario"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors border border-white/15"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Notificaciones */}
      {successMessage && (
        <div className={isEditMode ? "p-4 rounded-xl bg-emerald-600 text-white flex items-center justify-between gap-3" : "fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-xl w-[92%]"}>
          <div className={isEditMode ? "flex items-center gap-3 flex-1" : "p-4 rounded-2xl bg-emerald-600 dark:bg-emerald-700 text-white shadow-2xl border border-emerald-400/50 flex items-center justify-between gap-3"}>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/15 rounded-xl">
                <CheckCircle className="w-5 h-5 text-white flex-shrink-0" />
              </div>
              <div>
                <p className="text-[11px] uppercase font-bold tracking-wider text-emerald-100">
                  Entrega TENS Registrada
                </p>
                <p className="text-sm font-semibold text-white leading-tight">{successMessage}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSuccessMessage(null)}
              aria-label="Cerrar notificación"
              className="p-1.5 hover:bg-white/20 rounded-lg text-emerald-100 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className={isEditMode ? "p-4 rounded-xl bg-rose-600 text-white flex items-center justify-between gap-3" : "fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-xl w-[92%]"}>
          <div className={isEditMode ? "flex items-center gap-3 flex-1" : "p-4 rounded-2xl bg-rose-600 dark:bg-rose-700 text-white shadow-2xl border border-rose-400/50 flex items-center justify-between gap-3"}>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/15 rounded-xl">
                <AlertCircle className="w-5 h-5 text-white flex-shrink-0" />
              </div>
              <div>
                <p className="text-[11px] uppercase font-bold tracking-wider text-rose-100">
                  Atención requerida
                </p>
                <p className="text-sm font-semibold text-white leading-tight">{errorMessage}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label="Cerrar notificación"
              className="p-1.5 hover:bg-white/20 rounded-lg text-rose-100 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 1. Ambulancia, Fecha, Vinculación y Turno */}
        <section className="clinical-card rounded-2xl p-6 space-y-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Layers className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            1. Ambulancia, Fecha y Tipo de Turno
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Fecha y Hora de Entrega de Turno</span>
              </label>
              <input
                type="datetime-local"
                required
                value={fechaEntrega}
                onChange={e => setFechaEntrega(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-teal-500 text-sm font-mono font-bold tabular-nums bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Placa Patente
              </label>
              <select
                value={selectedPatente}
                onChange={e => setSelectedPatente(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-teal-500 text-sm font-bold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {patenteNotInList && (
                  <option value={selectedPatente}>{selectedPatente} (Registrado en Turno)</option>
                )}
                {ambulancias.map(a => (
                  <option key={a.patente} value={a.patente}>
                    {a.patente} — {a.nombreMovil}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!isEditMode && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Vincular a Entrega de Turno Pendiente (Opcional)
              </label>
              <select
                value={turnoSeleccionadoId}
                onChange={e => {
                  setTurnoSeleccionadoId(e.target.value);
                  const sel = turnosAbiertos.find(x => x.id === e.target.value);
                  if (sel) {
                    setSelectedPatente(sel.patente);
                    setTurnoTipo(sel.turnoTipo);
                    setFechaEntrega(isoToLocalDateTimeInput(sel.fecha));
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-teal-500 text-sm font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="nuevo">+ Crear Nuevo Registro Independiente</option>
                {turnosAbiertos.map(t => (
                  <option key={t.id} value={t.id}>
                    {formatTurnoPendienteLabel(t)}
                  </option>
                ))}
              </select>
              {autoMatchPreview && (
                <div className="mt-2 flex items-start gap-2 px-3 py-2 rounded-xl bg-teal-50 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/30 text-teal-800 dark:text-teal-200 text-xs">
                  <Link2 className="w-4 h-4 text-teal-600 dark:text-teal-400 flex-shrink-0 mt-0.5" />
                  <span>
                    <strong>Vinculación automática lista:</strong> al guardar se unirá con el registro de Conductor de{' '}
                    <strong>{formatProperName(autoMatchPreview.conductorSaliente?.nombre) || 'CONDUCTOR'}</strong> (mismo móvil, día y turno) como registro completo.
                  </span>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Tipo de Turno (Trazabilidad Horaria)
            </label>
            <ShiftSelector value={turnoTipo} onChange={setTurnoTipo} />
          </div>
        </section>

        {/* 2. Lista de Chequeo de Fijaciones */}
        <section className="clinical-card rounded-2xl p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-4">
            <ShieldCheck className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            2. Lista de Chequeo de Fijaciones
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Camilla */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-3">
              <h4 className="text-xs font-bold text-teal-800 dark:text-teal-300">
                Sujeciones y Anclaje de Camilla
              </h4>

              <div className="space-y-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <div className="flex items-center justify-between gap-2">
                  <span>Sistema Sujeción Superior:</span>
                  <select
                    value={checklist.camillaSujecionSuperior}
                    onChange={e => setChecklist({ ...checklist, camillaSujecionSuperior: e.target.value as any })}
                    className={`px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${statusTone(checklist.camillaSujecionSuperior)}`}
                  >
                    <option value="Operativo">Operativo</option>
                    <option value="No Operativo">No Operativo</option>
                  </select>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span>Sistema Sujeción Inferior:</span>
                  <select
                    value={checklist.camillaSujecionInferior}
                    onChange={e => setChecklist({ ...checklist, camillaSujecionInferior: e.target.value as any })}
                    className={`px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${statusTone(checklist.camillaSujecionInferior)}`}
                  >
                    <option value="Operativo">Operativo</option>
                    <option value="No Operativo">No Operativo</option>
                  </select>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span>Anclaje de Camilla a Piso:</span>
                  <select
                    value={checklist.camillaAnclajePiso}
                    onChange={e => setChecklist({ ...checklist, camillaAnclajePiso: e.target.value as any })}
                    className={`px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${statusTone(checklist.camillaAnclajePiso)}`}
                  >
                    <option value="Operativo">Operativo</option>
                    <option value="No Operativo">No Operativo</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Asientos y Cinturones */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-3">
              <h4 className="text-xs font-bold text-teal-800 dark:text-teal-300">
                Cinturones de Seguridad Interior
              </h4>

              <div className="space-y-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <div className="flex items-center justify-between gap-2">
                  <span>Asiento Cabecera Sanitaria:</span>
                  <select
                    value={checklist.cinturonAsientoCabecera}
                    onChange={e => setChecklist({ ...checklist, cinturonAsientoCabecera: e.target.value as any })}
                    className={`px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${statusTone(checklist.cinturonAsientoCabecera)}`}
                  >
                    <option value="Operativo">Operativo</option>
                    <option value="No Operativo">No Operativo</option>
                  </select>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span>Asientos Laterales Acompañante:</span>
                  <select
                    value={checklist.cinturonAsientosLaterales}
                    onChange={e => setChecklist({ ...checklist, cinturonAsientosLaterales: e.target.value as any })}
                    className={`px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${statusTone(checklist.cinturonAsientosLaterales)}`}
                  >
                    <option value="Operativo">Operativo</option>
                    <option value="No Operativo">No Operativo</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Sistemas de Fijación de Equipos Médicos Críticos */}
        <section className="clinical-card rounded-2xl p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-4">
            <Activity className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            3. Sistemas de Fijación de Equipos Médicos Críticos
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { key: 'fijacionDesfibrilador', label: 'Desfibrilador' },
              { key: 'fijacionMonitorSignos', label: 'Monitor Multiparámetro' },
              { key: 'fijacionBombaInfusion', label: 'Bomba de Infusión' },
              { key: 'fijacionBombaAspiracion', label: 'Bomba de Aspiración' },
            ].map((item) => {
              const val = (checklist as any)[item.key] as string;
              return (
                <div key={item.key} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40">
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">{item.label}</span>
                  <select
                    value={val}
                    onChange={e => setChecklist({ ...checklist, [item.key]: e.target.value as any })}
                    className={`${selectBoxClass} ${statusTone(val)}`}
                  >
                    <option value="Operativo">Operativo</option>
                    <option value="No Operativo">No Operativo</option>
                    <option value="No Aplica">No Aplica</option>
                  </select>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mt-4">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Anclaje Silla de Ruedas</span>
              <select
                value={checklist.sillaRuedasAnclaje}
                onChange={e => setChecklist({ ...checklist, sillaRuedasAnclaje: e.target.value as any })}
                className={`${selectBoxClass} ${statusTone(checklist.sillaRuedasAnclaje)}`}
              >
                <option value="Operativo">Operativo</option>
                <option value="No Operativo">No Operativo</option>
                <option value="No Aplica">No Aplica</option>
              </select>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Anclaje Incubadora</span>
              <select
                value={checklist.incubadoraAnclaje}
                onChange={e => setChecklist({ ...checklist, incubadoraAnclaje: e.target.value as any })}
                className={`${selectBoxClass} ${statusTone(checklist.incubadoraAnclaje)}`}
              >
                <option value="No Aplica">No Aplica</option>
                <option value="Operativo">Operativo</option>
                <option value="No Operativo">No Operativo</option>
              </select>
            </div>

            <label className="flex items-center gap-2.5 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-100/70 dark:hover:bg-slate-800 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={checklist.cabinaLimpiaDesinfectada}
                onChange={e => setChecklist({ ...checklist, cabinaLimpiaDesinfectada: e.target.checked })}
                className="w-4 h-4 accent-teal-600 rounded"
              />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Cabina Limpia y Desinfectada</span>
            </label>

            <label className="flex items-center gap-2.5 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-100/70 dark:hover:bg-slate-800 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={checklist.oxigenoCilindroLleno}
                onChange={e => setChecklist({ ...checklist, oxigenoCilindroLleno: e.target.checked })}
                className="w-4 h-4 accent-teal-600 rounded"
              />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Cilindro Oxígeno Conforme</span>
            </label>
          </div>
        </section>

        {/* 4. Firmas Digitales TENS */}
        <section className="clinical-card rounded-2xl p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-4">
            <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            4. Firmas Digitales de Entrega y Recepción (TENS)
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* TENS Saliente */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  TENS que Entrega (Saliente)
                </label>
                <select
                  value={nombreSaliente}
                  onChange={e => handleSalienteSelect(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="">Seleccione TENS saliente...</option>
                  {salienteNotInList && (
                    <option value={nombreSaliente}>{nombreSaliente} {rutSaliente ? `(${rutSaliente})` : ''}</option>
                  )}
                  {tensList.map(t => (
                    <option key={t.rut} value={t.nombre}>
                      {t.nombre} ({t.rut})
                    </option>
                  ))}
                  {tensList.length === 0 && (
                    <option value="" disabled>No hay TENS registrados aún por Transporte</option>
                  )}
                </select>
                {tensList.length === 0 && (
                  <div className="mt-2 space-y-1.5 p-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl">
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">O ingrese nombre y RUT manualmente:</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Nombre completo TENS"
                        value={nombreSaliente}
                        onChange={e => setNombreSaliente(toUpperNameInput(e.target.value))}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs font-semibold uppercase"
                      />
                      <input
                        type="text"
                        placeholder="RUT (ej: 12.345.678-9)"
                        value={rutSaliente}
                        onChange={e => setRutSaliente(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Observaciones Cabina Saliente</label>
                <textarea
                  rows={2}
                  value={obsSaliente}
                  onChange={e => setObsSaliente(e.target.value)}
                  placeholder="Detalles de insumos, aseo o estado de equipos..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-xs"
                />
              </div>

              <SignaturePad
                label="Firma TENS Saliente"
                funcionarioNombre={nombreSaliente}
                funcionarioRut={rutSaliente}
                onSave={setFirmaSaliente}
                savedSignature={firmaSaliente}
                required
                showError={triedSubmit && !firmaSaliente}
              />
            </div>

            {/* TENS Entrante */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  TENS que Recibe (Entrante)
                </label>
                <select
                  value={nombreEntrante}
                  onChange={e => handleEntranteSelect(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="">Seleccione TENS entrante...</option>
                  {entranteNotInList && (
                    <option value={nombreEntrante}>{nombreEntrante} {rutEntrante ? `(${rutEntrante})` : ''}</option>
                  )}
                  {tensList.map(t => (
                    <option key={t.rut} value={t.nombre}>
                      {t.nombre} ({t.rut})
                    </option>
                  ))}
                  {tensList.length === 0 && (
                    <option value="" disabled>No hay TENS registrados aún por Transporte</option>
                  )}
                </select>
                {tensList.length === 0 && (
                  <div className="mt-2 space-y-1.5 p-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl">
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">O ingrese nombre y RUT manualmente:</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Nombre completo TENS"
                        value={nombreEntrante}
                        onChange={e => setNombreEntrante(toUpperNameInput(e.target.value))}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs font-semibold uppercase"
                      />
                      <input
                        type="text"
                        placeholder="RUT (ej: 12.345.678-9)"
                        value={rutEntrante}
                        onChange={e => setRutEntrante(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Observaciones Cabina Entrante</label>
                <textarea
                  rows={2}
                  value={obsEntrante}
                  onChange={e => setObsEntrante(e.target.value)}
                  placeholder="Conformidad de recepción de cabina sanitaria..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-xs"
                />
              </div>

              <SignaturePad
                label="Firma TENS Entrante"
                funcionarioNombre={nombreEntrante}
                funcionarioRut={rutEntrante}
                onSave={setFirmaEntrante}
                savedSignature={firmaEntrante}
                required
                showError={triedSubmit && !firmaEntrante}
              />
            </div>
          </div>
        </section>

        {/* Aviso de firmas obligatorias / error inline junto al botón de guardado */}
        {errorMessage ? (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/40 text-rose-700 dark:text-rose-200 flex items-center gap-2.5 text-xs font-semibold">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{errorMessage}</span>
          </div>
        ) : !firmasCompletas ? (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-200 flex items-center gap-2.5 text-xs font-medium">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Las firmas digitales del <strong>TENS Saliente</strong> y del <strong>TENS Entrante</strong> son obligatorias para registrar el documento.
            </span>
          </div>
        ) : null}

        {/* Submit Bar */}
        <div className="flex items-center justify-between gap-3 pt-2 flex-wrap">
          {isEditMode && onRequestDelete ? (
            <button
              type="button"
              onClick={onRequestDelete}
              className="flex items-center gap-1.5 px-4 py-3 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs font-bold transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Eliminar Registro / Turno</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-3 ml-auto">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-bold transition-colors"
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-2 px-7 py-3 bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 font-bold rounded-xl shadow-lg shadow-teal-600/20 transition-all text-sm disabled:opacity-50"
            >
              <Check className="w-5 h-5" />
              <span>
                {isSubmitting
                  ? "Guardando..."
                  : isEditMode
                  ? "Guardar Modificación TENS"
                  : "Guardar Entrega de Turno TENS"}
              </span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
