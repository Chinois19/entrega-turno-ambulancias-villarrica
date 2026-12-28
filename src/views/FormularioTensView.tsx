import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Ambulancia, ChecklistTens, TurnoEntrega, Novedad, TipoTurno } from '../types';
import { getAmbulancias, getTurnos, saveTurno, saveNovedad, uploadSignature, getUsuarios } from '../firebase/firestoreService';
import { SignaturePad } from '../components/SignaturePad';
import { ShiftSelector } from '../components/ShiftSelector';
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
} from 'lucide-react';

export const FormularioTensView: React.FC = () => {
  const { currentUser } = useAuth();
  const [ambulancias, setAmbulancias] = useState<Ambulancia[]>([]);
  const [tensList, setTensList] = useState<{ rut: string; nombre: string }[]>([]);
  const [selectedPatente, setSelectedPatente] = useState('');
  const [turnoTipo, setTurnoTipo] = useState<TipoTurno>('Día (08:00 - 20:00)');
  const [turnosAbiertos, setTurnosAbiertos] = useState<TurnoEntrega[]>([]);
  const [turnoSeleccionadoId, setTurnoSeleccionadoId] = useState<string>('nuevo');

  // TENS Saliente y Entrante
  const [nombreSaliente, setNombreSaliente] = useState(currentUser?.nombre || '');
  const [rutSaliente, setRutSaliente] = useState(currentUser?.rut || '');
  const [firmaSaliente, setFirmaSaliente] = useState('');
  const [obsSaliente, setObsSaliente] = useState('');

  const [nombreEntrante, setNombreEntrante] = useState('');
  const [rutEntrante, setRutEntrante] = useState('');
  const [firmaEntrante, setFirmaEntrante] = useState('');
  const [obsEntrante, setObsEntrante] = useState('');

  // Checklist Cabina Sanitaria (Fijaciones y Equipamiento)
  const [checklist, setChecklist] = useState<ChecklistTens>({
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
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const ambs = await getAmbulancias();
    setAmbulancias(ambs);
    if (ambs.length > 0 && !selectedPatente) {
      setSelectedPatente(ambs[0].patente);
    }
    const t = await getTurnos();
    const pendientes = t.filter(x => x.estado === 'pendiente_tens' || !x.tensSaliente);
    setTurnosAbiertos(pendientes);

    const users = await getUsuarios();
    const list = users
      .filter(u => u.rol === 'tens' && u.activo && !u.eliminado)
      .map(u => ({ rut: u.rut, nombre: u.nombre }));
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
      setErrorMessage("Es obligatorio que ambos TENS firmen digitalmente en la pantalla para validar la acreditación del turno.");
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date().toISOString();
      const folio = turnoSeleccionadoId !== 'nuevo' ? turnoSeleccionadoId : `ENT-TENS-${Date.now().toString().slice(-8)}`;

      const [urlSaliente, urlEntrante] = await Promise.all([
        firmaSaliente ? uploadSignature(folio, 'tens_saliente', firmaSaliente) : Promise.resolve(''),
        firmaEntrante ? uploadSignature(folio, 'tens_entrante', firmaEntrante) : Promise.resolve(''),
      ]);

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
      const turnoExistente = turnosAbiertos.find(t => t.id === turnoSeleccionadoId);

      if (turnoExistente) {
        turnoAGuardar = {
          ...turnoExistente,
          turnoTipo: turnoTipo,
          tensSaliente: {
            nombre: nombreSaliente,
            rut: rutSaliente,
            firmaUrl: urlSaliente,
            firmaDataUrl: firmaSaliente,
            fechaHora: now
          },
          tensEntrante: {
            nombre: nombreEntrante,
            rut: rutEntrante,
            firmaUrl: urlEntrante,
            firmaDataUrl: firmaEntrante,
            fechaHora: now
          },
          observacionesTensSaliente: obsSaliente,
          observacionesTensEntrante: obsEntrante,
          checklistTens: checklist,
          estado: novedades.length > 0 ? 'con_novedades' : 'completo',
          actualizadoEn: now
        };
      } else {
        turnoAGuardar = {
          id: folio,
          codigoFolio: folio,
          patente: selectedPatente,
          fecha: now,
          turnoTipo: turnoTipo,
          kilometraje: 0,
          estado: novedades.length > 0 ? 'con_novedades' : 'pendiente_conductor',
          tensSaliente: {
            nombre: nombreSaliente,
            rut: rutSaliente,
            firmaUrl: urlSaliente,
            firmaDataUrl: firmaSaliente,
            fechaHora: now
          },
          tensEntrante: {
            nombre: nombreEntrante,
            rut: rutEntrante,
            firmaUrl: urlEntrante,
            firmaDataUrl: firmaEntrante,
            fechaHora: now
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
      setSuccessMessage(`Checklist de Cabina Sanitaria ${folio} (${turnoTipo}) guardado exitosamente. Se integró a la acreditación de Calidad.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });

      setFirmaSaliente('');
      setFirmaEntrante('');
      setObsSaliente('');
      setObsEntrante('');
      loadData();
    } catch (err: any) {
      setErrorMessage(err.message || "Error al registrar la entrega de TENS.");
      window.scrollTo({ top: 0, behavior: 'smooth' });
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

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Banner */}
      <div className="bg-gradient-to-r from-teal-800 via-teal-900 to-slate-900 dark:from-teal-950 dark:via-slate-900 dark:to-slate-950 rounded-2xl p-6 text-white shadow-lg border border-teal-700/30 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-teal-400/20 text-teal-200 text-xs font-semibold mb-2 border border-teal-400/20">
            <HeartPulse className="w-4 h-4" /> Módulo Cabina Sanitaria TENS
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight">Entrega y Recepción Cabina Sanitaria (TENS)</h2>
          <p className="text-sm text-teal-100/80 mt-1">
            Pauta Oficial de Fijaciones, Equipamiento Biomédico y Trazabilidad Horaria
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold self-start md:self-center">
          <Clock className="w-4 h-4 text-teal-300" />
          <span className="font-mono tabular-nums">{turnoTipo}</span>
        </div>
      </div>

      {/* Notificaciones Flotantes */}
      {successMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-xl w-[92%]">
          <div className="p-4 rounded-2xl bg-emerald-600 dark:bg-emerald-700 text-white shadow-2xl border border-emerald-400/50 flex items-center justify-between gap-3">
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
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-xl w-[92%]">
          <div className="p-4 rounded-2xl bg-rose-600 dark:bg-rose-700 text-white shadow-2xl border border-rose-400/50 flex items-center justify-between gap-3">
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
        {/* 1. Ambulancia, Vinculación y Turno */}
        <section className="clinical-card rounded-2xl p-6 space-y-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Layers className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            1. Ambulancia, Vinculación y Tipo de Turno
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Placa Patente
              </label>
              <select
                value={selectedPatente}
                onChange={e => setSelectedPatente(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-teal-500 text-sm font-bold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {ambulancias.map(a => (
                  <option key={a.patente} value={a.patente}>
                    {a.patente} — {a.nombreMovil}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Vincular a Turno Abierto (Opcional)
              </label>
              <select
                value={turnoSeleccionadoId}
                onChange={e => {
                  setTurnoSeleccionadoId(e.target.value);
                  const sel = turnosAbiertos.find(x => x.id === e.target.value);
                  if (sel) {
                    setSelectedPatente(sel.patente);
                    setTurnoTipo(sel.turnoTipo);
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-teal-500 text-sm font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="nuevo">+ Crear Nuevo Registro Independiente</option>
                {turnosAbiertos.map(t => (
                  <option key={t.id} value={t.id}>
                    Folio {t.codigoFolio} ({t.patente} — {t.conductorSaliente?.nombre || 'Conductor'} • {t.turnoTipo})
                  </option>
                ))}
              </select>
            </div>
          </div>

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
                        onChange={e => setNombreSaliente(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs font-semibold"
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
                        onChange={e => setNombreEntrante(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs font-semibold"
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
              />
            </div>
          </div>
        </section>

        {/* Submit Bar */}
        <div className="flex items-center justify-end gap-4 pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex items-center gap-2 px-7 py-3.5 bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 font-bold rounded-xl shadow-lg shadow-teal-600/20 transition-all text-sm disabled:opacity-50"
          >
            <Check className="w-5 h-5" />
            <span>{isSubmitting ? "Registrando Cabina Sanitaria..." : "Guardar Entrega de Turno TENS"}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
