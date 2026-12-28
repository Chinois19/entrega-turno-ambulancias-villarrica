import React, { useState, useEffect } from 'react';
import { TurnoEntrega, Ambulancia, Novedad, ChecklistConductor, ChecklistTens, TipoTurno, SignatureData } from '../types';
import { useAuth } from '../context/AuthContext';
import {
  subscribeTurnos,
  subscribeAmbulancias,
  subscribeNovedades,
  deleteTurno,
  deleteRegistroConductor,
  deleteRegistroTens,
  updateTurnoParcial
} from '../firebase/firestoreService';
import {
  SHIFT_OPTIONS,
  evaluarTrazabilidadHoraria,
  getShiftBadgeClasses,
  getShiftMetadata
} from '../utils/shiftUtils';
import {
  BarChart3,
  Clock,
  CheckCircle,
  AlertTriangle,
  Truck,
  HeartPulse,
  Download,
  Search,
  ShieldCheck,
  Radio,
  Trash2,
  Edit2,
  Check,
  X,
  SunMedium,
  Sun,
  Moon,
  Clock3
} from 'lucide-react';
import jsPDF from 'jspdf';

export const DashboardGestionView: React.FC = () => {
  const { hasRole } = useAuth();
  const [turnos, setTurnos] = useState<TurnoEntrega[]>([]);
  const [ambulancias, setAmbulancias] = useState<Ambulancia[]>([]);
  const [novedades, setNovedades] = useState<Novedad[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [filtroTurno, setFiltroTurno] = useState<string>('todos');
  const [online, setOnline] = useState(navigator.onLine);

  const canManageTurnos = hasRole(['transporte', 'admin']);

  const [turnoConductorEditando, setTurnoConductorEditando] = useState<TurnoEntrega | null>(null);
  const [turnoTensEditando, setTurnoTensEditando] = useState<TurnoEntrega | null>(null);
  const [turnoEliminando, setTurnoEliminando] = useState<{ turno: TurnoEntrega; tipo: 'conductor' | 'tens' | 'todo' } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);
  const [feedbackToast, setFeedbackToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Estados controlados para Documento CONDUCTOR
  const [cEditPatente, setCEditPatente] = useState('');
  const [cEditKilometraje, setCEditKilometraje] = useState<number>(0);
  const [cEditTurnoTipo, setCEditTurnoTipo] = useState<TipoTurno>('Día (08:00 - 20:00)');
  const [cEditConductorSaliente, setCEditConductorSaliente] = useState('');
  const [cEditConductorEntrante, setCEditConductorEntrante] = useState('');
  const [cEditObsSaliente, setCEditObsSaliente] = useState('');
  const [cEditObsEntrante, setCEditObsEntrante] = useState('');
  const [cChecklist, setCChecklist] = useState<ChecklistConductor>({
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
  });

  // Estados controlados para Documento TENS
  const [tEditTurnoTipo, setTEditTurnoTipo] = useState<TipoTurno>('Día (08:00 - 20:00)');
  const [tEditTensSaliente, setTEditTensSaliente] = useState('');
  const [tEditTensEntrante, setTEditTensEntrante] = useState('');
  const [tEditObsSaliente, setTEditObsSaliente] = useState('');
  const [tEditObsEntrante, setTEditObsEntrante] = useState('');
  const [tChecklist, setTChecklist] = useState<ChecklistTens>({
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

  const abrirModalEdicionConductor = (t: TurnoEntrega) => {
    setTurnoConductorEditando(t);
    setCEditPatente(t.patente || '');
    setCEditKilometraje(t.kilometraje || 0);
    setCEditTurnoTipo(t.turnoTipo || 'Día (08:00 - 20:00)');
    setCEditConductorSaliente(t.conductorSaliente?.nombre || '');
    setCEditConductorEntrante(t.conductorEntrante?.nombre || '');
    setCEditObsSaliente(t.observacionesConductorSaliente || '');
    setCEditObsEntrante(t.observacionesConductorEntrante || '');
    if (t.checklistConductor) {
      setCChecklist({ ...t.checklistConductor });
    }
  };

  const abrirModalEdicionTens = (t: TurnoEntrega) => {
    setTurnoTensEditando(t);
    setTEditTurnoTipo(t.turnoTipo || 'Día (08:00 - 20:00)');
    setTEditTensSaliente(t.tensSaliente?.nombre || '');
    setTEditTensEntrante(t.tensEntrante?.nombre || '');
    setTEditObsSaliente(t.observacionesTensSaliente || '');
    setTEditObsEntrante(t.observacionesTensEntrante || '');
    if (t.checklistTens) {
      setTChecklist({ ...t.checklistTens });
    }
  };

  const guardarEdicionConductor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!turnoConductorEditando) return;
    setIsProcessing(true);

    try {
      const now = new Date().toISOString();
      const updates: Partial<TurnoEntrega> = {
        patente: cEditPatente,
        kilometraje: Number(cEditKilometraje),
        turnoTipo: cEditTurnoTipo,
        observacionesConductorSaliente: cEditObsSaliente.trim(),
        observacionesConductorEntrante: cEditObsEntrante.trim(),
        checklistConductor: cChecklist,
        actualizadoEn: now
      };

      if (cEditConductorSaliente.trim()) {
        updates.conductorSaliente = {
          nombre: cEditConductorSaliente.trim(),
          rut: turnoConductorEditando.conductorSaliente?.rut || '',
          firmaUrl: turnoConductorEditando.conductorSaliente?.firmaUrl || '',
          fechaHora: turnoConductorEditando.conductorSaliente?.fechaHora || now
        };
      }

      if (cEditConductorEntrante.trim()) {
        updates.conductorEntrante = {
          nombre: cEditConductorEntrante.trim(),
          rut: turnoConductorEditando.conductorEntrante?.rut || '',
          firmaUrl: turnoConductorEditando.conductorEntrante?.firmaUrl || '',
          fechaHora: turnoConductorEditando.conductorEntrante?.fechaHora || now
        };
      }

      if (!turnoConductorEditando.tensSaliente) {
        updates.estado = 'pendiente_tens';
      }

      await updateTurnoParcial(turnoConductorEditando.id, updates);

      setFeedbackToast({
        type: 'success',
        msg: `Documento de Conductor del turno ${turnoConductorEditando.codigoFolio} guardado exitosamente.`
      });
      setTurnoConductorEditando(null);
      setTimeout(() => setFeedbackToast(null), 4000);
    } catch (err: any) {
      console.error("Error al actualizar formulario conductor:", err);
      setFeedbackToast({
        type: 'error',
        msg: err?.message || "No se pudo actualizar el registro de conductor."
      });
      setTimeout(() => setFeedbackToast(null), 5000);
    } finally {
      setIsProcessing(false);
    }
  };

  const guardarEdicionTens = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!turnoTensEditando) return;
    setIsProcessing(true);

    try {
      const now = new Date().toISOString();
      const updates: Partial<TurnoEntrega> = {
        turnoTipo: tEditTurnoTipo,
        observacionesTensSaliente: tEditObsSaliente.trim(),
        observacionesTensEntrante: tEditObsEntrante.trim(),
        checklistTens: tChecklist,
        actualizadoEn: now
      };

      if (tEditTensSaliente.trim()) {
        updates.tensSaliente = {
          nombre: tEditTensSaliente.trim(),
          rut: turnoTensEditando.tensSaliente?.rut || '',
          firmaUrl: turnoTensEditando.tensSaliente?.firmaUrl || '',
          fechaHora: turnoTensEditando.tensSaliente?.fechaHora || now
        };
      }

      if (tEditTensEntrante.trim()) {
        updates.tensEntrante = {
          nombre: tEditTensEntrante.trim(),
          rut: turnoTensEditando.tensEntrante?.rut || '',
          firmaUrl: turnoTensEditando.tensEntrante?.firmaUrl || '',
          fechaHora: turnoTensEditando.tensEntrante?.fechaHora || now
        };
      }

      if (!turnoTensEditando.conductorSaliente) {
        updates.estado = 'pendiente_conductor';
      } else {
        updates.estado = 'completo';
      }

      await updateTurnoParcial(turnoTensEditando.id, updates);

      setFeedbackToast({
        type: 'success',
        msg: `Documento de TENS del turno ${turnoTensEditando.codigoFolio} guardado exitosamente.`
      });
      setTurnoTensEditando(null);
      setTimeout(() => setFeedbackToast(null), 4000);
    } catch (err: any) {
      console.error("Error al actualizar formulario TENS:", err);
      setFeedbackToast({
        type: 'error',
        msg: err?.message || "No se pudo actualizar el registro de TENS."
      });
      setTimeout(() => setFeedbackToast(null), 5000);
    } finally {
      setIsProcessing(false);
    }
  };

  const abrirModalEliminarDesdeModal = (t: TurnoEntrega, tipo: 'conductor' | 'tens') => {
    setTurnoConductorEditando(null);
    setTurnoTensEditando(null);
    setTurnoEliminando({ turno: t, tipo });
  };

  const confirmarEliminacionTurno = async () => {
    if (!turnoEliminando) return;
    setIsProcessing(true);

    try {
      const { turno, tipo } = turnoEliminando;

      if (tipo === 'conductor') {
        const res = await deleteRegistroConductor(turno.id);
        setFeedbackToast({
          type: 'success',
          msg: res.deletedEntireTurno
            ? `Se eliminó el registro de Conductor y el turno ${turno.codigoFolio} al no registrar TENS.`
            : `Se eliminó únicamente el registro de Conductor del turno ${turno.codigoFolio}. El registro de TENS permanece intacto.`
        });
      } else if (tipo === 'tens') {
        const res = await deleteRegistroTens(turno.id);
        setFeedbackToast({
          type: 'success',
          msg: res.deletedEntireTurno
            ? `Se eliminó el registro de TENS y el turno ${turno.codigoFolio} al no registrar Conductor.`
            : `Se eliminó únicamente el registro de TENS del turno ${turno.codigoFolio}. El registro de Conductor permanece intacto.`
        });
      } else {
        await deleteTurno(turno.id, turno.codigoFolio);
        setFeedbackToast({
          type: 'success',
          msg: `Turno ${turno.codigoFolio} y todos sus registros fueron eliminados correctamente.`
        });
      }

      setTurnoEliminando(null);
      setTimeout(() => setFeedbackToast(null), 4500);
    } catch (err: any) {
      console.error("Error al eliminar registro:", err);
      setFeedbackToast({
        type: 'error',
        msg: err?.message || "No se pudo eliminar el registro. Verifique permisos."
      });
      setTimeout(() => setFeedbackToast(null), 5000);
    } finally {
      setIsProcessing(false);
    }
  };

  useEffect(() => {
    const unsubTurnos = subscribeTurnos(setTurnos);
    const unsubAmbulancias = subscribeAmbulancias(setAmbulancias);
    const unsubNovedades = subscribeNovedades(setNovedades);

    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      unsubTurnos();
      unsubAmbulancias();
      unsubNovedades();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const turnosPendientes = turnos.filter(t => t.estado === 'pendiente_tens' || t.estado === 'pendiente_conductor');

  // Shift breakdown stats for traceability strip
  const totalTurnos = turnos.length || 1;
  const shiftStats = SHIFT_OPTIONS.map((opt) => {
    const matching = turnos.filter((t) => t.turnoTipo === opt.value);
    const enHorarioCount = matching.filter((t) => evaluarTrazabilidadHoraria(t.fecha, t.turnoTipo).enHorario).length;
    return {
      ...opt,
      count: matching.length,
      pct: Math.round((matching.length / totalTurnos) * 100),
      enHorarioCount,
    };
  });

  const blobToDataUrl = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('No se pudo leer la imagen de firma'));
      reader.readAsDataURL(blob);
    });

  const resolveSignatureDataUrl = async (sig?: SignatureData): Promise<string | null> => {
    if (!sig) return null;
    if (sig.firmaDataUrl && sig.firmaDataUrl.startsWith('data:image/')) {
      return sig.firmaDataUrl;
    }
    const url = sig.firmaUrl;
    if (!url) return null;
    if (url.startsWith('data:image/')) {
      return url;
    }
    if (url.startsWith('https://')) {
      // 1. Same-origin proxy (Cloudflare Pages Function & Vite dev middleware) — bypasses Firebase Storage CORS
      try {
        const res = await fetch(`/api/sig-proxy?url=${encodeURIComponent(url)}`);
        if (res.ok) {
          const blob = await res.blob();
          const dataUrl = await blobToDataUrl(blob);
          if (dataUrl.startsWith('data:image/')) return dataUrl;
        }
      } catch {
        // Fallback below
      }
      // 2. Direct fetch fallback
      try {
        const res = await fetch(url);
        if (res.ok) {
          const blob = await res.blob();
          const dataUrl = await blobToDataUrl(blob);
          if (dataUrl.startsWith('data:image/')) return dataUrl;
        }
      } catch {
        return null;
      }
    }
    return null;
  };

  const exportarPDF = async (t: TurnoEntrega) => {
    setExportingPdfId(t.id);
    try {
      const [imgCondSal, imgCondEnt, imgTensSal, imgTensEnt] = await Promise.all([
        resolveSignatureDataUrl(t.conductorSaliente),
        resolveSignatureDataUrl(t.conductorEntrante),
        resolveSignatureDataUrl(t.tensSaliente),
        resolveSignatureDataUrl(t.tensEntrante),
      ]);

      const doc = new jsPDF();
      const traz = evaluarTrazabilidadHoraria(t.fecha, t.turnoTipo);

      doc.setFillColor(2, 132, 199);
      doc.rect(0, 0, 210, 24, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("HOSPITAL DE VILLARRICA - SERVICIO DE SALUD ARAUCANÍA SUR", 14, 11);
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text("ACTA OFICIAL DE ENTREGA Y RECEPCIÓN DE TURNO DE AMBULANCIAS", 14, 18);

      doc.setTextColor(30, 41, 59);
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text(`FOLIO DE TURNO: ${t.codigoFolio}`, 14, 34);
      doc.setFont("helvetica", "normal");
      doc.text(`Fecha y Hora: ${new Date(t.fecha).toLocaleString('es-CL')} (${traz.estadoTexto})`, 14, 40);
      doc.text(`Placa Patente: ${t.patente}`, 14, 46);
      doc.text(`Turno: ${t.turnoTipo}`, 115, 34);
      doc.text(`Kilometraje Registrado: ${t.kilometraje.toLocaleString('es-CL')} km`, 115, 40);
      doc.text(`Estado del Turno: ${t.estado.toUpperCase()}`, 115, 46);

      doc.setDrawColor(203, 213, 225);
      doc.line(14, 50, 196, 50);

      doc.setFont("helvetica", "bold");
      doc.text("1. REVISIÓN TÉCNICO-MECÁNICA Y OPERACIONAL (CONDUCTORES)", 14, 57);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(`• Conductor Saliente: ${t.conductorSaliente?.nombre || 'Pendiente'} (${t.conductorSaliente?.rut || 'S/I'})`, 14, 64);
      doc.text(`• Conductor Entrante: ${t.conductorEntrante?.nombre || 'Pendiente'} (${t.conductorEntrante?.rut || 'S/I'})`, 14, 70);

      if (t.checklistConductor) {
        const c = t.checklistConductor;
        doc.text(`• Fijaciones Cabina: Cinturón Conductor: [${c.cinturonConductor || 'Operativo'}] | Copiloto: [${c.cinturonCopiloto || 'Operativo'}]`, 14, 76);
        doc.text(`• Niveles: Aceite: ${c.nivelAceite} | Refrigerante: ${c.nivelAguaRefrigerante} | Frenos: ${c.nivelLiquidoFrenos} | Combustible: ${c.nivelCombustible} | AdBlue: ${c.estadoAdBlue || 'Normal'}`, 14, 82);
        doc.text(`• Neumáticos: ${c.estadoNeumaticos} | Plumillas: ${c.estadoPlumillas} | Luces/Balizas: ${c.lucesBalizasSirena}`, 14, 87);
        doc.text(`• Documentación: Permiso Circulación [${c.permisoCirculacion ? 'OK' : 'Falta'}], Rev. Técnica [${c.revisionTecnica ? 'OK' : 'Falta'}]`, 14, 92);
      }
      if (t.observacionesConductorSaliente) {
        doc.text(`• Obs. Conductor: ${t.observacionesConductorSaliente}`, 14, 97);
      }

      doc.line(14, 102, 196, 102);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.text("2. REVISIÓN DE CABINA SANITARIA Y FIJACIONES (TENS)", 14, 109);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(`• TENS Saliente: ${t.tensSaliente?.nombre || 'Pendiente'} (${t.tensSaliente?.rut || 'S/I'})`, 14, 116);
      doc.text(`• TENS Entrante: ${t.tensEntrante?.nombre || 'Pendiente'} (${t.tensEntrante?.rut || 'S/I'})`, 14, 122);

      if (t.checklistTens) {
        const tens = t.checklistTens;
        doc.text(`• Sujeción Camilla: Sup: ${tens.camillaSujecionSuperior} | Inf: ${tens.camillaSujecionInferior} | Anclaje Piso: ${tens.camillaAnclajePiso}`, 14, 129);
        doc.text(`• Cinturones Cabina: Cabecera: ${tens.cinturonAsientoCabecera} | Laterales: ${tens.cinturonAsientosLaterales}`, 14, 135);
        doc.text(`• Fijación Equipos: Desfibrilador: ${tens.fijacionDesfibrilador} | Monitor: ${tens.fijacionMonitorSignos} | Bombas: ${tens.fijacionBombaInfusion}`, 14, 141);
        doc.text(`• Bioseguridad: Cabina Desinfectada: ${tens.cabinaLimpiaDesinfectada ? 'SÍ' : 'NO'} | Cilindro Oxígeno: ${tens.oxigenoCilindroLleno ? 'CONFORME' : 'NO'}`, 14, 147);
      }
      if (t.observacionesTensSaliente) {
        doc.text(`• Obs. TENS: ${t.observacionesTensSaliente}`, 14, 154);
      }

      doc.line(14, 160, 196, 160);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(30, 41, 59);
      doc.text("3. FIRMAS ELECTRÓNICAS REGISTRADAS EN SISTEMA", 14, 167);

      const drawSignatureBox = (
        x: number,
        y: number,
        title: string,
        sig: SignatureData | undefined,
        imgDataUrl: string | null
      ) => {
        const boxW = 88;
        const boxH = 44;

        // Outer box
        doc.setDrawColor(203, 213, 225);
        doc.setFillColor(248, 250, 252);
        doc.roundedRect(x, y, boxW, boxH, 2, 2, 'FD');

        // Header strip
        doc.setFillColor(241, 245, 249);
        doc.rect(x, y, boxW, 6.5, 'F');
        doc.setDrawColor(226, 232, 240);
        doc.line(x, y + 6.5, x + boxW, y + 6.5);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.text(title, x + 3, y + 4.5);

        // White canvas area for signature image
        doc.setFillColor(255, 255, 255);
        doc.rect(x + 2, y + 8, boxW - 4, 22, 'F');

        if (imgDataUrl) {
          try {
            doc.addImage(imgDataUrl, 'PNG', x + 4, y + 9, boxW - 8, 20, undefined, 'FAST');
          } catch {
            doc.setFont("helvetica", "italic");
            doc.setFontSize(7.5);
            doc.setTextColor(100, 116, 139);
            doc.text("Firma electrónica registrada en sistema", x + 16, y + 20);
          }
        } else if (sig?.nombre) {
          doc.setFont("helvetica", "italic");
          doc.setFontSize(7.5);
          doc.setTextColor(100, 116, 139);
          doc.text("Firma digital resguardada en nube", x + 20, y + 20);
        } else {
          doc.setFont("helvetica", "italic");
          doc.setFontSize(8);
          doc.setTextColor(148, 163, 184);
          doc.text("Pendiente de firma", x + 31, y + 20);
        }

        // Baseline & metadata
        doc.setDrawColor(203, 213, 225);
        doc.line(x + 4, y + 31.5, x + boxW - 4, y + 31.5);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(30, 41, 59);
        doc.text(sig?.nombre ? sig.nombre.slice(0, 38) : "Pendiente", x + 3, y + 36);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        const fechaTxt = sig?.fechaHora
          ? new Date(sig.fechaHora).toLocaleString('es-CL', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })
          : 'Sin registro';
        doc.text(`RUT: ${sig?.rut || 'S/I'}  •  ${fechaTxt}`, x + 3, y + 40.8);
      };

      // 2x2 Signature Grid
      drawSignatureBox(14, 172, "FIRMA CONDUCTOR SALIENTE", t.conductorSaliente, imgCondSal);
      drawSignatureBox(108, 172, "FIRMA CONDUCTOR ENTRANTE", t.conductorEntrante, imgCondEnt);
      drawSignatureBox(14, 221, "FIRMA TENS SALIENTE", t.tensSaliente, imgTensSal);
      drawSignatureBox(108, 221, "FIRMA TENS ENTRANTE", t.tensEntrante, imgTensEnt);

      doc.setFontSize(8);
      doc.setFont("helvetica", "italic");
      doc.setTextColor(100, 116, 139);
      doc.text("Documento oficial generado para el proceso de Acreditación de Calidad en Salud. Hospital de Villarrica.", 14, 278);

      doc.save(`Acta_Entrega_Turno_${t.codigoFolio}_${t.patente}.pdf`);
    } catch (err) {
      console.error('Error generando PDF con firmas:', err);
      setFeedbackToast({
        type: 'error',
        msg: 'No se pudo generar el Acta PDF. Intente nuevamente.',
      });
      setTimeout(() => setFeedbackToast(null), 4000);
    } finally {
      setExportingPdfId(null);
    }
  };

  const filteredTurnos = turnos.filter(t => {
    if (filtroEstado !== 'todos' && t.estado !== filtroEstado) return false;
    if (filtroTurno !== 'todos' && t.turnoTipo !== filtroTurno) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        t.codigoFolio.toLowerCase().includes(term) ||
        t.patente.toLowerCase().includes(term) ||
        (t.conductorSaliente?.nombre.toLowerCase().includes(term)) ||
        (t.tensSaliente?.nombre.toLowerCase().includes(term))
      );
    }
    return true;
  });

  const modalInputClass =
    'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs font-semibold';
  const modalSelectSmClass =
    'w-full p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100';

  return (
    <div className="space-y-6">
      {/* Toast Flotante */}
      {feedbackToast && (
        <div className={`fixed top-20 right-4 z-50 max-w-md px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border ${
          feedbackToast.type === 'success'
            ? 'bg-emerald-600 text-white border-emerald-400'
            : 'bg-rose-600 text-white border-rose-400'
        }`}>
          {feedbackToast.type === 'success' ? (
            <CheckCircle className="w-5 h-5 flex-shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          )}
          <p className="text-xs font-bold leading-tight flex-1">{feedbackToast.msg}</p>
          <button
            type="button"
            onClick={() => setFeedbackToast(null)}
            aria-label="Cerrar notificación"
            className="text-white/80 hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 dark:from-slate-900 dark:via-[#0d1c36] dark:to-slate-950 rounded-2xl p-6 text-white shadow-lg border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/20 text-sky-200 text-xs font-semibold mb-2 border border-sky-400/20">
            <BarChart3 className="w-4 h-4" /> Panel de Control General
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight">Módulo de Gestión, Auditoría y Calidad</h2>
          <p className="text-sm text-sky-200/80 mt-1">
            Supervisión transversal de entregas, trazabilidad por franja horaria y expedientes de acreditación
          </p>
        </div>
        <div className="flex flex-col items-start md:items-end gap-2">
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border ${
            online ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30' : 'bg-amber-500/20 text-amber-300 border-amber-400/30'
          }`}>
            <Radio className="w-3.5 h-3.5" />
            {online ? 'Tiempo Real · Firestore' : 'Modo Offline · Cache local'}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="clinical-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold">Flota Registrada</span>
            <Truck className="w-5 h-5 text-sky-600 dark:text-sky-400" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">{ambulancias.length}</p>
          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
            {ambulancias.filter(a => a.estado === 'operativa').length} operativas
          </span>
        </div>

        <div className="clinical-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold">Turnos Pendientes</span>
            <Clock className="w-5 h-5 text-amber-500 dark:text-amber-400" />
          </div>
          <p className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">{turnosPendientes.length}</p>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Incompletos Conductor o TENS</span>
        </div>

        <div className="clinical-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold">Novedades Abiertas</span>
            <AlertTriangle className="w-5 h-5 text-rose-500 dark:text-rose-400" />
          </div>
          <p className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
            {novedades.filter(n => n.estado === 'pendiente' || n.estado === 'en_evaluacion').length}
          </p>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Requieren gestión o taller</span>
        </div>

        <div className="clinical-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold">Turnos Completos</span>
            <CheckCircle className="w-5 h-5 text-emerald-500 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {turnos.filter(t => t.estado === 'completo').length}
          </p>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Acreditación respaldada</span>
        </div>
      </div>

      {/* Desglose y Trazabilidad por Tipo de Turno (Filtro interactivo en 1 clic) */}
      <div className="clinical-card rounded-2xl p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock3 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Distribución y Trazabilidad por Tipo de Turno
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setFiltroTurno('todos')}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all self-start sm:self-auto ${
              filtroTurno === 'todos'
                ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 border-slate-900 dark:border-sky-400 shadow-xs'
                : 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-500/40 hover:bg-sky-100 dark:hover:bg-sky-500/25 shadow-xs'
            }`}
          >
            <span>Todos los turnos</span>
            <span className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono tabular-nums ${
              filtroTurno === 'todos'
                ? 'bg-white/20 dark:bg-slate-950/20 text-white dark:text-slate-950'
                : 'bg-sky-200/70 dark:bg-sky-500/25 text-sky-900 dark:text-sky-200'
            }`}>
              {turnos.length}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {shiftStats.map((s) => {
            const selected = filtroTurno === s.value;
            const barColor =
              s.accent === 'amber'
                ? 'bg-amber-500'
                : s.accent === 'sky'
                ? 'bg-sky-500'
                : 'bg-indigo-500';
            const selectedBorder =
              s.accent === 'amber'
                ? 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/70 dark:bg-amber-500/10'
                : s.accent === 'sky'
                ? 'border-sky-500 ring-2 ring-sky-500/20 bg-sky-50/70 dark:bg-sky-500/10'
                : 'border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/70 dark:bg-indigo-500/10';

            return (
              <button
                key={s.value}
                type="button"
                onClick={() => setFiltroTurno(selected ? 'todos' : s.value)}
                className={`text-left p-4 rounded-xl border transition-all ${
                  selected
                    ? selectedBorder
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-slate-100/70 dark:hover:bg-slate-800/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {s.accent === 'amber' && <SunMedium className="w-4 h-4 text-amber-600 dark:text-amber-400" />}
                    {s.accent === 'sky' && <Sun className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                    {s.accent === 'indigo' && <Moon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />}
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {s.shortLabel}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {s.schedule}
                    </span>
                  </div>
                  <span className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                    {s.count}
                  </span>
                </div>

                <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div className={`h-full rounded-full ${barColor} transition-all duration-300`} style={{ width: `${s.pct}%` }} />
                </div>

                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{s.durationLabel} • {s.pct}% del total</span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {s.enHorarioCount}/{s.count} en horario
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Historial General de Turnos y Exportación */}
      <div className="clinical-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Historial Oficial de Entregas de Turno</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Control de trazabilidad horaria y descarga de actas en PDF para acreditación
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            <div className="relative flex-1 sm:w-56">
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Buscar folio, patente, nombre..."
                className="w-full px-3 py-1.5 pl-8 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            </div>

            <select
              value={filtroTurno}
              onChange={e => setFiltroTurno(e.target.value)}
              aria-label="Filtrar por tipo de turno"
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="todos">Todos los Turnos</option>
              <option value="Diurno (08:00 - 17:00)">Diurno (08:00 - 17:00)</option>
              <option value="Día (08:00 - 20:00)">Día (08:00 - 20:00)</option>
              <option value="Noche (20:00 - 08:00)">Noche (20:00 - 08:00)</option>
            </select>

            <select
              value={filtroEstado}
              onChange={e => setFiltroEstado(e.target.value)}
              aria-label="Filtrar por estado"
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="todos">Todos los Estados</option>
              <option value="completo">Completos</option>
              <option value="con_novedades">Con Novedades</option>
              <option value="pendiente_tens">Pendientes TENS</option>
              <option value="pendiente_conductor">Pendientes Conductor</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-bold">
              <tr>
                <th className="py-3 px-3">Folio</th>
                <th className="py-3 px-3">Móvil / Patente</th>
                <th className="py-3 px-3">Fecha, Turno y Trazabilidad</th>
                <th className="py-3 px-3">Conductor</th>
                <th className="py-3 px-3">TENS</th>
                <th className="py-3 px-3">Estado</th>
                <th className="py-3 px-3 text-right">Acta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTurnos.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400 dark:text-slate-500">
                    No se registran turnos con los filtros actuales
                  </td>
                </tr>
              ) : (
                filteredTurnos.map(t => {
                  const traz = evaluarTrazabilidadHoraria(t.fecha, t.turnoTipo);
                  const shiftMeta = getShiftMetadata(t.turnoTipo);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                        {t.codigoFolio}
                      </td>
                      <td className="py-3 px-3 font-mono font-extrabold text-slate-900 dark:text-white">
                        {t.patente}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-semibold tabular-nums">
                          <span>{new Date(t.fecha).toLocaleDateString('es-CL')}</span>
                          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {traz.horaExacta} hrs
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${getShiftBadgeClasses(t.turnoTipo)}`}>
                            {shiftMeta.shortLabel} {shiftMeta.schedule}
                          </span>
                          <span
                            title={traz.detalle}
                            className={`inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                              traz.enHorario
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                            }`}
                          >
                            {traz.estadoTexto}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        {canManageTurnos ? (
                          <button
                            type="button"
                            onClick={() => abrirModalEdicionConductor(t)}
                            title="Haga clic para editar o corregir la entrega de Conductor"
                            className="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-left transition-all hover:bg-emerald-50 dark:hover:bg-emerald-500/15 border border-transparent hover:border-emerald-300 dark:hover:border-emerald-500/40"
                          >
                            {t.conductorSaliente ? (
                              <span className="text-emerald-800 dark:text-emerald-300 font-bold group-hover:underline flex items-center gap-1">
                                {t.conductorSaliente.nombre}
                                <Edit2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 opacity-60 group-hover:opacity-100" />
                              </span>
                            ) : (
                              <span className="text-amber-700 dark:text-amber-300 font-medium italic flex items-center gap-1 text-xs">
                                Pendiente (Completar)
                                <Edit2 className="w-3 h-3 text-amber-500" />
                              </span>
                            )}
                          </button>
                        ) : (
                          t.conductorSaliente ? (
                            <span className="text-emerald-700 dark:text-emerald-300 font-semibold">{t.conductorSaliente.nombre}</span>
                          ) : (
                            <span className="text-amber-600 dark:text-amber-400 italic">Pendiente</span>
                          )
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {canManageTurnos ? (
                          <button
                            type="button"
                            onClick={() => abrirModalEdicionTens(t)}
                            title="Haga clic para editar o corregir la entrega de TENS"
                            className="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-left transition-all hover:bg-teal-50 dark:hover:bg-teal-500/15 border border-transparent hover:border-teal-300 dark:hover:border-teal-500/40"
                          >
                            {t.tensSaliente ? (
                              <span className="text-teal-800 dark:text-teal-300 font-bold group-hover:underline flex items-center gap-1">
                                {t.tensSaliente.nombre}
                                <Edit2 className="w-3 h-3 text-teal-600 dark:text-teal-400 opacity-60 group-hover:opacity-100" />
                              </span>
                            ) : (
                              <span className="text-amber-700 dark:text-amber-300 font-medium italic flex items-center gap-1 text-xs">
                                Pendiente (Completar)
                                <Edit2 className="w-3 h-3 text-amber-500" />
                              </span>
                            )}
                          </button>
                        ) : (
                          t.tensSaliente ? (
                            <span className="text-teal-700 dark:text-teal-300 font-semibold">{t.tensSaliente.nombre}</span>
                          ) : (
                            <span className="text-amber-600 dark:text-amber-400 italic">Pendiente</span>
                          )
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          t.estado === 'completo'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                            : t.estado === 'con_novedades'
                            ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
                            : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
                        }`}>
                          {t.estado === 'completo' ? 'Conforme' : t.estado === 'con_novedades' ? 'Con Novedades' : 'Pendiente'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          disabled={exportingPdfId === t.id}
                          onClick={() => exportarPDF(t)}
                          title="Descargar Acta Oficial PDF con Firmas Digitales"
                          className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-sky-500/20 text-slate-700 dark:text-slate-200 hover:text-sky-700 dark:hover:text-sky-300 rounded-lg font-bold inline-flex items-center gap-1.5 transition-colors border border-slate-200 dark:border-slate-700 shadow-xs disabled:opacity-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{exportingPdfId === t.id ? 'Generando...' : 'PDF'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Edición de Formulario de CONDUCTOR */}
      {turnoConductorEditando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-700/80 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/30">
                      Edición Documento Conductor
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">
                      Folio: {turnoConductorEditando.codigoFolio}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                    Registro de Entrega — Móvil {turnoConductorEditando.patente}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar modal"
                onClick={() => setTurnoConductorEditando(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={guardarEdicionConductor} className="space-y-5">
              <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/80 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Patente Móvil
                  </label>
                  <input
                    type="text"
                    required
                    value={cEditPatente}
                    onChange={e => setCEditPatente(e.target.value.toUpperCase())}
                    className={`${modalInputClass} uppercase font-mono`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kilometraje Móvil
                  </label>
                  <input
                    type="number"
                    required
                    value={cEditKilometraje}
                    onChange={e => setCEditKilometraje(Number(e.target.value))}
                    className={`${modalInputClass} font-mono tabular-nums`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo de Turno
                  </label>
                  <select
                    value={cEditTurnoTipo}
                    onChange={e => setCEditTurnoTipo(e.target.value as TipoTurno)}
                    className={modalInputClass}
                  >
                    <option value="Diurno (08:00 - 17:00)">Diurno (08:00 - 17:00)</option>
                    <option value="Día (08:00 - 20:00)">Día (08:00 - 20:00)</option>
                    <option value="Noche (20:00 - 08:00)">Noche (20:00 - 08:00)</option>
                  </select>
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/80 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-emerald-800 dark:text-emerald-300 mb-1">
                    Conductor Saliente (Entrega)
                  </label>
                  <input
                    type="text"
                    value={cEditConductorSaliente}
                    onChange={e => setCEditConductorSaliente(e.target.value)}
                    placeholder="Nombre completo conductor saliente"
                    className={`${modalInputClass} mb-2`}
                  />
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Observaciones Saliente</label>
                  <textarea
                    rows={2}
                    value={cEditObsSaliente}
                    onChange={e => setCEditObsSaliente(e.target.value)}
                    placeholder="Observaciones de entrega mecánica..."
                    className={modalInputClass}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-emerald-800 dark:text-emerald-300 mb-1">
                    Conductor Entrante (Recibe)
                  </label>
                  <input
                    type="text"
                    value={cEditConductorEntrante}
                    onChange={e => setCEditConductorEntrante(e.target.value)}
                    placeholder="Nombre completo conductor entrante"
                    className={`${modalInputClass} mb-2`}
                  />
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Observaciones Entrante</label>
                  <textarea
                    rows={2}
                    value={cEditObsEntrante}
                    onChange={e => setCEditObsEntrante(e.target.value)}
                    placeholder="Observaciones de recepción..."
                    className={modalInputClass}
                  />
                </div>
              </div>

              <div className="border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 bg-white dark:bg-slate-900/60 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Pauta de Chequeo Técnico-Mecánico
                  </h4>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 italic">
                    Modifique los ítems si corresponde
                  </span>
                </div>

                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2">Fluidos y Mecánica</span>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Nivel Aceite</label>
                      <select value={cChecklist.nivelAceite} onChange={e => setCChecklist({ ...cChecklist, nivelAceite: e.target.value as any })} className={modalSelectSmClass}>
                        <option value="Normal">Normal</option>
                        <option value="Bajo">Bajo</option>
                        <option value="Critico">Crítico</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Agua / Refrig.</label>
                      <select value={cChecklist.nivelAguaRefrigerante} onChange={e => setCChecklist({ ...cChecklist, nivelAguaRefrigerante: e.target.value as any })} className={modalSelectSmClass}>
                        <option value="Normal">Normal</option>
                        <option value="Bajo">Bajo</option>
                        <option value="Critico">Crítico</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Líq. Frenos</label>
                      <select value={cChecklist.nivelLiquidoFrenos} onChange={e => setCChecklist({ ...cChecklist, nivelLiquidoFrenos: e.target.value as any })} className={modalSelectSmClass}>
                        <option value="Normal">Normal</option>
                        <option value="Bajo">Bajo</option>
                        <option value="Critico">Crítico</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Combustible</label>
                      <select value={cChecklist.nivelCombustible} onChange={e => setCChecklist({ ...cChecklist, nivelCombustible: e.target.value as any })} className={modalSelectSmClass}>
                        <option value="Lleno">Lleno</option>
                        <option value="3/4">3/4</option>
                        <option value="1/2">1/2</option>
                        <option value="1/4">1/4</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Sistema AdBlue</label>
                      <select value={cChecklist.estadoAdBlue || 'Normal'} onChange={e => setCChecklist({ ...cChecklist, estadoAdBlue: e.target.value as any })} className={modalSelectSmClass}>
                        <option value="Normal">Normal</option>
                        <option value="Bajo">Bajo</option>
                        <option value="Critico">Crítico</option>
                        <option value="No Aplica">No Aplica</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2">Componentes y Seguridad</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Cinturón Cond.</label>
                      <select value={cChecklist.cinturonConductor} onChange={e => setCChecklist({ ...cChecklist, cinturonConductor: e.target.value as any })} className={modalSelectSmClass}>
                        <option value="Operativo">Operativo</option>
                        <option value="No Operativo">No Operativo</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Balizas y Sirena</label>
                      <select value={cChecklist.lucesBalizasSirena} onChange={e => setCChecklist({ ...cChecklist, lucesBalizasSirena: e.target.value as any })} className={modalSelectSmClass}>
                        <option value="Operativo">Operativo</option>
                        <option value="No Operativo">No Operativo</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Neumáticos</label>
                      <select value={cChecklist.estadoNeumaticos} onChange={e => setCChecklist({ ...cChecklist, estadoNeumaticos: e.target.value as any })} className={modalSelectSmClass}>
                        <option value="Bueno">Bueno</option>
                        <option value="Regular">Regular</option>
                        <option value="Malo">Malo</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Testigos Tablero</label>
                      <select value={cChecklist.testigosTablero} onChange={e => setCChecklist({ ...cChecklist, testigosTablero: e.target.value as any })} className={modalSelectSmClass}>
                        <option value="Normal">Normal</option>
                        <option value="Alerta">Alerta</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2">Documentación y Herramientas</span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-slate-700 dark:text-slate-200">
                    {[
                      { k: 'permisoCirculacion', l: 'Permiso Circulación' },
                      { k: 'revisionTecnica', l: 'Revisión Técnica' },
                      { k: 'ruedaRepuesto', l: 'Rueda de Repuesto' },
                      { k: 'gataElevadora', l: 'Gata y Llaves' },
                      { k: 'chalecoReflectante', l: 'Chaleco y Triángulos' },
                      { k: 'pruebaRutaOk', l: 'Prueba en Ruta OK' },
                    ].map(item => (
                      <label key={item.k} className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-700/80 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean((cChecklist as any)[item.k])}
                          onChange={e => setCChecklist({ ...cChecklist, [item.k]: e.target.checked })}
                          className="w-4 h-4 accent-emerald-600 rounded"
                        />
                        <span>{item.l}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* Vista previa de firmas digitales registradas (Conductores) */}
              {(turnoConductorEditando.conductorSaliente?.firmaUrl || turnoConductorEditando.conductorEntrante?.firmaUrl) && (
                <div className="border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
                  <span className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Firmas Electrónicas Registradas (Conductores)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-center">
                      <span className="block text-[10px] font-bold text-slate-500 mb-1">Firma Conductor Saliente</span>
                      {turnoConductorEditando.conductorSaliente?.firmaUrl ? (
                        <img
                          src={turnoConductorEditando.conductorSaliente.firmaDataUrl || turnoConductorEditando.conductorSaliente.firmaUrl}
                          alt="Firma Conductor Saliente"
                          className="h-16 mx-auto object-contain"
                        />
                      ) : (
                        <span className="text-[11px] text-slate-400 italic block py-5">Sin firma</span>
                      )}
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-center">
                      <span className="block text-[10px] font-bold text-slate-500 mb-1">Firma Conductor Entrante</span>
                      {turnoConductorEditando.conductorEntrante?.firmaUrl ? (
                        <img
                          src={turnoConductorEditando.conductorEntrante.firmaDataUrl || turnoConductorEditando.conductorEntrante.firmaUrl}
                          alt="Firma Conductor Entrante"
                          className="h-16 mx-auto object-contain"
                        />
                      ) : (
                        <span className="text-[11px] text-slate-400 italic block py-5">Sin firma</span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => abrirModalEliminarDesdeModal(turnoConductorEditando, 'conductor')}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-xs font-bold transition-colors border border-rose-200 dark:border-rose-500/30"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Eliminar Registro / Turno</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTurnoConductorEditando(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isProcessing}
                    className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" />
                    <span>{isProcessing ? "Guardando..." : "Guardar Modificación"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Edición de Formulario de TENS */}
      {turnoTensEditando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-700/80 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-100 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300 flex items-center justify-center">
                  <HeartPulse className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/15 px-2 py-0.5 rounded-full border border-teal-200 dark:border-teal-500/30">
                      Edición Documento TENS
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">
                      Folio: {turnoTensEditando.codigoFolio}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                    Cabina Sanitaria y Equipamiento — Móvil {turnoTensEditando.patente}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar modal"
                onClick={() => setTurnoTensEditando(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={guardarEdicionTens} className="space-y-5">
              <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/80">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tipo de Turno
                </label>
                <select
                  value={tEditTurnoTipo}
                  onChange={e => setTEditTurnoTipo(e.target.value as TipoTurno)}
                  className={modalInputClass}
                >
                  <option value="Diurno (08:00 - 17:00)">Diurno (08:00 - 17:00)</option>
                  <option value="Día (08:00 - 20:00)">Día (08:00 - 20:00)</option>
                  <option value="Noche (20:00 - 08:00)">Noche (20:00 - 08:00)</option>
                </select>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/80 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-teal-800 dark:text-teal-300 mb-1">
                    TENS Saliente (Entrega)
                  </label>
                  <input
                    type="text"
                    value={tEditTensSaliente}
                    onChange={e => setTEditTensSaliente(e.target.value)}
                    placeholder="Nombre completo TENS saliente"
                    className={`${modalInputClass} mb-2`}
                  />
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Observaciones TENS Saliente</label>
                  <textarea
                    rows={2}
                    value={tEditObsSaliente}
                    onChange={e => setTEditObsSaliente(e.target.value)}
                    placeholder="Observaciones clínicas o de cabina..."
                    className={modalInputClass}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-teal-800 dark:text-teal-300 mb-1">
                    TENS Entrante (Recibe)
                  </label>
                  <input
                    type="text"
                    value={tEditTensEntrante}
                    onChange={e => setTEditTensEntrante(e.target.value)}
                    placeholder="Nombre completo TENS entrante"
                    className={`${modalInputClass} mb-2`}
                  />
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Observaciones TENS Entrante</label>
                  <textarea
                    rows={2}
                    value={tEditObsEntrante}
                    onChange={e => setTEditObsEntrante(e.target.value)}
                    placeholder="Observaciones de recepción cabina..."
                    className={modalInputClass}
                  />
                </div>
              </div>

              <div className="border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 bg-white dark:bg-slate-900/60 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    Pauta de Cabina Sanitaria (Fijaciones y Equipos Médicos)
                  </h4>
                </div>

                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2">Camilla y Sujeción</span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Sujeción Superior</label>
                      <select value={tChecklist.camillaSujecionSuperior} onChange={e => setTChecklist({ ...tChecklist, camillaSujecionSuperior: e.target.value as any })} className={modalSelectSmClass}>
                        <option value="Operativo">Operativo</option>
                        <option value="No Operativo">No Operativo</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Sujeción Inferior</label>
                      <select value={tChecklist.camillaSujecionInferior} onChange={e => setTChecklist({ ...tChecklist, camillaSujecionInferior: e.target.value as any })} className={modalSelectSmClass}>
                        <option value="Operativo">Operativo</option>
                        <option value="No Operativo">No Operativo</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Anclaje al Piso</label>
                      <select value={tChecklist.camillaAnclajePiso} onChange={e => setTChecklist({ ...tChecklist, camillaAnclajePiso: e.target.value as any })} className={modalSelectSmClass}>
                        <option value="Operativo">Operativo</option>
                        <option value="No Operativo">No Operativo</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2">Equipos Médicos Críticos</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    {[
                      { k: 'fijacionDesfibrilador', l: 'Fijación Desfibrilador' },
                      { k: 'fijacionMonitorSignos', l: 'Monitor Signos' },
                      { k: 'fijacionBombaInfusion', l: 'Bomba Infusión' },
                      { k: 'fijacionBombaAspiracion', l: 'Bomba Aspiración' },
                    ].map(item => (
                      <div key={item.k}>
                        <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{item.l}</label>
                        <select
                          value={(tChecklist as any)[item.k]}
                          onChange={e => setTChecklist({ ...tChecklist, [item.k]: e.target.value as any })}
                          className={modalSelectSmClass}
                        >
                          <option value="Operativo">Operativo</option>
                          <option value="No Operativo">No Operativo</option>
                          <option value="No Aplica">No Aplica</option>
                        </select>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2">Bioseguridad y Cabina</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs text-slate-700 dark:text-slate-200">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Gavetas Almacenaje</label>
                      <select value={tChecklist.gavetasAlmacenamiento} onChange={e => setTChecklist({ ...tChecklist, gavetasAlmacenamiento: e.target.value as any })} className={modalSelectSmClass}>
                        <option value="Operativo">Operativo</option>
                        <option value="No Operativo">No Operativo</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Cinturón Cabecera</label>
                      <select value={tChecklist.cinturonAsientoCabecera} onChange={e => setTChecklist({ ...tChecklist, cinturonAsientoCabecera: e.target.value as any })} className={modalSelectSmClass}>
                        <option value="Operativo">Operativo</option>
                        <option value="No Operativo">No Operativo</option>
                      </select>
                    </div>
                    <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-700/80 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                      <input type="checkbox" checked={tChecklist.cabinaLimpiaDesinfectada} onChange={e => setTChecklist({ ...tChecklist, cabinaLimpiaDesinfectada: e.target.checked })} className="w-4 h-4 accent-teal-600 rounded" />
                      <span>Cabina Desinfectada</span>
                    </label>
                    <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-700/80 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                      <input type="checkbox" checked={tChecklist.oxigenoCilindroLleno} onChange={e => setTChecklist({ ...tChecklist, oxigenoCilindroLleno: e.target.checked })} className="w-4 h-4 accent-teal-600 rounded" />
                      <span>Oxígeno Lleno</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Vista previa de firmas digitales registradas (TENS) */}
              {(turnoTensEditando.tensSaliente?.firmaUrl || turnoTensEditando.tensEntrante?.firmaUrl) && (
                <div className="border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
                  <span className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Firmas Electrónicas Registradas (TENS)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-center">
                      <span className="block text-[10px] font-bold text-slate-500 mb-1">Firma TENS Saliente</span>
                      {turnoTensEditando.tensSaliente?.firmaUrl ? (
                        <img
                          src={turnoTensEditando.tensSaliente.firmaDataUrl || turnoTensEditando.tensSaliente.firmaUrl}
                          alt="Firma TENS Saliente"
                          className="h-16 mx-auto object-contain"
                        />
                      ) : (
                        <span className="text-[11px] text-slate-400 italic block py-5">Sin firma</span>
                      )}
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-center">
                      <span className="block text-[10px] font-bold text-slate-500 mb-1">Firma TENS Entrante</span>
                      {turnoTensEditando.tensEntrante?.firmaUrl ? (
                        <img
                          src={turnoTensEditando.tensEntrante.firmaDataUrl || turnoTensEditando.tensEntrante.firmaUrl}
                          alt="Firma TENS Entrante"
                          className="h-16 mx-auto object-contain"
                        />
                      ) : (
                        <span className="text-[11px] text-slate-400 italic block py-5">Sin firma</span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => abrirModalEliminarDesdeModal(turnoTensEditando, 'tens')}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-xs font-bold transition-colors border border-rose-200 dark:border-rose-500/30"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Eliminar Registro / Turno</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTurnoTensEditando(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isProcessing}
                    className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-md disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" />
                    <span>{isProcessing ? "Guardando..." : "Guardar Modificación TENS"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Confirmación de Eliminación */}
      {turnoEliminando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700/80">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-4">
              <Trash2 className="w-6 h-6" />
            </div>

            <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1">
              {turnoEliminando.tipo === 'conductor' && "¿Eliminar Registro de Conductor?"}
              {turnoEliminando.tipo === 'tens' && "¿Eliminar Registro de TENS?"}
              {turnoEliminando.tipo === 'todo' && "¿Eliminar Documento Completo?"}
            </h3>

            <div className="text-xs text-slate-600 dark:text-slate-300 mb-4 leading-relaxed space-y-2">
              <p>
                Móvil: <strong className="font-mono">{turnoEliminando.turno.patente}</strong> • Folio: <strong className="font-mono">{turnoEliminando.turno.codigoFolio}</strong>
              </p>

              {turnoEliminando.tipo === 'conductor' && (
                <div className="p-3 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-xl text-rose-900 dark:text-rose-200">
                  <p className="font-semibold mb-1">Se eliminará únicamente la entrega del Conductor:</p>
                  <p className="text-[11px] opacity-90">
                    El registro de cabina sanitaria del TENS se conservará intacto. El turno pasará a estado <em>Pendiente Conductor</em>.
                  </p>
                </div>
              )}

              {turnoEliminando.tipo === 'tens' && (
                <div className="p-3 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-xl text-rose-900 dark:text-rose-200">
                  <p className="font-semibold mb-1">Se eliminará únicamente la entrega del TENS:</p>
                  <p className="text-[11px] opacity-90">
                    El registro técnico-mecánico del Conductor se conservará intacto. El turno pasará a estado <em>Pendiente TENS</em>.
                  </p>
                </div>
              )}

              {turnoEliminando.tipo === 'todo' && (
                <div className="p-3 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-xl text-rose-900 dark:text-rose-200">
                  <p className="text-[11px] opacity-90">
                    Esta acción eliminará el turno por completo de la base de datos junto con todos los registros vinculados.
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => setTurnoEliminando(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={confirmarEliminacionTurno}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>
                  {isProcessing
                    ? "Eliminando..."
                    : turnoEliminando.tipo === 'conductor'
                    ? "Sí, Eliminar solo Conductor"
                    : turnoEliminando.tipo === 'tens'
                    ? "Sí, Eliminar solo TENS"
                    : "Sí, Eliminar Todo"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
