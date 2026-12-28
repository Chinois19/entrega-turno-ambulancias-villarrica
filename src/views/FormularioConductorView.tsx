import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Ambulancia, ChecklistConductor, TurnoEntrega, Novedad, TipoTurno } from '../types';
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
  CheckCircle,
  FileText,
  Wrench,
  Gauge,
  Shield,
  ShieldCheck,
  Check,
  AlertCircle,
  Truck,
  X,
  Clock,
  Calendar,
  Trash2,
  Link2,
} from 'lucide-react';

export interface FormularioConductorViewProps {
  turnoAEditar?: TurnoEntrega;
  onSaved?: (message: string) => void;
  onCancel?: () => void;
  onRequestDelete?: () => void;
}

const DEFAULT_CHECKLIST_CONDUCTOR: ChecklistConductor = {
  cinturonConductor: 'Operativo',
  cinturonCopiloto: 'Operativo',
  permisoCirculacion: true,
  revisionTecnica: true,
  tarjetaCombustible: 'Si',
  bitacoraMovil: 'Si',
  nivelAceite: 'Normal',
  nivelAguaRefrigerante: 'Normal',
  nivelLiquidoFrenos: 'Normal',
  nivelLiquidoDireccion: 'Normal',
  nivelCombustible: 'Lleno',
  estadoAdBlue: 'Normal',
  estadoNeumaticos: 'Bueno',
  presionNeumaticos: true,
  estadoPlumillas: 'Bueno',
  limpiaparabrisasLuneta: true,
  exteriorLimpioSinDano: true,
  pastillasDiscosFrenos: 'Bueno',
  lucesBalizasSirena: 'Operativo',
  testigosTablero: 'Normal',
  sistemaCargaBaterias: 'Bueno',
  gataElevadora: true,
  juegoLlaves: true,
  juegoTriangulos: true,
  chalecoReflectante: true,
  ruedaRepuesto: true,
  pruebaRutaOk: true,
  lubricacionPuertasOk: true,
};

