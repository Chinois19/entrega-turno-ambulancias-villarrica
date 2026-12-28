import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Novedad, EstadoNovedad } from '../types';
import { subscribeNovedades, saveNovedad, addAccionNovedad, deleteNovedad } from '../firebase/firestoreService';
import { formatProperName } from '../utils/authUtils';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Search,
  Filter,
  MessageSquare,
  Check,
  X,
  Trash2
} from 'lucide-react';

export const GestionNovedadesView: React.FC = () => {
  const { currentUser } = useAuth();
  const isAdmin = currentUser?.rol === 'admin';
  const [novedades, setNovedades] = useState<Novedad[]>([]);
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [filtroCriticidad, setFiltroCriticidad] = useState<string>('todos');
  const [searchTerm, setSearchTerm] = useState('');

  const [novedadSeleccionada, setNovedadSeleccionada] = useState<Novedad | null>(null);
  const [novedadEliminando, setNovedadEliminando] = useState<Novedad | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [nuevoEstado, setNuevoEstado] = useState<EstadoNovedad>('en_evaluacion');
  const [comentarioAccion, setComentarioAccion] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    const unsub = subscribeNovedades(setNovedades);
    return () => unsub();
  }, []);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const handleOpenModal = (nov: Novedad) => {
    setNovedadSeleccionada(nov);
    setNuevoEstado(nov.estado);
    setComentarioAccion('');
    setErrorMsg(null);
  };

  const handleSaveGestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novedadSeleccionada) return;
    if (!comentarioAccion.trim()) {
      setErrorMsg("Debe ingresar un comentario o detalle de la acción realizada.");
      return;
    }

    setIsUpdating(true);
    setErrorMsg(null);

    try {
      const now = new Date().toISOString();
      const updatedNovedad: Novedad = {
        ...novedadSeleccionada,
        estado: nuevoEstado,
        resueltoPor: nuevoEstado === 'resuelta' ? (currentUser?.nombre || 'Encargado') : (novedadSeleccionada.resueltoPor || ''),
        resueltoEn: nuevoEstado === 'resuelta' ? now : (novedadSeleccionada.resueltoEn || ''),
        resolucionFinal: nuevoEstado === 'resuelta' ? comentarioAccion.trim() : (novedadSeleccionada.resolucionFinal || '')
      };
      await saveNovedad(updatedNovedad);

      await addAccionNovedad(novedadSeleccionada.id, {
        usuario: currentUser?.nombre || 'Encargado',
        comentario: comentarioAccion.trim(),
        nuevoEstado
      });

      setSuccessToast(`Gestión registrada exitosamente. Estado actualizado a: ${nuevoEstado.toUpperCase()}`);
      setNovedadSeleccionada(null);
      setComentarioAccion('');
      setTimeout(() => setSuccessToast(null), 5000);
    } catch (err: any) {
      console.error('Error al actualizar novedad:', err);
      setErrorMsg(err?.message || "Ocurrió un error al guardar la gestión. Verifique permisos o conexión.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleConfirmDeleteNovedad = async () => {
    if (!novedadEliminando || !isAdmin) return;
    setIsDeleting(true);
    try {
      await deleteNovedad(novedadEliminando.id);
      setSuccessToast(`Novedad "${novedadEliminando.itemAfectado}" (${novedadEliminando.patente}) eliminada permanentemente por Administración.`);
      setNovedadEliminando(null);
      setNovedadSeleccionada(null);
      setTimeout(() => setSuccessToast(null), 5000);
    } catch (err: any) {
      console.error('Error al eliminar novedad:', err);
      setErrorMsg(err?.message || 'No se pudo eliminar la novedad. Verifique permisos de administrador.');
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredNovedades = novedades.filter(n => {
    if (filtroEstado !== 'todos' && n.estado !== filtroEstado) return false;
    if (filtroCriticidad !== 'todos' && n.criticidad !== filtroCriticidad) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        (n.patente || '').toLowerCase().includes(term) ||
        (n.itemAfectado || '').toLowerCase().includes(term) ||
        (n.descripcion || '').toLowerCase().includes(term) ||
        (n.folioTurno || '').toLowerCase().includes(term)
      );
    }
    return true;
  });

  const getCriticidadBadge = (c: string) => {
    switch (c) {
      case 'critica':
        return <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">Crítica</span>;
      case 'alta':
        return <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">Alta</span>;
      case 'media':
        return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-yellow-100 dark:bg-yellow-500/20 text-yellow-800 dark:text-yellow-300 border border-yellow-200 dark:border-yellow-500/30">Media</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">Baja</span>;
    }
  };

  const getEstadoBadge = (st: EstadoNovedad) => {
    switch (st) {
      case 'pendiente':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">Pendiente</span>;
      case 'en_evaluacion':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">En Evaluación</span>;
      case 'en_taller':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30">En Taller</span>;
      case 'resuelta':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">Resuelta</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">Rechazada</span>;
    }
  };

  return (
    <div className="space-y-6">
      {successToast && (
        <div className="fixed top-20 right-4 z-50 max-w-md bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-emerald-400">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <p className="text-xs font-bold leading-tight flex-1">{successToast}</p>
          <button type="button" onClick={() => setSuccessToast(null)} aria-label="Cerrar" className="text-emerald-100 hover:text-white p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-sky-900 to-slate-900 dark:from-slate-900 dark:via-[#0d1c36] dark:to-slate-950 rounded-2xl p-6 text-white shadow-lg border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-semibold mb-2 border border-amber-400/20">
            <ShieldAlert className="w-4 h-4" /> Expediente de Acreditación de Calidad
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight">Gestión y Trazabilidad de Novedades</h2>
          <p className="text-sm text-sky-200/80 mt-1">
            Seguimiento de eventos anómalos detectados en turnos por Conductores y TENS
          </p>
        </div>
        <div className="flex gap-2">
          <div className="bg-white/10 rounded-xl px-4 py-2 border border-white/10 text-center">
            <span className="text-[10px] uppercase font-bold text-sky-300">Pendientes</span>
            <p className="text-xl font-extrabold text-rose-400 tabular-nums">
              {novedades.filter(n => n.estado === 'pendiente').length}
            </p>
          </div>
          <div className="bg-white/10 rounded-xl px-4 py-2 border border-white/10 text-center">
            <span className="text-[10px] uppercase font-bold text-sky-300">En Taller</span>
            <p className="text-xl font-extrabold text-amber-300 tabular-nums">
              {novedades.filter(n => n.estado === 'en_taller').length}
            </p>
          </div>
          <div className="bg-white/10 rounded-xl px-4 py-2 border border-white/10 text-center">
            <span className="text-[10px] uppercase font-bold text-sky-300">Resueltas</span>
            <p className="text-xl font-extrabold text-emerald-300 tabular-nums">
              {novedades.filter(n => n.estado === 'resuelta').length}
            </p>
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="clinical-card rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-80">
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por patente, ítem o folio..."
            className="w-full px-3.5 py-2 pl-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-sky-500"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 font-semibold">
            <Filter className="w-4 h-4" /> Estado:
            <select
              value={filtroEstado}
              onChange={e => setFiltroEstado(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="todos">Todos los Estados</option>
              <option value="pendiente">Pendientes</option>
              <option value="en_evaluacion">En Evaluación</option>
              <option value="en_taller">En Taller</option>
              <option value="resuelta">Resueltas</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 font-semibold">
            Criticidad:
            <select
              value={filtroCriticidad}
              onChange={e => setFiltroCriticidad(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="todos">Todas</option>
              <option value="critica">Crítica</option>
              <option value="alta">Alta</option>
              <option value="media">Media</option>
              <option value="baja">Baja</option>
            </select>
          </div>
        </div>
      </div>

      {/* Lista de Novedades */}
      <div className="space-y-3">
        {filteredNovedades.length === 0 ? (
          <div className="clinical-card rounded-2xl p-12 text-center text-slate-400">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-2 opacity-80" />
            <p className="font-semibold text-slate-700 dark:text-slate-200">No hay novedades registradas con estos filtros</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Todos los móviles e ítems reportados están conformes.</p>
          </div>
        ) : (
          filteredNovedades.map(nov => (
            <div
              key={nov.id}
              className="clinical-card rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {nov.patente && (
                    <span className="text-xs font-mono font-extrabold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700">
                      {nov.patente}
                    </span>
                  )}
                  {getCriticidadBadge(nov.criticidad)}
                  {getEstadoBadge(nov.estado)}
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-medium font-mono">
                    Folio: {nov.folioTurno || 'S/F'} • {(nov.tipoOrigen || 'general').toUpperCase()}
                  </span>
                </div>

                <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm">{nov.itemAfectado}</h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{nov.descripcion}</p>

                <div className="flex items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400 pt-1 flex-wrap">
                  <span>Reportado por: <strong className="text-slate-700 dark:text-slate-200">{formatProperName(nov.reportadoPor) || 'SISTEMA'}</strong></span>
                  <span className="tabular-nums">
                    Fecha: {nov.reportadoEn ? new Date(nov.reportadoEn).toLocaleString('es-CL') : 'Sin fecha'}
                  </span>
                  {nov.accionesRealizadas && nov.accionesRealizadas.length > 0 && (
                    <span className="text-sky-600 dark:text-sky-400 font-semibold">
                      {nov.accionesRealizadas.length} gestiones registradas
                    </span>
                  )}
                </div>
              </div>

              <div className="flex-shrink-0 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenModal(nov)}
                  className="flex-1 md:flex-none px-4 py-2 bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 font-bold rounded-xl text-xs border border-sky-200 dark:border-sky-500/30 transition-colors flex items-center justify-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Gestionar Novedad</span>
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setNovedadEliminando(nov)}
                    title="Eliminar novedad por error de registro (Exclusivo Administrador)"
                    className="px-3 py-2 bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 font-bold rounded-xl text-xs border border-rose-200 dark:border-rose-500/30 transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal de Gestión de Novedad */}
      {novedadSeleccionada && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700/80 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <div>
                <span className="text-xs font-bold text-sky-600 dark:text-sky-400">
                  Módulo de Gestión de Novedades
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {novedadSeleccionada.itemAfectado} ({novedadSeleccionada.patente})
                </h3>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setNovedadSeleccionada(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 mb-4 space-y-1">
              <p><strong>Descripción:</strong> {novedadSeleccionada.descripcion}</p>
              <p><strong>Reportó:</strong> {formatProperName(novedadSeleccionada.reportadoPor)} ({new Date(novedadSeleccionada.reportadoEn).toLocaleString('es-CL')})</p>
              <p><strong>Turno Folio:</strong> <span className="font-mono">{novedadSeleccionada.folioTurno}</span></p>
            </div>

            {novedadSeleccionada.accionesRealizadas && novedadSeleccionada.accionesRealizadas.length > 0 && (
              <div className="mb-4">
                <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Historial de Intervenciones y Trazabilidad
                </span>
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {novedadSeleccionada.accionesRealizadas.map((acc, idx) => (
                    <div key={idx} className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-500/10 border border-sky-100 dark:border-sky-500/20 text-xs">
                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[10px] mb-1">
                        <strong className="text-slate-700 dark:text-slate-200">{acc.usuario}</strong>
                        <span>{new Date(acc.fecha).toLocaleString('es-CL')}</span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-200">{acc.comentario}</p>
                      <span className="text-[10px] font-bold text-sky-700 dark:text-sky-300 mt-1 inline-block">
                        Nuevo Estado: {acc.nuevoEstado.toUpperCase()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleSaveGestion} className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Actualizar Estado de la Novedad
                </label>
                <select
                  value={nuevoEstado}
                  onChange={e => setNuevoEstado(e.target.value as EstadoNovedad)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="pendiente">Pendiente (Sin intervenir)</option>
                  <option value="en_evaluacion">En Evaluación (Por Calidad/Transporte)</option>
                  <option value="en_taller">En Taller / En Reparación</option>
                  <option value="resuelta">Resuelta (Reparado y Conforme)</option>
                  <option value="rechazada">Rechazada (No procede)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Comentario / Acción de Gestión Realizada
                </label>
                <textarea
                  required
                  rows={3}
                  value={comentarioAccion}
                  onChange={e => setComentarioAccion(e.target.value)}
                  placeholder="Detallar orden de compra, derivación a taller, repuesto cambiado o verificación efectuada..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 flex-wrap">
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => setNovedadEliminando(novedadSeleccionada)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs font-bold transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Eliminar Novedad</span>
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setNovedadSeleccionada(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isUpdating}
                    className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-md disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" />
                    <span>{isUpdating ? "Guardando..." : "Guardar Gestión"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Confirmación de Eliminación de Novedad (Exclusivo Administrador) */}
      {novedadEliminando && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700/80 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                  Acción Exclusiva • Perfil Administrador
                </span>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                  ¿Eliminar esta Novedad?
                </h3>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setNovedadEliminando(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-900 dark:text-rose-200 space-y-1">
              <p className="font-bold">
                {novedadEliminando.itemAfectado} — Móvil <span className="font-mono">{novedadEliminando.patente}</span>
              </p>
              <p className="text-[11px] opacity-90">
                Folio: <span className="font-mono">{novedadEliminando.folioTurno || 'S/F'}</span> • Reportado por: {novedadEliminando.reportadoPor}
              </p>
              <p className="text-[11px] pt-1 opacity-90">
                Esta acción eliminará permanentemente la novedad y su historial de gestiones para depurar registros ingresados por error.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setNovedadEliminando(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDeleteNovedad}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isDeleting ? 'Eliminando...' : 'Sí, Eliminar Novedad'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