export const FormularioConductorView: React.FC<FormularioConductorViewProps> = ({
  turnoAEditar,
  onSaved,
  onCancel,
  onRequestDelete,
}) => {
  const isEditMode = Boolean(turnoAEditar);
  const { currentUser } = useAuth();
  const [ambulancias, setAmbulancias] = useState<Ambulancia[]>([]);
  const [conductores, setConductores] = useState<{ rut: string; nombre: string }[]>([]);
  const [turnosAbiertos, setTurnosAbiertos] = useState<TurnoEntrega[]>([]);
  const [turnoSeleccionadoId, setTurnoSeleccionadoId] = useState<string>(
    turnoAEditar ? turnoAEditar.id : 'nuevo'
  );
  const [selectedPatente, setSelectedPatente] = useState(turnoAEditar?.patente || '');
  const [kilometraje, setKilometraje] = useState<number>(turnoAEditar?.kilometraje || 0);
  const [fechaEntrega, setFechaEntrega] = useState<string>(() =>
    isoToLocalDateTimeInput(turnoAEditar?.fecha)
  );
  const [turnoTipo, setTurnoTipo] = useState<TipoTurno>(
    turnoAEditar?.turnoTipo || 'Día (08:00 - 20:00)'
  );

  // Conductor saliente y entrante
  const [rutSaliente, setRutSaliente] = useState(
    turnoAEditar ? turnoAEditar.conductorSaliente?.rut || '' : currentUser?.rut || ''
  );
  const [nombreSaliente, setNombreSaliente] = useState(
    formatProperName(turnoAEditar ? turnoAEditar.conductorSaliente?.nombre : currentUser?.nombre)
  );
  const [firmaSaliente, setFirmaSaliente] = useState(
    turnoAEditar?.conductorSaliente?.firmaDataUrl || turnoAEditar?.conductorSaliente?.firmaUrl || ''
  );
  const [obsSaliente, setObsSaliente] = useState(
    turnoAEditar?.observacionesConductorSaliente || ''
  );

  const [rutEntrante, setRutEntrante] = useState(turnoAEditar?.conductorEntrante?.rut || '');
  const [nombreEntrante, setNombreEntrante] = useState(
    formatProperName(turnoAEditar?.conductorEntrante?.nombre)
  );
  const [firmaEntrante, setFirmaEntrante] = useState(
    turnoAEditar?.conductorEntrante?.firmaDataUrl || turnoAEditar?.conductorEntrante?.firmaUrl || ''
  );
  const [obsEntrante, setObsEntrante] = useState(
    turnoAEditar?.observacionesConductorEntrante || ''
  );

  // Checklist Conductor
  const [checklist, setChecklist] = useState<ChecklistConductor>(() =>
    turnoAEditar?.checklistConductor
      ? { ...DEFAULT_CHECKLIST_CONDUCTOR, ...turnoAEditar.checklistConductor }
      : { ...DEFAULT_CHECKLIST_CONDUCTOR }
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
      setKilometraje(ambs[0].kilometrajeActual);
    }
    const t = await getTurnos();
    const pendientes = t.filter(x => x.estado === 'pendiente_conductor' || !x.conductorSaliente);
    setTurnosAbiertos(pendientes);

    const users = await getUsuarios();
    const condList = users
      .filter(u => u.rol === 'conductor' && u.activo && !u.eliminado)
      .map(u => ({ rut: u.rut, nombre: formatProperName(u.nombre) }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    setConductores(condList);
  };

  const handlePatenteChange = (pat: string) => {
    setSelectedPatente(pat);
    if (!isEditMode) {
      const amb = ambulancias.find(a => a.patente === pat);
      if (amb) {
        setKilometraje(amb.kilometrajeActual);
      }
    }
  };

  const handleSalienteSelect = (nombre: string) => {
    setNombreSaliente(nombre);
    const found = conductores.find(c => c.nombre === nombre);
    if (found) setRutSaliente(found.rut);
  };

  const handleEntranteSelect = (nombre: string) => {
    setNombreEntrante(nombre);
    const found = conductores.find(c => c.nombre === nombre);
    if (found) setRutEntrante(found.rut);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTriedSubmit(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!selectedPatente) {
      setErrorMessage("Debe seleccionar una ambulancia.");
      return;
    }

    if (!nombreSaliente || !nombreEntrante) {
      setErrorMessage("Debe indicar tanto el conductor saliente como el entrante.");
      return;
    }

    if (!firmaSaliente || !firmaEntrante) {
      if (!firmaSaliente && !firmaEntrante) {
        setErrorMessage("No se puede registrar el documento sin firmas: son obligatorias las firmas digitales del Conductor Saliente y del Conductor Entrante.");
      } else if (!firmaSaliente) {
        setErrorMessage("No se puede registrar el documento: falta la firma digital obligatoria del Conductor Saliente.");
      } else {
        setErrorMessage("No se puede registrar el documento: falta la firma digital obligatoria del Conductor Entrante.");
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
          roleToFill: 'conductor',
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
        : `ENT-COND-${Date.now().toString().slice(-8)}`;

      // Upload only newly drawn base64 signatures; preserve existing remote URLs untouched
      let urlSaliente = turnoAEditar?.conductorSaliente?.firmaUrl || '';
      let dataUrlSaliente = turnoAEditar?.conductorSaliente?.firmaDataUrl;
      if (firmaSaliente.startsWith('data:image/')) {
        urlSaliente = await uploadSignature(folio, 'conductor_saliente', firmaSaliente);
        dataUrlSaliente = firmaSaliente;
      } else if (!firmaSaliente) {
        urlSaliente = '';
        dataUrlSaliente = undefined;
      } else if (firmaSaliente.startsWith('http')) {
        urlSaliente = firmaSaliente;
      }

      let urlEntrante = turnoAEditar?.conductorEntrante?.firmaUrl || '';
      let dataUrlEntrante = turnoAEditar?.conductorEntrante?.firmaDataUrl;
      if (firmaEntrante.startsWith('data:image/')) {
        urlEntrante = await uploadSignature(folio, 'conductor_entrante', firmaEntrante);
        dataUrlEntrante = firmaEntrante;
      } else if (!firmaEntrante) {
        urlEntrante = '';
        dataUrlEntrante = undefined;
      } else if (firmaEntrante.startsWith('http')) {
        urlEntrante = firmaEntrante;
      }

      // ─── MODO EDICIÓN / REGULARIZACIÓN DESDE AUDITORÍA ───
      if (turnoAEditar) {
        const updates: Partial<TurnoEntrega> = {
          patente: selectedPatente,
          fecha: fechaIso,
          turnoTipo,
          kilometraje: Number(kilometraje),
          conductorSaliente: {
            nombre: nombreSaliente.trim(),
            rut: rutSaliente || turnoAEditar.conductorSaliente?.rut || '',
            firmaUrl: urlSaliente,
            ...(dataUrlSaliente ? { firmaDataUrl: dataUrlSaliente } : {}),
            fechaHora: turnoAEditar.conductorSaliente?.fechaHora || fechaIso,
          },
          conductorEntrante: {
            nombre: nombreEntrante.trim(),
            rut: rutEntrante || turnoAEditar.conductorEntrante?.rut || '',
            firmaUrl: urlEntrante,
            ...(dataUrlEntrante ? { firmaDataUrl: dataUrlEntrante } : {}),
            fechaHora: turnoAEditar.conductorEntrante?.fechaHora || fechaIso,
          },
          observacionesConductorSaliente: obsSaliente.trim(),
          observacionesConductorEntrante: obsEntrante.trim(),
          checklistConductor: checklist,
          estado: turnoAEditar.tensSaliente
            ? turnoAEditar.estado === 'con_novedades'
              ? 'con_novedades'
              : 'completo'
            : 'pendiente_tens',
          actualizadoEn: now,
        };

        await updateTurnoParcial(turnoAEditar.id, updates);
        setTriedSubmit(false);
        const msg = `Documento de Conductor (${folio}) actualizado correctamente.`;
        if (onSaved) {
          onSaved(msg);
        } else {
          setSuccessMessage(msg);
        }
        return;
      }

      // ─── MODO NUEVO REGISTRO ───
      const novedadesParaCrear: Novedad[] = [];

      if (checklist.cinturonConductor === 'No Operativo' || checklist.cinturonCopiloto === 'No Operativo') {
        novedadesParaCrear.push({
          id: `nov-${Date.now()}-cinturon`,
          turnoId: folio,
          folioTurno: folio,
          patente: selectedPatente,
          tipoOrigen: 'conductor',
          categoria: 'mecanica',
          itemAfectado: 'Cinturones de Seguridad Cabina Conductor',
          descripcion: `Cinturón no operativo: Conductor (${checklist.cinturonConductor}), Copiloto (${checklist.cinturonCopiloto}).`,
          criticidad: 'alta',
          estado: 'pendiente',
          reportadoPor: nombreSaliente,
          reportadoEn: now,
          asignadoA: 'transporte'
        });
      }

      if (checklist.nivelAceite === 'Critico' || checklist.nivelAceite === 'Bajo') {
        novedadesParaCrear.push({
          id: `nov-${Date.now()}-1`,
          turnoId: folio,
          folioTurno: folio,
          patente: selectedPatente,
          tipoOrigen: 'conductor',
          categoria: 'mecanica',
          itemAfectado: 'Nivel de Aceite de Motor',
          descripcion: `Nivel de aceite detectado en estado: ${checklist.nivelAceite}. Requiere inspección/relleno inmediato.`,
          criticidad: checklist.nivelAceite === 'Critico' ? 'critica' : 'media',
          estado: 'pendiente',
          reportadoPor: nombreSaliente,
          reportadoEn: now,
          asignadoA: 'transporte'
        });
      }

      if (checklist.estadoAdBlue === 'Critico' || checklist.estadoAdBlue === 'Bajo') {
        novedadesParaCrear.push({
          id: `nov-${Date.now()}-adblue`,
          turnoId: folio,
          folioTurno: folio,
          patente: selectedPatente,
          tipoOrigen: 'conductor',
          categoria: 'mecanica',
          itemAfectado: 'Sistema AdBlue',
          descripcion: `Nivel de AdBlue detectado en estado: ${checklist.estadoAdBlue}. Riesgo de bloqueo del motor diésel o falla en catalizador SCR. Requiere recarga.`,
          criticidad: checklist.estadoAdBlue === 'Critico' ? 'critica' : 'media',
          estado: 'pendiente',
          reportadoPor: nombreSaliente,
          reportadoEn: now,
          asignadoA: 'transporte'
        });
      }

      if (checklist.estadoNeumaticos === 'Malo') {
        novedadesParaCrear.push({
          id: `nov-${Date.now()}-2`,
          turnoId: folio,
          folioTurno: folio,
          patente: selectedPatente,
          tipoOrigen: 'conductor',
          categoria: 'mecanica',
          itemAfectado: 'Neumáticos',
          descripcion: 'Estado de neumáticos reportado en estado Malo. Riesgo en traslados de urgencia.',
          criticidad: 'alta',
          estado: 'pendiente',
          reportadoPor: nombreSaliente,
          reportadoEn: now,
          asignadoA: 'transporte'
        });
      }

      if (checklist.lucesBalizasSirena === 'No Operativo') {
        novedadesParaCrear.push({
          id: `nov-${Date.now()}-3`,
          turnoId: folio,
          folioTurno: folio,
          patente: selectedPatente,
          tipoOrigen: 'conductor',
          categoria: 'mecanica',
          itemAfectado: 'Luces de Emergencia / Balizas / Sirena',
          descripcion: 'Sistema de señales sonoras o luminosas no operativo.',
          criticidad: 'alta',
          estado: 'pendiente',
          reportadoPor: nombreSaliente,
          reportadoEn: now,
          asignadoA: 'transporte'
        });
      }

      if (!checklist.exteriorLimpioSinDano && obsSaliente) {
        novedadesParaCrear.push({
          id: `nov-${Date.now()}-4`,
          turnoId: folio,
          folioTurno: folio,
          patente: selectedPatente,
          tipoOrigen: 'conductor',
          categoria: 'carroceria',
          itemAfectado: 'Carrocería / Daño exterior',
          descripcion: `Daño reportado: ${obsSaliente}`,
          criticidad: 'media',
          estado: 'pendiente',
          reportadoPor: nombreSaliente,
          reportadoEn: now,
          asignadoA: 'transporte'
        });
      }

      for (const nov of novedadesParaCrear) {
        await saveNovedad(nov);
      }

      const turnoAGuardar: TurnoEntrega = turnoExistente
        ? {
            ...turnoExistente,
            patente: selectedPatente,
            fecha: fechaIso,
            turnoTipo: turnoTipo,
            kilometraje: Number(kilometraje),
            estado:
              novedadesParaCrear.length > 0 || turnoExistente.estado === 'con_novedades'
                ? 'con_novedades'
                : 'completo',
            conductorSaliente: {
              nombre: nombreSaliente,
              rut: rutSaliente,
              firmaUrl: urlSaliente,
              firmaDataUrl: firmaSaliente,
              fechaHora: fechaIso
            },
            conductorEntrante: {
              nombre: nombreEntrante,
              rut: rutEntrante,
              firmaUrl: urlEntrante,
              firmaDataUrl: firmaEntrante,
              fechaHora: fechaIso
            },
            observacionesConductorSaliente: obsSaliente,
            observacionesConductorEntrante: obsEntrante,
            checklistConductor: checklist,
            actualizadoEn: now,
          }
        : {
            id: folio,
            codigoFolio: folio,
            patente: selectedPatente,
            fecha: fechaIso,
            turnoTipo: turnoTipo,
            kilometraje: Number(kilometraje),
            estado: novedadesParaCrear.length > 0 ? 'con_novedades' : 'pendiente_tens',
            conductorSaliente: {
              nombre: nombreSaliente,
              rut: rutSaliente,
              firmaUrl: urlSaliente,
              firmaDataUrl: firmaSaliente,
              fechaHora: fechaIso
            },
            conductorEntrante: {
              nombre: nombreEntrante,
              rut: rutEntrante,
              firmaUrl: urlEntrante,
              firmaDataUrl: firmaEntrante,
              fechaHora: fechaIso
            },
            observacionesConductorSaliente: obsSaliente,
            observacionesConductorEntrante: obsEntrante,
            checklistConductor: checklist,
            creadoEn: now,
            actualizadoEn: now,
            creadoPor: currentUser?.nombre || nombreSaliente
          };

      await saveTurno(turnoAGuardar);
      setTriedSubmit(false);
      if (autoLinked && turnoExistente) {
        const tensNombre = formatProperName(turnoExistente.tensSaliente?.nombre) || 'TENS';
        setSuccessMessage(
          `Vinculación automática completada: su entrega de Conductor se unió con el registro de TENS de ${tensNombre} (${selectedPatente} • ${turnoTipo}) como turno completo.`
        );
      } else if (turnoExistente) {
        setSuccessMessage(
          `Entrega de Conductor vinculada al turno de ${selectedPatente} (${turnoTipo}). Registro completado para acreditación.`
        );
      } else {
        setSuccessMessage(
          `Turno ${folio} (${turnoTipo}) registrado con éxito. Se guardó el check mecánico y las firmas digitales.`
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
      setErrorMessage(err.message || "Error al registrar la entrega de turno.");
      if (!isEditMode) window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectClass =
    'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500 transition-colors';

  const statusSelectTone = (val: string) => {
    if (val === 'Critico' || val === 'Malo' || val === 'No Operativo' || val === 'Alerta' || val === '1/4') {
      return 'border-rose-400 dark:border-rose-500/70 bg-rose-50/70 dark:bg-rose-500/15 text-rose-800 dark:text-rose-200';
    }
    if (val === 'Bajo' || val === 'Regular') {
      return 'border-amber-400 dark:border-amber-500/70 bg-amber-50/70 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200';
    }
    return '';
  };

  const patenteNotInList = selectedPatente && !ambulancias.some(a => a.patente === selectedPatente);
  const salienteNotInList = nombreSaliente && !conductores.some(c => c.nombre === nombreSaliente);
  const entranteNotInList = nombreEntrante && !conductores.some(c => c.nombre === nombreEntrante);

  const formatTurnoPendienteLabel = (t: TurnoEntrega) => {
    const amb = ambulancias.find(a => a.patente === t.patente);
    const vehiculoDesc = amb?.nombreMovil ? `${t.patente} — ${amb.nombreMovil}` : t.patente;
    const nombreResponsable =
      formatProperName(t.tensSaliente?.nombre || t.conductorSaliente?.nombre) || 'SIN RESPONSABLE';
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
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-sky-800 via-sky-900 to-slate-900 dark:from-sky-950 dark:via-slate-900 dark:to-slate-950 rounded-2xl p-5 sm:p-6 text-white shadow-lg border border-sky-700/30 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-400/20 text-sky-200 text-xs font-semibold border border-sky-400/20">
              <Truck className="w-3.5 h-3.5" />
              {isEditMode ? 'Edición / Completación desde Auditoría' : 'Módulo Conductores'}
            </span>
            {turnoAEditar && (
              <span className="px-2.5 py-1 rounded-full bg-white/10 text-white text-xs font-mono font-bold border border-white/15">
                Folio: {turnoAEditar.codigoFolio}
              </span>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Entrega y Recepción de Turno — Conductor
          </h2>
          <p className="text-xs sm:text-sm text-sky-100/80 mt-1">
            Pauta de Mantenimiento Preventivo y Trazabilidad Horaria • Hospital de Villarrica
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold">
            <Clock className="w-4 h-4 text-sky-300" />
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
                  Turno de Conductor Registrado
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
        {/* 1. Identificación del Móvil, Fecha y Tipo de Turno */}
        <section className="clinical-card rounded-2xl p-6 space-y-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Gauge className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            1. Identificación del Móvil, Fecha y Tipo de Turno
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>Fecha y Hora de Entrega de Turno</span>
              </label>
              <input
                type="datetime-local"
                required
                value={fechaEntrega}
                onChange={e => setFechaEntrega(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-sky-500 text-sm font-mono font-bold tabular-nums bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Placa Patente del Móvil
              </label>
              <select
                value={selectedPatente}
                onChange={e => handlePatenteChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-sky-500 text-sm font-bold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {patenteNotInList && (
                  <option value={selectedPatente}>{selectedPatente} (Registrado en Turno)</option>
                )}
                {ambulancias.map(a => (
                  <option key={a.patente} value={a.patente}>
                    {a.patente} — {a.nombreMovil} ({a.modelo})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Kilometraje de Recepción (Odómetro)
              </label>
              <input
                type="number"
                required
                value={kilometraje}
                onChange={e => setKilometraje(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-sky-500 text-sm font-mono font-bold tabular-nums bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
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
                    handlePatenteChange(sel.patente);
                    setTurnoTipo(sel.turnoTipo);
                    setFechaEntrega(isoToLocalDateTimeInput(sel.fecha));
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-sky-500 text-sm font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="nuevo">+ Crear Nuevo Registro Independiente</option>
                {turnosAbiertos.map(t => (
                  <option key={t.id} value={t.id}>
                    {formatTurnoPendienteLabel(t)}
                  </option>
                ))}
              </select>
              {autoMatchPreview && (
                <div className="mt-2 flex items-start gap-2 px-3 py-2 rounded-xl bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 text-sky-800 dark:text-sky-200 text-xs">
                  <Link2 className="w-4 h-4 text-sky-600 dark:text-sky-400 flex-shrink-0 mt-0.5" />
                  <span>
                    <strong>Vinculación automática lista:</strong> al guardar se unirá con el registro de TENS de{' '}
                    <strong>{formatProperName(autoMatchPreview.tensSaliente?.nombre) || 'TENS'}</strong> (mismo móvil, día y turno) como registro completo.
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
            <ShieldCheck className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            2. Lista de Chequeo de Fijaciones
          </h3>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-3">
            <h4 className="text-xs font-bold text-sky-800 dark:text-sky-300">
              Cinturones de Seguridad Asientos Cabina Conductor
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80">
                <span>Cinturón Asiento Conductor:</span>
                <select
                  value={checklist.cinturonConductor}
                  onChange={e => setChecklist({ ...checklist, cinturonConductor: e.target.value as any })}
                  className={`px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-semibold ${statusSelectTone(checklist.cinturonConductor)}`}
                >
                  <option value="Operativo">Operativo</option>
                  <option value="No Operativo">No Operativo</option>
                </select>
              </div>

              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80">
                <span>Cinturón Asiento Copiloto:</span>
                <select
                  value={checklist.cinturonCopiloto}
                  onChange={e => setChecklist({ ...checklist, cinturonCopiloto: e.target.value as any })}
                  className={`px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-semibold ${statusSelectTone(checklist.cinturonCopiloto)}`}
                >
                  <option value="Operativo">Operativo</option>
                  <option value="No Operativo">No Operativo</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Documentación y Verificaciones Administrativas */}
        <section className="clinical-card rounded-2xl p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-4">
            <FileText className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            3. Documentación y Verificaciones Administrativas
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <label className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={checklist.permisoCirculacion}
                onChange={e => setChecklist({ ...checklist, permisoCirculacion: e.target.checked })}
                className="w-4 h-4 accent-sky-600 rounded"
              />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Permiso de Circulación Vigente</span>
            </label>

            <label className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={checklist.revisionTecnica}
                onChange={e => setChecklist({ ...checklist, revisionTecnica: e.target.checked })}
                className="w-4 h-4 accent-sky-600 rounded"
              />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Revisión Técnica al Día</span>
            </label>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Tarjeta de Combustible</span>
              <div className="flex gap-4">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="radio"
                    name={`tarjetaCombustible-${turnoAEditar?.id || 'new'}`}
                    value="Si"
                    checked={checklist.tarjetaCombustible === 'Si'}
                    onChange={() => setChecklist({ ...checklist, tarjetaCombustible: 'Si' })}
                    className="accent-sky-600"
                  /> Sí
                </label>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="radio"
                    name={`tarjetaCombustible-${turnoAEditar?.id || 'new'}`}
                    value="No"
                    checked={checklist.tarjetaCombustible === 'No'}
                    onChange={() => setChecklist({ ...checklist, tarjetaCombustible: 'No' })}
                    className="accent-sky-600"
                  /> No
                </label>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Bitácora del Móvil al Día</span>
              <div className="flex gap-4">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="radio"
                    name={`bitacoraMovil-${turnoAEditar?.id || 'new'}`}
                    value="Si"
                    checked={checklist.bitacoraMovil === 'Si'}
                    onChange={() => setChecklist({ ...checklist, bitacoraMovil: 'Si' })}
                    className="accent-sky-600"
                  /> Sí
                </label>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="radio"
                    name={`bitacoraMovil-${turnoAEditar?.id || 'new'}`}
                    value="No"
                    checked={checklist.bitacoraMovil === 'No'}
                    onChange={() => setChecklist({ ...checklist, bitacoraMovil: 'No' })}
                    className="accent-sky-600"
                  /> No
                </label>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Control de Fluidos y Niveles Técnico-Mecánicos */}
        <section className="clinical-card rounded-2xl p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-4">
            <Wrench className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            4. Control de Fluidos y Niveles Técnico-Mecánicos
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Nivel de Aceite de Motor</label>
              <select
                value={checklist.nivelAceite}
                onChange={e => setChecklist({ ...checklist, nivelAceite: e.target.value as any })}
                className={`${selectClass} ${statusSelectTone(checklist.nivelAceite)}`}
              >
                <option value="Normal">Normal (Entre Min y Max)</option>
                <option value="Bajo">Bajo (Requiere Relleno)</option>
                <option value="Critico">Crítico (Bajo el Mínimo)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Nivel de Agua / Refrigerante</label>
              <select
                value={checklist.nivelAguaRefrigerante}
                onChange={e => setChecklist({ ...checklist, nivelAguaRefrigerante: e.target.value as any })}
                className={`${selectClass} ${statusSelectTone(checklist.nivelAguaRefrigerante)}`}
              >
                <option value="Normal">Normal</option>
                <option value="Bajo">Bajo</option>
                <option value="Critico">Crítico</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Nivel Combustible</label>
              <select
                value={checklist.nivelCombustible}
                onChange={e => setChecklist({ ...checklist, nivelCombustible: e.target.value as any })}
                className={`${selectClass} ${statusSelectTone(checklist.nivelCombustible)}`}
              >
                <option value="Lleno">Lleno (Óptimo)</option>
                <option value="3/4">3/4 de Estanque</option>
                <option value="1/2">1/2 de Estanque</option>
                <option value="1/4">1/4 (Requiere Carga Inmediata)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Líquido de Frenos</label>
              <select
                value={checklist.nivelLiquidoFrenos}
                onChange={e => setChecklist({ ...checklist, nivelLiquidoFrenos: e.target.value as any })}
                className={`${selectClass} ${statusSelectTone(checklist.nivelLiquidoFrenos)}`}
              >
                <option value="Normal">Normal</option>
                <option value="Bajo">Bajo</option>
                <option value="Critico">Crítico</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Líquido Dirección Hidráulica</label>
              <select
                value={checklist.nivelLiquidoDireccion}
                onChange={e => setChecklist({ ...checklist, nivelLiquidoDireccion: e.target.value as any })}
                className={`${selectClass} ${statusSelectTone(checklist.nivelLiquidoDireccion)}`}
              >
                <option value="Normal">Normal</option>
                <option value="Bajo">Bajo</option>
                <option value="Critico">Crítico</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Estado de Sistema AdBlue</label>
              <select
                value={checklist.estadoAdBlue || 'Normal'}
                onChange={e => setChecklist({ ...checklist, estadoAdBlue: e.target.value as any })}
                className={`${selectClass} ${statusSelectTone(checklist.estadoAdBlue || 'Normal')}`}
              >
                <option value="Normal">Normal</option>
                <option value="Bajo">Bajo</option>
                <option value="Critico">Crítico</option>
                <option value="No Aplica">No Aplica</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Estado de Baterías / Carga</label>
              <select
                value={checklist.sistemaCargaBaterias}
                onChange={e => setChecklist({ ...checklist, sistemaCargaBaterias: e.target.value as any })}
                className={`${selectClass} ${statusSelectTone(checklist.sistemaCargaBaterias)}`}
              >
                <option value="Bueno">Bueno (Carga y arranque OK)</option>
                <option value="Regular">Regular</option>
                <option value="Malo">Malo</option>
              </select>
            </div>
          </div>
        </section>

        {/* 5. Estado Mecánico Exterior, Luces, Neumáticos y Herramientas */}
        <section className="clinical-card rounded-2xl p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-4">
            <Shield className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            5. Estado Mecánico Exterior, Luces, Neumáticos y Herramientas
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Estado de Neumáticos</label>
              <select
                value={checklist.estadoNeumaticos}
                onChange={e => setChecklist({ ...checklist, estadoNeumaticos: e.target.value as any })}
                className={`${selectClass} ${statusSelectTone(checklist.estadoNeumaticos)}`}
              >
                <option value="Bueno">Bueno</option>
                <option value="Regular">Regular</option>
                <option value="Malo">Malo (Genera Novedad Inmediata)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Luces, Balizas y Sirenas</label>
              <select
                value={checklist.lucesBalizasSirena}
                onChange={e => setChecklist({ ...checklist, lucesBalizasSirena: e.target.value as any })}
                className={`${selectClass} ${statusSelectTone(checklist.lucesBalizasSirena)}`}
              >
                <option value="Operativo">Operativo (Todo Conforme)</option>
                <option value="No Operativo">No Operativo (Falla)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Testigos en Tablero</label>
              <select
                value={checklist.testigosTablero}
                onChange={e => setChecklist({ ...checklist, testigosTablero: e.target.value as any })}
                className={`${selectClass} ${statusSelectTone(checklist.testigosTablero)}`}
              >
                <option value="Normal">Normal (Sin alertas encendidas)</option>
                <option value="Alerta">Alerta Encendida (Check Engine/ABS/etc)</option>
              </select>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {[
              { key: 'gataElevadora', label: 'Gata Elevadora' },
              { key: 'juegoLlaves', label: 'Juego de Llaves' },
              { key: 'juegoTriangulos', label: 'Triángulos' },
              { key: 'chalecoReflectante', label: 'Chaleco Reflectante' },
              { key: 'exteriorLimpioSinDano', label: 'Exterior Limpio' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800 transition-colors"
              >
                <input
                  type="checkbox"
                  checked={Boolean((checklist as any)[item.key])}
                  onChange={e => setChecklist({ ...checklist, [item.key]: e.target.checked })}
                  className="w-4 h-4 accent-sky-600 rounded"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </section>

        {/* 6. Validación Formal y Firmas Digitales */}
        <section className="clinical-card rounded-2xl p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-4">
            <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            6. Validación Formal y Firmas Digitales de Ambos Conductores
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Conductor Saliente */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Conductor que Entrega el Turno (Saliente)
                </label>
                <select
                  value={nombreSaliente}
                  onChange={e => handleSalienteSelect(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="">Seleccione conductor saliente...</option>
                  {salienteNotInList && (
                    <option value={nombreSaliente}>{nombreSaliente} {rutSaliente ? `(${rutSaliente})` : ''}</option>
                  )}
                  {conductores.map(c => (
                    <option key={c.rut} value={c.nombre}>
                      {c.nombre} ({c.rut})
                    </option>
                  ))}
                  {conductores.length === 0 && (
                    <option value="" disabled>No hay conductores registrados aún por Transporte</option>
                  )}
                </select>
                {conductores.length === 0 && (
                  <div className="mt-2 space-y-1.5 p-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl">
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">O ingrese nombre y RUT manualmente:</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Nombre completo"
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
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Observaciones Turno Saliente</label>
                <textarea
                  rows={2}
                  value={obsSaliente}
                  onChange={e => setObsSaliente(e.target.value)}
                  placeholder="Detallar cualquier observación mecánica, novedades de ruta o carrocería..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-xs"
                />
              </div>

              <SignaturePad
                label="Firma Conductor Saliente"
                funcionarioNombre={nombreSaliente}
                funcionarioRut={rutSaliente}
                onSave={setFirmaSaliente}
                savedSignature={firmaSaliente}
                required
                showError={triedSubmit && !firmaSaliente}
              />
            </div>

            {/* Conductor Entrante */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Conductor que Recibe el Turno (Entrante)
                </label>
                <select
                  value={nombreEntrante}
                  onChange={e => handleEntranteSelect(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="">Seleccione conductor entrante...</option>
                  {entranteNotInList && (
                    <option value={nombreEntrante}>{nombreEntrante} {rutEntrante ? `(${rutEntrante})` : ''}</option>
                  )}
                  {conductores.map(c => (
                    <option key={c.rut} value={c.nombre}>
                      {c.nombre} ({c.rut})
                    </option>
                  ))}
                  {conductores.length === 0 && (
                    <option value="" disabled>No hay conductores registrados aún por Transporte</option>
                  )}
                </select>
                {conductores.length === 0 && (
                  <div className="mt-2 space-y-1.5 p-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl">
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">O ingrese nombre y RUT manualmente:</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Nombre completo"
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
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Observaciones Turno Entrante</label>
                <textarea
                  rows={2}
                  value={obsEntrante}
                  onChange={e => setObsEntrante(e.target.value)}
                  placeholder="Observaciones de recepción o conformidad..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-xs"
                />
              </div>

              <SignaturePad
                label="Firma Conductor Entrante"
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
              Las firmas digitales del <strong>Conductor Saliente</strong> y del <strong>Conductor Entrante</strong> son obligatorias para registrar el documento.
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
              className="flex items-center gap-2 px-7 py-3 bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 font-bold rounded-xl shadow-lg shadow-sky-600/20 transition-all text-sm disabled:opacity-50"
            >
              <Check className="w-5 h-5" />
              <span>
                {isSubmitting
                  ? "Guardando..."
                  : isEditMode
                  ? "Guardar Modificación Conductor"
                  : "Registrar Entrega de Turno Conductor"}
              </span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
