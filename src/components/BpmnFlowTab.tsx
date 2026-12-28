import React, { useState, useMemo, useRef } from 'react';
import {
  Compass,
  CheckCircle2,
  Users,
  ShieldCheck,
  Layers,
  Navigation,
} from 'lucide-react';

/* ══════════════════════════════════════════════════════════════════
   FLUJOGRAMA HÍBRIDO BPMN — ENTREGA DE TURNO AMBULANCIAS
   Hospital de Villarrica · Arquitectura matricial (5 Fases × 5 Carriles)
   Filtros de ruta, inspector horizontal 100% ancho, Modo Claro & Oscuro
══════════════════════════════════════════════════════════════════ */

type Tone = 'info' | 'teal' | 'violet' | 'warning' | 'success' | 'danger';
type ShapeType = 's' | 'e' | 'a' | 'd' | 'doc' | 'db' | 'n';

interface RawNode {
  id: string;
  s: number;
  c: number;
  l: number;
  r?: number;
  span?: number;
  dy?: number;
  h?: number;
  t: ShapeType;
  tone: Tone;
  label: string;
  symbolLabel: string;
  code: string;
  title: string;
  lane: string;
  summary: string;
  whereInApp: string;
  actions: string[];
  roles: string[];
  rules: string;
}

interface PositionedNode extends RawNode {
  x: number;
  y: number;
  w2: number;
  h: number;
  cx: number;
  cy: number;
}

interface EdgeDef {
  id: string;
  from: string;
  to: string;
  tone: Tone;
  kind?: 'r_l' | 'b_t' | 't_b' | 'b_l' | 'r_t' | 'r_b' | 'u_l' | 'l_r_corr';
  dash?: boolean;
  label?: string;
  fromDiamond?: 'r' | 'b';
}

const P = 182;
const NW = 142;
const NH = 60;
const LH = 150;
const HB = 48;
const RT = [14, 80];

const LANES = [
  { id: 'l0', title: 'Acceso y Control de Turno', sub: 'RUN · Perfil · Horario', accent: 'var(--mf-tone-info-text)' },
  { id: 'l1', title: 'Conductor (Técnico-Mecánico)', sub: 'Fluidos · AdBlue · Firmas', accent: 'var(--mf-accent)' },
  { id: 'l2', title: 'TENS (Cabina Sanitaria)', sub: 'Fijaciones · Equipos · O2', accent: 'var(--mf-tone-teal-text)' },
  { id: 'l3', title: 'Auditoría, Novedades y PDF', sub: 'Filtros · Consolidación · Taller', accent: 'var(--mf-tone-violet-text)' },
  { id: 'l4', title: 'Flota, Nómina y Contingencia', sub: 'Móviles · Usuarios · Papel', accent: 'var(--mf-tone-warning-text)' },
];

const SECTIONS = [
  { num: '1', label: 'Inicio y Acceso', cols: 2 },
  { num: '2', label: 'Entrega Conductor', cols: 3 },
  { num: '3', label: 'Entrega TENS y Enlace', cols: 3 },
  { num: '4', label: 'Auditoría y Acta PDF', cols: 3 },
  { num: '5', label: 'Novedades y Soporte', cols: 3 },
];

const SECTION_X: number[] = [];
let _cursorX = 10;
SECTIONS.forEach((sec) => {
  SECTION_X.push(_cursorX);
  _cursorX += sec.cols * P + 26;
});
const CANVAS_W = _cursorX + 14;
const CANVAS_H = HB + LANES.length * LH + 18;

const FLOW_ROUTES = [
  {
    id: 'all',
    label: 'Flujo Completo',
    shortDesc:
      'Ciclo oficial completo en 5 fases y 5 carriles: autenticación por RUN, pauta Conductor, pauta TENS, vinculación automática, trazabilidad y Actas PDF, novedades, flota, nómina y contingencia.',
    nodes: [
      'start', 'login_run', 'rule_shifts', 'contingency_doc',
      'form_cond', 'check_cond', 'sig_cond', 'dec_nov_cond',
      'form_tens', 'check_tens', 'dec_autolink', 'auto_merge', 'sig_tens',
      'audit_panel', 'consolidate_pairs', 'pdf_acta', 'end_accredited',
      'nov_manage', 'fleet_admin', 'users_admin', 'rule_names',
    ],
    edges: [
      'e_start_login', 'e_login_cond', 'e_login_tens', 'e_login_cont',
      'e_cond_check', 'e_check_sigc', 'e_sigc_decn', 'e_decn_nov', 'e_decn_autolink',
      'e_tens_check', 'e_check_sigt', 'e_sigt_autolink', 'e_autolink_merge', 'e_autolink_audit',
      'e_merge_audit', 'e_audit_cons', 'e_audit_pdf', 'e_cons_pdf', 'e_pdf_end',
      'e_nov_audit', 'e_fleet_cond', 'e_users_login',
    ],
  },
  {
    id: 'standard',
    label: 'Ruta Estándar (Conductor + TENS)',
    shortDesc:
      'Inicio → Ingreso por RUN → Inspección Conductor + 2 Firmas → Inspección TENS + 2 Firmas → Vinculación Automática → Auditoría y Acta PDF con 4 firmas.',
    nodes: [
      'start', 'login_run', 'rule_shifts',
      'form_cond', 'check_cond', 'sig_cond',
      'form_tens', 'check_tens', 'sig_tens', 'dec_autolink', 'auto_merge',
      'audit_panel', 'pdf_acta', 'end_accredited',
    ],
    edges: [
      'e_start_login', 'e_login_cond', 'e_login_tens',
      'e_cond_check', 'e_check_sigc', 'e_sigc_decn', 'e_decn_autolink',
      'e_tens_check', 'e_check_sigt', 'e_sigt_autolink', 'e_autolink_merge',
      'e_merge_audit', 'e_audit_pdf', 'e_pdf_end',
    ],
  },
  {
    id: 'autolink',
    label: 'Vinculación Automática y Consolidación',
    shortDesc:
      'Cruce automático por Patente + Día + Tipo de Turno (Diurno / Día / Noche) cuando Conductor y TENS ingresan por separado, más consolidación en 1 clic de pares históricos.',
    nodes: [
      'sig_cond', 'sig_tens', 'dec_autolink', 'auto_merge',
      'audit_panel', 'consolidate_pairs', 'pdf_acta', 'end_accredited',
    ],
    edges: [
      'e_decn_autolink', 'e_sigt_autolink', 'e_autolink_merge', 'e_autolink_audit',
      'e_merge_audit', 'e_audit_cons', 'e_cons_pdf', 'e_audit_pdf', 'e_pdf_end',
    ],
  },
  {
    id: 'novedades',
    label: 'Novedades y Escalado a Taller / Calidad',
    shortDesc:
      'Detección de alertas críticas (aceite, AdBlue, neumáticos, luces, sujeciones, equipos biomédicos) → creación automática en Novedades → seguimiento hasta resolución.',
    nodes: [
      'form_cond', 'check_cond', 'dec_nov_cond', 'check_tens',
      'nov_manage', 'audit_panel', 'fleet_admin',
    ],
    edges: [
      'e_cond_check', 'e_check_sigc', 'e_sigc_decn', 'e_decn_nov', 'e_nov_audit', 'e_fleet_cond',
    ],
  },
  {
    id: 'admin_cont',
    label: 'Nómina, Flota y Contingencia Papel',
    shortDesc:
      'Administración formal de funcionarios (Nombres + 2 Apellidos obligatorios con propagación retroactiva), control de ambulancias operativas y descarga de pautas en papel.',
    nodes: [
      'login_run', 'contingency_doc', 'fleet_admin', 'users_admin', 'rule_names', 'audit_panel',
    ],
    edges: [
      'e_login_cont', 'e_fleet_cond', 'e_users_login',
    ],
  },
];

function makeNode(cfg: RawNode): PositionedNode {
  const nx = SECTION_X[cfg.s] + 14 + cfg.c * P;
  const ny = HB + cfg.l * LH + RT[cfg.r || 0];
  let x = nx;
  let y = ny;
  let w2 = (cfg.span || 1) * P - 40;
  let h = NH;

  if (cfg.t === 'd') {
    x = nx;
    y = HB + cfg.l * LH + RT[cfg.r || 0] - 8 + (cfg.dy || 0);
    w2 = NW;
    h = 78;
  } else if (cfg.t === 's' || cfg.t === 'e') {
    x = nx + NW / 2 - 16;
    y = ny + NH / 2 - 16;
    w2 = 32;
    h = 32;
  } else if (cfg.t === 'n') {
    h = cfg.h || 54;
  }

  return {
    ...cfg,
    x,
    y,
    w2,
    h,
    cx: x + w2 / 2,
    cy: y + h / 2,
  };
}

const RAW_NODES: RawNode[] = [
  // ── SECCIÓN 1: INICIO Y ACCESO ───────────────────────────────────
  {
    id: 'start', s: 0, c: 0, l: 0, r: 0, t: 's', tone: 'info',
    label: 'Cambio de Turno Ambulancia',
    symbolLabel: '○ Inicio BPMN',
    code: 'INICIO',
    title: 'Inicio de Cambio de Turno en Móvil',
    lane: 'Carril 1 · Acceso y Control de Turno',
    summary:
      'Inicio formal del relevo entre personal saliente y entrante en cualquiera de las 3 jornadas oficiales del Hospital de Villarrica.',
    whereInApp: 'Punto de partida operativo en base de ambulancias o estación clínica.',
    actions: [
      'Conductor saliente y entrante verifican estado técnico-mecánico y niveles del móvil.',
      'TENS saliente y entrante verifican cabina sanitaria, sujeciones, equipos biomédicos y oxígeno.',
    ],
    roles: ['Conductor', 'TENS', 'Transporte', 'Calidad', 'Administrador'],
    rules: 'Todo relevo debe respaldarse digitalmente con firmas manuscritas de ambos funcionarios para Acreditación de Calidad.',
  },
  {
    id: 'login_run', s: 0, c: 1, l: 0, r: 0, t: 'a', tone: 'info',
    label: 'Ingreso Seguro por RUN y Perfil',
    symbolLabel: '▭ Actividad',
    code: 'ETAPA 01 · ACCESO',
    title: 'Autenticación Institucional por RUN',
    lane: 'Carril 1 · Acceso y Control de Turno',
    summary:
      'Acceso directo con RUN chileno y contraseña personal. El aplicativo dirige automáticamente a cada funcionario a su módulo según su rol.',
    whereInApp: 'Pantalla de Inicio de Sesión (LoginView).',
    actions: [
      'Acepta RUN con o sin puntos y guión.',
      'Redirige a Turno Conductor, Turno TENS o Auditoría & Turnos según el perfil activo.',
      'Permite cambiar la contraseña personal desde el botón de llave en la barra superior.',
    ],
    roles: ['Todos los perfiles activos'],
    rules: 'Cuentas dadas de baja quedan bloqueadas automáticamente preservando su historial de firmas.',
  },
  {
    id: 'rule_shifts', s: 0, c: 0, l: 0, r: 1, span: 2, t: 'n', tone: 'warning',
    label: '3 Jornadas Oficiales: Diurno (08:00–17:00), Día (08:00–20:00) y Noche (20:00–08:00).',
    symbolLabel: '┆ Regla Horaria',
    code: 'TRAZABILIDAD',
    title: 'Franjas Horarias Oficiales de Turno',
    lane: 'Carril 1 · Acceso y Control de Turno',
    summary:
      'El sistema evalúa automáticamente si la hora de registro coincide con la ventana horaria del turno declarado (En horario vs. Fuera de franja).',
    whereInApp: 'Selector de Tipo de Turno en formularios y trazabilidad en Auditoría & Turnos.',
    actions: [
      'Diurno (08:00 – 17:00): jornada 9h administrativa/operativa.',
      'Turno Día (08:00 – 20:00) y Turno Noche (20:00 – 08:00): cobertura continua 24/7.',
    ],
    roles: ['Validación automática del sistema'],
    rules: 'Garantiza trazabilidad auditable de puntualidad y cobertura en los tres regímenes de turno.',
  },
  {
    id: 'contingency_doc', s: 0, c: 1, l: 4, r: 0, t: 'doc', tone: 'warning',
    label: 'Contingencia PDF Imprimible',
    symbolLabel: '⎘ Documento Papel',
    code: 'CONTINGENCIA',
    title: 'Formularios de Contingencia Imprimibles (PDF)',
    lane: 'Carril 5 · Flota, Nómina y Contingencia',
    summary:
      'Pautas oficiales en blanco (CONT-COND-01 y CONT-TENS-02) sincronizadas con las últimas variables (incl. AdBlue y sujeciones actualizadas) ante corte de luz o internet.',
    whereInApp: 'Barra superior → Contingencia (disponible para todos los perfiles).',
    actions: [
      'Descarga PDF oficial en 1 hoja para Conductor (mecánica) y TENS (cabina sanitaria).',
      'Permite regularizar posteriormente el registro en la plataforma una vez restablecido el servicio.',
    ],
    roles: ['Todos los perfiles'],
    rules: 'Asegura continuidad operacional 100 % ante caídas eléctricas o de conectividad.',
  },

  // ── SECCIÓN 2: ENTREGA CONDUCTOR ─────────────────────────────────
  {
    id: 'form_cond', s: 1, c: 0, l: 1, r: 0, t: 'a', tone: 'info',
    label: 'Identificación Móvil, Fecha y Odómetro',
    symbolLabel: '▭ Actividad Conductor',
    code: 'COND · PASO 1',
    title: 'Apertura de Entrega de Turno Conductor',
    lane: 'Carril 2 · Conductor (Técnico-Mecánico)',
    summary:
      'Selección de ambulancia, fecha/hora de entrega, kilometraje actual (odómetro), tipo de turno y vinculación opcional a turno TENS abierto.',
    whereInApp: 'Menú superior → Turno Conductor.',
    actions: [
      'Pre-carga automáticamente el último kilometraje registrado de la ambulancia.',
      'Permite vincular manualmente a un turno TENS pendiente (formato Patente — Móvil • Nombre • Fecha • Turno, sin folio).',
      'Muestra alerta de vinculación automática si ya existe un registro TENS coincidente.',
    ],
    roles: ['Conductor', 'Transporte', 'Calidad', 'Administrador'],
    rules: 'El kilometraje actualizado se sincroniza con la ficha del móvil en Flota Móviles.',
  },
  {
    id: 'check_cond', s: 1, c: 1, l: 1, r: 0, t: 'a', tone: 'info',
    label: 'Pauta Mecánica, Fluidos y AdBlue',
    symbolLabel: '▭ Revisión Técnica',
    code: 'COND · PASO 2',
    title: 'Inspección Técnico-Mecánica y Niveles',
    lane: 'Carril 2 · Conductor (Técnico-Mecánico)',
    summary:
      'Verificación estructurada de cinturones de cabina, documentación legal, fluidos (aceite, refrigerante, frenos, combustible, AdBlue), neumáticos, luces/balizas y equipamiento.',
    whereInApp: 'Turno Conductor → Secciones 2 a 5.',
    actions: [
      'Evalúa Sistema AdBlue con 4 estados: Normal, Bajo, Crítico y No Aplica.',
      'Verifica cinturones conductor/copiloto, permiso de circulación, revisión técnica y prueba en ruta.',
      'Resalta visualmente en ámbar o rojo cualquier condición anómala detectada.',
    ],
    roles: ['Conductor', 'Transporte', 'Calidad', 'Administrador'],
    rules: 'Las condiciones Bajo, Crítico, Malo o No Operativo disparan automáticamente alertas de Novedad.',
  },
  {
    id: 'sig_cond', s: 1, c: 2, l: 1, r: 0, t: 'doc', tone: 'info',
    label: '2 Firmas Digitales Obligatorias (Cond.)',
    symbolLabel: '⎘ Validación Firmas',
    code: 'COND · PASO 3',
    title: 'Firmas Digitales de Conductor Saliente y Entrante',
    lane: 'Carril 2 · Conductor (Técnico-Mecánico)',
    summary:
      'Captura manuscrita en pantalla táctil o mouse sobre lienzo blanco oficial para garantizar nitidez en el Acta PDF.',
    whereInApp: 'Turno Conductor → Sección 6 (Firmas Digitales).',
    actions: [
      'Selecciona Conductor Saliente y Entrante desde la nómina formal en mayúsculas.',
      'Bloquea el guardado si falta cualquiera de las dos firmas o si solo hubo un toque sin trazo real.',
      'Respalda cada firma con copia local segura y almacenamiento oficial para el PDF.',
    ],
    roles: ['Conductor', 'Transporte', 'Calidad', 'Administrador'],
    rules: 'Ningún documento de Conductor puede registrarse ni regularizarse sin ambas firmas manuscritas.',
  },
  {
    id: 'dec_nov_cond', s: 1, c: 2, l: 1, r: 1, t: 'd', tone: 'danger',
    label: '¿Anomalía o Falla?',
    symbolLabel: '◇ Decisión BPMN',
    code: 'ALERTA MECÁNICA',
    title: '¿Se Detectó Anomalía Mecánica o de Seguridad?',
    lane: 'Carril 2 · Conductor (Técnico-Mecánico)',
    summary:
      'Evalúa automáticamente los ítems marcados en estado Bajo, Crítico, Malo o No Operativo para generar ticket de Novedad sin intervención manual.',
    whereInApp: 'Evaluación automática al guardar el formulario de Conductor o TENS.',
    actions: [
      'Rama SÍ: crea registro de Novedad con criticidad (media, alta o crítica) asignado a Transporte o Calidad.',
      'Marca el estado del turno como "Con Novedades" para visibilidad inmediata en Auditoría.',
      'Rama NO: el turno avanza normalmente hacia su vinculación o cierre completo.',
    ],
    roles: ['Generación automática del sistema'],
    rules: 'Asegura que ninguna falla de seguridad vehicular o clínica quede solo en texto libre.',
  },

  // ── SECCIÓN 3: ENTREGA TENS Y VINCULACIÓN ────────────────────────
  {
    id: 'form_tens', s: 2, c: 0, l: 2, r: 0, t: 'a', tone: 'teal',
    label: 'Móvil, Fecha y Turno Cabina TENS',
    symbolLabel: '▭ Actividad TENS',
    code: 'TENS · PASO 1',
    title: 'Apertura de Entrega Cabina Sanitaria (TENS)',
    lane: 'Carril 3 · TENS (Cabina Sanitaria)',
    summary:
      'Registro de ambulancia, fecha/hora, tipo de turno y vinculación manual o automática con la entrega de Conductor correspondiente.',
    whereInApp: 'Menú superior → Turno TENS.',
    actions: [
      'Lista turnos pendientes de TENS mostrando Vehículo • Conductor • Fecha • Turno (sin folio).',
      'Si el funcionario deja "Crear Nuevo Registro Independiente", detecta automáticamente si ya existe un Conductor para ese móvil, día y turno.',
    ],
    roles: ['TENS', 'Transporte', 'Calidad', 'Administrador'],
    rules: 'Cualquier orden de ingreso (primero Conductor o primero TENS) converge en una sola acta oficial.',
  },
  {
    id: 'check_tens', s: 2, c: 1, l: 2, r: 0, t: 'a', tone: 'teal',
    label: 'Sujeciones, Equipos Biomédicos y O2',
    symbolLabel: '▭ Revisión Clínica',
    code: 'TENS · PASO 2',
    title: 'Pauta de Cabina Sanitaria y Equipamiento',
    lane: 'Carril 3 · TENS (Cabina Sanitaria)',
    summary:
      'Control de sujeción de camilla (superior, inferior, anclaje al piso), cinturones sanitarios, fijación de desfibrilador, monitor, bombas, bioseguridad y oxígeno.',
    whereInApp: 'Turno TENS → Secciones 2 y 3.',
    actions: [
      'Valida fijación segura de todos los equipos biomédicos críticos en cabina.',
      'Registra verificación de desinfección de cabina y stock de cilindros de oxígeno.',
      'Genera Novedades críticas o altas hacia Calidad si algún ítem figura No Operativo.',
    ],
    roles: ['TENS', 'Transporte', 'Calidad', 'Administrador'],
    rules: 'Cumple directamente con los verificadores de seguridad de traslado del estándar de Acreditación.',
  },
  {
    id: 'sig_tens', s: 2, c: 1, l: 2, r: 1, t: 'doc', tone: 'teal',
    label: '2 Firmas Digitales Obligatorias (TENS)',
    symbolLabel: '⎘ Validación Firmas',
    code: 'TENS · PASO 3',
    title: 'Firmas Digitales de TENS Saliente y Entrante',
    lane: 'Carril 3 · TENS (Cabina Sanitaria)',
    summary:
      'Validación manuscrita obligatoria de ambos TENS participantes en el relevo de cabina sanitaria.',
    whereInApp: 'Turno TENS → Sección 4 (Firmas Digitales).',
    actions: [
      'Exige trazo manuscrito real tanto del TENS Saliente como del TENS Entrante.',
      'Destaca en rojo el recuadro faltante junto al botón de guardado si falta alguna firma.',
    ],
    roles: ['TENS', 'Transporte', 'Calidad', 'Administrador'],
    rules: 'Sin ambas firmas no se permite registrar ni completar el documento clínico.',
  },
  {
    id: 'dec_autolink', s: 2, c: 2, l: 2, r: 0, t: 'd', tone: 'violet',
    label: '¿Coincide Móvil + Día + Turno?',
    symbolLabel: '◇ Decisión Automática',
    code: 'AUTO-ENLACE',
    title: 'Motor de Vinculación Automática',
    lane: 'Carril 3 · TENS (Cabina Sanitaria)',
    summary:
      'Al guardar cualquier entrega, el sistema busca en tiempo real si ya existe la contraparte pendiente para la misma patente, fecha local y tipo de turno.',
    whereInApp: 'Ejecutado automáticamente al guardar Turno Conductor o Turno TENS.',
    actions: [
      'Rama SÍ: fusiona automáticamente ambos formularios en un solo turno Completo conservando las 4 firmas.',
      'Rama NO: crea el turno abierto (Pendiente TENS o Pendiente Conductor) esperando a su contraparte.',
    ],
    roles: ['Motor automático del sistema'],
    rules: 'Elimina registros divididos cuando los funcionarios olvidan seleccionar el turno pendiente.',
  },
  {
    id: 'auto_merge', s: 2, c: 2, l: 2, r: 1, t: 'a', tone: 'success',
    label: 'Unión en Registro Completo (4 Firmas)',
    symbolLabel: '▭ Fusión Automática',
    code: 'TURNO COMPLETO',
    title: 'Fusión Automática Conductor + TENS',
    lane: 'Carril 3 · TENS (Cabina Sanitaria)',
    summary:
      'Consolida en un único expediente la revisión mecánica, la revisión sanitaria, las observaciones, novedades y las 4 firmas manuscritas.',
    whereInApp: 'Notificación de confirmación inmediata tras guardar el segundo formulario.',
    actions: [
      'Cambia el estado a "Completo" (o mantiene "Con Novedades" si existía alguna alerta).',
      'Asocia todas las novedades al folio unificado.',
    ],
    roles: ['Automático (notifica a Conductor / TENS)'],
    rules: 'Garantiza integridad 1-a-1 entre inspección vehicular y sanitaria por turno.',
  },

  // ── SECCIÓN 4: AUDITORÍA Y ACTA PDF ──────────────────────────────
  {
    id: 'audit_panel', s: 3, c: 0, l: 3, r: 0, t: 'a', tone: 'violet',
    label: 'Auditoría, Panel de Filtros y Trazabilidad',
    symbolLabel: '▭ Supervisión',
    code: 'AUDITORÍA',
    title: 'Panel de Control, Filtros y Trazabilidad Horaria',
    lane: 'Carril 4 · Auditoría, Novedades y PDF',
    summary:
      'Tablero transversal para Calidad, Transporte y Administración con KPIs en vivo, selector segmentado de turnos, buscador, estado y rango de fechas Desde / Hasta.',
    whereInApp: 'Menú superior → Auditoría & Turnos.',
    actions: [
      'Filtra en 1 clic por tipo de turno (Diurno, Día, Noche o Todos los turnos).',
      'Filtra por búsqueda libre, estado de entrega y rango Desde / Hasta (con accesos Hoy, 7 días, Mes).',
      'Al hacer clic en Conductor o TENS de una fila, abre el formulario oficial completo precompletado.',
    ],
    roles: ['Calidad', 'Transporte', 'Administrador'],
    rules: 'Los indicadores de puntualidad ("en horario") se recalculan dinámicamente según el período filtrado.',
  },
  {
    id: 'consolidate_pairs', s: 3, c: 1, l: 3, r: 1, t: 'a', tone: 'violet',
    label: 'Consolidador de Pares Históricos',
    symbolLabel: '▭ Regularización',
    code: 'CONSOLIDACIÓN',
    title: 'Consolidación en 1 Clic de Pares Pendientes',
    lane: 'Carril 4 · Auditoría, Novedades y PDF',
    summary:
      'Detecta automáticamente pares históricos separados (uno solo Conductor y uno solo TENS) del mismo móvil, día y turno para unirlos sin perder firmas ni novedades.',
    whereInApp: 'Auditoría & Turnos → Panel superior (visible solo cuando existen pares coincidentes).',
    actions: [
      'Muestra cada par detectado (Patente, Fecha, Turno, Conductor + TENS).',
      'Permite unir pares individualmente o todos de una sola vez reasignando novedades al folio único.',
    ],
    roles: ['Transporte', 'Administrador'],
    rules: 'El panel desaparece automáticamente cuando no quedan registros divididos.',
  },
  {
    id: 'pdf_acta', s: 3, c: 1, l: 3, r: 0, t: 'doc', tone: 'success',
    label: 'Acta Oficial PDF con 4 Firmas',
    symbolLabel: '⎘ Documento Acreditación',
    code: 'ACTA PDF',
    title: 'Generación de Acta Oficial en PDF',
    lane: 'Carril 4 · Auditoría, Novedades y PDF',
    summary:
      'Exporta el documento institucional oficial listo para carpeta de Acreditación de Calidad con ambas pautas completas y grilla 2×2 de firmas manuscritas.',
    whereInApp: 'Auditoría & Turnos → Columna Acta → botón PDF.',
    actions: [
      'Incluye encabezado institucional, folio, fecha/hora, franja horaria, patente y odómetro.',
      'Incorpora detalle técnico-mecánico (incl. AdBlue), cabina sanitaria y observaciones.',
      'Renderiza las 4 firmas manuscritas con nombre oficial completo, RUT y fecha/hora.',
    ],
    roles: ['Calidad', 'Transporte', 'Administrador'],
    rules: 'Usa respaldo de imagen de firma de alta nitidez para evitar actas en blanco.',
  },
  {
    id: 'end_accredited', s: 3, c: 2, l: 3, r: 0, t: 'e', tone: 'success',
    label: 'Turno Acreditado y Respaldado',
    symbolLabel: '◎ Fin BPMN',
    code: 'CIERRE',
    title: 'Expediente Cerrado para Acreditación',
    lane: 'Carril 4 · Auditoría, Novedades y PDF',
    summary:
      'Cierre del ciclo oficial de entrega de turno con trazabilidad completa de personal, horarios, equipamiento y firmas verificables.',
    whereInApp: 'Disponible permanentemente en el historial oficial de Auditoría & Turnos.',
    actions: [
      'Acta consultable y re-descargable en cualquier momento para auditorías internas o externas.',
    ],
    roles: ['Calidad', 'Transporte', 'Administrador'],
    rules: 'La historia de entregas y firmas se conserva incluso ante bajas futuras de personal.',
  },

  // ── SECCIÓN 5: NOVEDADES, FLOTA Y NÓMINA ─────────────────────────
  {
    id: 'nov_manage', s: 4, c: 0, l: 3, r: 0, t: 'a', tone: 'danger',
    label: 'Gestión y Cierre de Novedades',
    symbolLabel: '▭ Seguimiento Taller',
    code: 'NOVEDADES',
    title: 'Gestión y Trazabilidad de Novedades',
    lane: 'Carril 4 · Auditoría, Novedades y PDF',
    summary:
      'Seguimiento de anomalías mecánicas o de cabina desde su reporte hasta la derivación a taller y resolución documentada.',
    whereInApp: 'Menú superior → Novedades.',
    actions: [
      'Filtra por patente, folio, estado (Pendiente, En Taller, Resuelta) y criticidad.',
      'Registra bitácora de gestiones y acciones correctivas con responsable y fecha.',
      'Solo el perfil Administrador puede eliminar novedades ingresadas por error.',
    ],
    roles: ['Gestión: Calidad, Transporte, Administrador', 'Eliminación: Solo Administrador'],
    rules: 'Restringir la eliminación exclusivamente al Administrador protege la integridad de auditoría.',
  },
  {
    id: 'fleet_admin', s: 4, c: 1, l: 4, r: 0, t: 'a', tone: 'warning',
    label: 'Mantenedor de Flota de Móviles',
    symbolLabel: '▭ Administración Flota',
    code: 'FLOTA',
    title: 'Control de Parque Automotriz y Móviles',
    lane: 'Carril 5 · Flota, Nómina y Contingencia',
    summary:
      'Registro oficial de ambulancias del establecimiento (patente, marca/modelo, kilometraje, estado operativo, en mantención o fuera de servicio).',
    whereInApp: 'Menú superior → Flota Móviles.',
    actions: [
      'Alimenta automáticamente los selectores de patente en Conductor, TENS y Auditoría.',
      'Mantiene actualizado el estado operativo de cada móvil.',
    ],
    roles: ['Transporte', 'Calidad', 'Administrador'],
    rules: 'Solo los móviles activos aparecen disponibles para registro de turnos.',
  },
  {
    id: 'users_admin', s: 4, c: 2, l: 4, r: 0, t: 'a', tone: 'violet',
    label: 'Nómina Usuarios (3 Campos + Claves)',
    symbolLabel: '▭ Administración RBAC',
    code: 'USUARIOS',
    title: 'Administración Formal de Usuarios y Accesos',
    lane: 'Carril 5 · Flota, Nómina y Contingencia',
    summary:
      'Alta, modificación de roles, asistencia directa de contraseñas y baja segura de funcionarios, con 3 campos obligatorios de nombre y actualización retroactiva.',
    whereInApp: 'Menú superior → Usuarios.',
    actions: [
      'Exige obligatoriamente Nombres, Apellido Paterno y Apellido Materno (formato oficial en mayúsculas).',
      'Al corregir un nombre, permite propagar el cambio retroactivamente a turnos y novedades históricas.',
      'Permite asignar o asistir contraseñas al instante y gestionar cuentas eliminadas sin perder historial.',
    ],
    roles: ['Transporte', 'Administrador', 'Consulta: Calidad'],
    rules: 'Garantiza formalidad nominal en actas PDF y continuidad de acceso para personal en terreno.',
  },
  {
    id: 'rule_names', s: 4, c: 1, l: 4, r: 1, span: 2, t: 'n', tone: 'info',
    label: 'Estándar nominal: Nombres + Apellido Paterno + Apellido Materno en MAYÚSCULAS en todo el sistema.',
    symbolLabel: '┆ Regla Formal',
    code: 'FORMALIDAD',
    title: 'Estándar Institucional de Nombres y Credenciales',
    lane: 'Carril 5 · Flota, Nómina y Contingencia',
    summary:
      'Toda persona ingresada al aplicativo cumple formato formal de 3 campos obligatorios, con preservación histórica ante bajas.',
    whereInApp: 'Aplicado transversalmente en Usuarios, formularios, Auditoría y PDF.',
    actions: [
      'Bloquea iniciales sueltas, dígitos o campos vacíos en creación de usuarios.',
      'Propagación retroactiva opcional sin afectar firmas ni credenciales.',
    ],
    roles: ['Validación obligatoria'],
    rules: 'Asegura uniformidad documental frente a revisiones de Calidad y SSASUR.',
  },
];

const NODES: PositionedNode[] = RAW_NODES.map(makeNode);
const NODE_MAP: Record<string, PositionedNode> = Object.fromEntries(NODES.map((n) => [n.id, n]));

const EDGES: EdgeDef[] = [
  { id: 'e_start_login', from: 'start', to: 'login_run', tone: 'info', kind: 'r_l' },
  { id: 'e_login_cond', from: 'login_run', to: 'form_cond', tone: 'info', kind: 'r_l', label: 'Conductor' },
  { id: 'e_login_tens', from: 'login_run', to: 'form_tens', tone: 'teal', kind: 'b_l', label: 'TENS' },
  { id: 'e_login_cont', from: 'login_run', to: 'contingency_doc', tone: 'warning', kind: 'b_t', dash: true, label: 'Sin red' },

  { id: 'e_cond_check', from: 'form_cond', to: 'check_cond', tone: 'info', kind: 'r_l' },
  { id: 'e_check_sigc', from: 'check_cond', to: 'sig_cond', tone: 'info', kind: 'r_l' },
  { id: 'e_sigc_decn', from: 'sig_cond', to: 'dec_nov_cond', tone: 'danger', kind: 'b_t' },
  { id: 'e_decn_nov', from: 'dec_nov_cond', to: 'nov_manage', tone: 'danger', kind: 'l_r_corr', dash: true, label: 'Sí · Crea Novedad', fromDiamond: 'b' },
  { id: 'e_decn_autolink', from: 'sig_cond', to: 'dec_autolink', tone: 'violet', kind: 'r_t', label: 'Guarda Cond.' },

  { id: 'e_tens_check', from: 'form_tens', to: 'check_tens', tone: 'teal', kind: 'r_l' },
  { id: 'e_check_sigt', from: 'check_tens', to: 'sig_tens', tone: 'teal', kind: 'b_t' },
  { id: 'e_sigt_autolink', from: 'sig_tens', to: 'dec_autolink', tone: 'teal', kind: 'r_l', label: 'Guarda TENS' },
  { id: 'e_autolink_merge', from: 'dec_autolink', to: 'auto_merge', tone: 'success', kind: 'b_t', label: 'Sí', fromDiamond: 'b' },
  { id: 'e_autolink_audit', from: 'dec_autolink', to: 'audit_panel', tone: 'warning', kind: 'r_l', dash: true, label: 'No (Pendiente)', fromDiamond: 'r' },
  { id: 'e_merge_audit', from: 'auto_merge', to: 'audit_panel', tone: 'success', kind: 'r_l', label: 'Completo' },

  { id: 'e_audit_cons', from: 'audit_panel', to: 'consolidate_pairs', tone: 'violet', kind: 'r_l', dash: true, label: 'Si hay pares' },
  { id: 'e_audit_pdf', from: 'audit_panel', to: 'pdf_acta', tone: 'success', kind: 'r_l' },
  { id: 'e_cons_pdf', from: 'consolidate_pairs', to: 'pdf_acta', tone: 'success', kind: 't_b' },
  { id: 'e_pdf_end', from: 'pdf_acta', to: 'end_accredited', tone: 'success', kind: 'r_l' },

  { id: 'e_nov_audit', from: 'nov_manage', to: 'audit_panel', tone: 'danger', kind: 'u_l', dash: true, label: 'Seguimiento' },
  { id: 'e_fleet_cond', from: 'fleet_admin', to: 'form_cond', tone: 'warning', kind: 'u_l', dash: true },
  { id: 'e_users_login', from: 'users_admin', to: 'login_run', tone: 'violet', kind: 'u_l', dash: true },
];

function getToneColors(tone: Tone) {
  return {
    bg: `var(--mf-tone-${tone}-bg)`,
    border: `var(--mf-tone-${tone}-border)`,
    text: `var(--mf-tone-${tone}-text)`,
  };
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function computeEdgePoints(edge: EdgeDef): {
  pts: [number, number][];
  labelPos: { x: number; y: number; anchor?: 'start' | 'middle' | 'end' } | null;
} {
  const A = NODE_MAP[edge.from];
  const B = NODE_MAP[edge.to];
  if (!A || !B) return { pts: [], labelPos: null };

  const aR = A.x + A.w2;
  const aB = A.y + A.h;
  const bL = B.x;
  const bB = B.y + B.h;

  let pts: [number, number][] = [];
  let labelPos: { x: number; y: number; anchor?: 'start' | 'middle' | 'end' } | null = null;

  switch (edge.kind) {
    case 'b_t':
      pts = [[A.cx, aB], [B.cx, B.y]];
      if (edge.label) {
        labelPos = { x: A.cx + 8, y: (aB + B.y) / 2, anchor: 'start' };
      }
      break;
    case 't_b':
      pts = [[A.cx, A.y], [B.cx, bB]];
      break;
    case 'b_l': {
      const dropX = A.cx;
      pts = [[dropX, aB], [dropX, B.cy], [bL, B.cy]];
      if (edge.label) {
        labelPos = { x: dropX + 8, y: B.cy - 8, anchor: 'start' };
      }
      break;
    }
    case 'r_t': {
      const topY = B.y - 14;
      pts = [[aR, A.cy], [B.cx, A.cy], [B.cx, B.y]];
      if (edge.label) {
        labelPos = { x: (aR + B.cx) / 2, y: Math.min(A.cy, topY) - 6, anchor: 'middle' };
      }
      break;
    }
    case 'l_r_corr': {
      const corrY = HB + 3 * LH - 6;
      pts = [[A.cx, aB], [A.cx, corrY], [B.cx, corrY], [B.cx, B.y]];
      if (edge.label) {
        labelPos = { x: (A.cx + B.cx) / 2, y: corrY - 7, anchor: 'middle' };
      }
      break;
    }
    case 'u_l': {
      // Subtle reference arrow along bottom rail
      const railY = CANVAS_H - 10;
      pts = [[A.cx, aB], [A.cx, railY], [B.cx, railY], [B.cx, bB]];
      if (edge.label) {
        labelPos = { x: (A.cx + B.cx) / 2, y: railY - 6, anchor: 'middle' };
      }
      break;
    }
    default: {
      if (Math.abs(A.cy - B.cy) < 3) {
        pts = [[aR, A.cy], [bL, B.cy]];
      } else {
        const xm = (aR + bL) / 2;
        pts = [[aR, A.cy], [xm, A.cy], [xm, B.cy], [bL, B.cy]];
      }
      if (edge.label) {
        labelPos =
          edge.fromDiamond === 'r'
            ? { x: aR + 8, y: A.cy - 8, anchor: 'start' }
            : { x: (aR + bL) / 2, y: A.cy - 8, anchor: 'middle' };
      }
      break;
    }
  }

  return { pts, labelPos };
}

export const BpmnFlowTab: React.FC = () => {
  const [activeRouteId, setActiveRouteId] = useState('all');
  const [selectedNodeId, setSelectedNodeId] = useState('dec_autolink');
  const [zoom, setZoom] = useState(0.95);
  const scrollWrapRef = useRef<HTMLDivElement | null>(null);

  const activeRoute = useMemo(
    () => FLOW_ROUTES.find((r) => r.id === activeRouteId) || FLOW_ROUTES[0],
    [activeRouteId]
  );

  const selectedNode = useMemo(
    () => NODE_MAP[selectedNodeId] || NODE_MAP.dec_autolink,
    [selectedNodeId]
  );

  const scrollToSection = (secIdx: number) => {
    const el = scrollWrapRef.current;
    if (!el) return;
    const targetLeft = Math.max(0, Math.round((SECTION_X[secIdx] - 8) * zoom));
    el.scrollTo({ left: targetLeft, behavior: 'smooth' });
  };

  const renderShape = (node: PositionedNode) => {
    const c = getToneColors(node.tone);
    const isSelected = selectedNodeId === node.id;
    const isIncluded = activeRoute.nodes.includes(node.id);
    const strokeCol = isSelected ? c.text : c.border;
    const { x, y, w2: w, h, cx, cy } = node;

    const commonProps = {
      key: node.id,
      className: `mf-node-group ${isSelected ? 'selected' : ''} ${!isIncluded ? 'dimmed' : ''}`,
      onClick: () => setSelectedNodeId(node.id),
      role: 'button' as const,
      tabIndex: 0,
      'aria-label': `${node.symbolLabel} — ${node.title}`,
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setSelectedNodeId(node.id);
        }
      },
    };

    const renderLines = (lines: string[], startCy: number, fs: number, extraStyle: React.CSSProperties = {}) => {
      const lh = fs + 3;
      const y0 = startCy - ((lines.length - 1) * lh) / 2;
      return (
        <text textAnchor="middle" fontSize={fs} className="mf-bpmn-txt" style={extraStyle}>
          {lines.map((line, idx) => (
            <tspan key={idx} x={cx} y={y0 + idx * lh} dominantBaseline="central">
              {line}
            </tspan>
          ))}
        </text>
      );
    };

    if (node.t === 's' || node.t === 'e') {
      const lines = wrapText(node.label, 20);
      return (
        <g {...commonProps}>
          <circle
            cx={cx}
            cy={cy}
            r="16"
            fill={c.bg}
            stroke={c.text}
            strokeWidth={node.t === 'e' ? (isSelected ? 4.4 : 3.5) : isSelected ? 2.8 : 1.8}
            className="mf-bpmn-sh"
          />
          {node.t === 'e' && (
            <circle cx={cx} cy={cy} r="10.5" fill="none" stroke={c.text} strokeWidth="1.2" opacity="0.65" />
          )}
          {renderLines(lines, cy + 32, 10, { fontWeight: 700 })}
        </g>
      );
    }

    if (node.t === 'd') {
      const lines = wrapText(node.label, 15);
      const pts = `${cx},${y} ${x + w},${cy} ${cx},${y + h} ${x},${cy}`;
      return (
        <g {...commonProps}>
          <polygon
            points={pts}
            fill="var(--mf-surface-card)"
            stroke={isSelected ? c.text : c.border}
            strokeWidth={isSelected ? 2.8 : 1.7}
            className="mf-bpmn-sh"
          />
          <polygon
            points={`${cx},${y + 3.5} ${x + w - 5},${cy} ${cx},${y + h - 3.5} ${x + 5},${cy}`}
            fill={c.bg}
            opacity="0.6"
            stroke="none"
          />
          {renderLines(lines, cy, 9.5, { fontWeight: 700 })}
        </g>
      );
    }

    if (node.t === 'doc') {
      const lines = wrapText(node.label, w > 220 ? 34 : 20);
      const pathD = `M ${x},${y} h ${w} v ${h - 9} c ${-w * 0.25},-10 ${-w * 0.25},10 ${-w * 0.5},0 s ${-w * 0.25},10 ${-w * 0.5},0 z`;
      return (
        <g {...commonProps}>
          <path
            d={pathD}
            fill={c.bg}
            stroke={strokeCol}
            strokeWidth={isSelected ? 2.8 : 1.65}
            className="mf-bpmn-sh"
          />
          {isSelected && <circle cx={x + w - 10} cy={y + 10} r="3.6" fill={c.text} />}
          {renderLines(lines, cy - 3, 10, { fontWeight: 700 })}
        </g>
      );
    }

    if (node.t === 'n') {
      const lines = wrapText(node.label, w > 200 ? 44 : 22);
      return (
        <g {...commonProps}>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            rx="10"
            fill={c.bg}
            fillOpacity="0.65"
            stroke={strokeCol}
            strokeWidth={isSelected ? 2.2 : 1.3}
            strokeDasharray="4 3"
          />
          {renderLines(lines, cy, 9.5, { fontStyle: 'italic' })}
        </g>
      );
    }

    const lines = wrapText(node.label, w > 200 ? 34 : 21);
    return (
      <g {...commonProps}>
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx="11"
          fill={c.bg}
          stroke={strokeCol}
          strokeWidth={isSelected ? 2.8 : 1.65}
          className="mf-bpmn-sh"
        />
        <rect x={x + 1} y={y + 1} width={w - 2} height="5" rx="4" fill={c.text} opacity="0.72" />
        {isSelected && <circle cx={x + w - 10} cy={y + 13} r="3.8" fill={c.text} />}
        {renderLines(lines, cy + 2, 10.2, { fontWeight: 700 })}
      </g>
    );
  };

  const selectedColors = getToneColors(selectedNode.tone);

  return (
    <>
      {/* BARRA 1: IR A SECCIÓN + ZOOM */}
      <div className="mf-panel mf-bpmn-nav-bar">
        <div className="mf-bpmn-sec-pills" role="navigation" aria-label="Saltar a fase del flujo">
          <span className="mf-bpmn-bar-label">
            <Navigation size={13} /> Ir a sección:
          </span>
          {SECTIONS.map((sec, idx) => (
            <button
              key={sec.num}
              type="button"
              className="mf-bpmn-sec-btn"
              onClick={() => scrollToSection(idx)}
            >
              {sec.num} · {sec.label}
            </button>
          ))}
        </div>

        <div className="mf-zoom-controls" aria-label="Control de zoom del diagrama">
          {[0.75, 0.95, 1.1].map((z) => (
            <button
              key={z}
              type="button"
              className={`mf-zoom-btn ${zoom === z ? 'active' : ''}`}
              onClick={() => setZoom(z)}
            >
              {Math.round(z * 100)}%
            </button>
          ))}
        </div>
      </div>

      {/* BARRA 2: RESALTAR RUTA OPERATIVA */}
      <div className="mf-panel mf-flow-toolbar">
        <div className="mf-route-pills" role="group" aria-label="Resaltar variante del flujo">
          <span
            style={{
              fontSize: '0.74rem',
              fontWeight: 700,
              color: 'var(--mf-text-secondary)',
              marginRight: '4px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <Compass size={14} /> Resaltar ruta:
          </span>
          {FLOW_ROUTES.map((route) => (
            <button
              key={route.id}
              type="button"
              className={`mf-route-pill ${activeRouteId === route.id ? 'active' : ''}`}
              onClick={() => {
                setActiveRouteId(route.id);
                if (!route.nodes.includes(selectedNodeId)) {
                  setSelectedNodeId(route.nodes[0]);
                }
              }}
            >
              {route.label}
            </button>
          ))}
        </div>
      </div>

      {/* LEYENDA UNIFICADA */}
      <div className="mf-panel mf-flow-legend">
        <span className="mf-legend-item">
          <span className="mf-legend-swatch" style={{ background: 'var(--mf-tone-info-bg)', borderColor: 'var(--mf-tone-info-text)' }} />
          Acceso / Conductor
        </span>
        <span className="mf-legend-item">
          <span className="mf-legend-swatch" style={{ background: 'var(--mf-tone-teal-bg)', borderColor: 'var(--mf-tone-teal-text)' }} />
          TENS (Cabina Sanitaria)
        </span>
        <span className="mf-legend-item">
          <span className="mf-legend-swatch" style={{ background: 'var(--mf-tone-violet-bg)', borderColor: 'var(--mf-tone-violet-text)' }} />
          Auto-Enlace / Auditoría
        </span>
        <span className="mf-legend-item">
          <span className="mf-legend-swatch" style={{ background: 'var(--mf-tone-success-bg)', borderColor: 'var(--mf-tone-success-text)' }} />
          Turno Completo / Acta PDF
        </span>
        <span className="mf-legend-item">
          <span className="mf-legend-swatch" style={{ background: 'var(--mf-tone-danger-bg)', borderColor: 'var(--mf-tone-danger-text)' }} />
          Alerta / Novedad
        </span>
        <span className="mf-legend-item">
          <span className="mf-legend-swatch" style={{ background: 'var(--mf-tone-warning-bg)', borderColor: 'var(--mf-tone-warning-text)' }} />
          Flota / Contingencia / Regla
        </span>
        <span className="mf-legend-divider" aria-hidden="true" />
        <span className="mf-legend-item" style={{ color: 'var(--mf-text-primary)' }}>
          ▭ actividad · ◇ decisión · ⎘ documento/firma · ┆ regla · ○ inicio / ◎ cierre
        </span>
      </div>

      {/* TABLERO HORIZONTAL BPMN CON CARRILES STICKY */}
      <div className="mf-panel mf-bpmn-board">
        <div className="mf-bpmn-board-badge">
          <span className="mf-bpmn-board-title">
            <span className="mf-bpmn-pulse-dot" />
            MODELO OPERATIVO AMBULANCIAS HOSPITAL DE VILLARRICA — {activeRoute.label}
          </span>
          <small>{activeRoute.shortDesc}</small>
        </div>

        <div className="mf-bpmn-wrap" ref={scrollWrapRef}>
          <div className="mf-bpmn-grid">
            <div className="mf-bpmn-lanes" style={{ paddingTop: `${Math.round(HB * zoom)}px` }}>
              {LANES.map((lane) => (
                <div
                  key={lane.id}
                  className="mf-bpmn-lane-cell"
                  style={{
                    height: `${Math.round(LH * zoom)}px`,
                    borderLeftColor: lane.accent,
                  }}
                >
                  <strong style={{ color: 'var(--mf-text-primary)' }}>{lane.title}</strong>
                  <small>{lane.sub}</small>
                </div>
              ))}
            </div>

            <svg
              className="mf-flow-svg"
              width={Math.round(CANVAS_W * zoom)}
              height={Math.round(CANVAS_H * zoom)}
              viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
              role="img"
              aria-label="Flujograma BPMN de Entrega de Turno de Ambulancias Hospital de Villarrica en 5 fases y 5 carriles"
            >
              <defs>
                {(
                  [
                    { id: 'info', color: 'var(--mf-tone-info-text)' },
                    { id: 'teal', color: 'var(--mf-tone-teal-text)' },
                    { id: 'violet', color: 'var(--mf-tone-violet-text)' },
                    { id: 'warning', color: 'var(--mf-tone-warning-text)' },
                    { id: 'success', color: 'var(--mf-tone-success-text)' },
                    { id: 'danger', color: 'var(--mf-tone-danger-text)' },
                  ] as const
                ).map((m) => (
                  <marker
                    key={m.id}
                    id={`amb-ar-${m.id}`}
                    viewBox="0 0 10 10"
                    refX="8.2"
                    refY="5"
                    markerWidth="6.5"
                    markerHeight="6.5"
                    orient="auto"
                  >
                    <path
                      d="M 2 1.5 L 8.2 5 L 2 8.5"
                      fill="none"
                      stroke={m.color}
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </marker>
                ))}
              </defs>

              {SECTIONS.map((sec, idx) => {
                const secW = sec.cols * P + 26;
                return (
                  <g key={sec.num}>
                    <rect
                      x={SECTION_X[idx]}
                      y="0"
                      width={secW}
                      height={CANVAS_H}
                      fill={idx % 2 === 1 ? 'var(--mf-surface-inset)' : 'var(--mf-surface-card)'}
                      opacity={idx % 2 === 1 ? '0.72' : '0.98'}
                    />
                    <rect x={SECTION_X[idx]} y="0" width={secW} height={HB - 4} fill="var(--mf-surface-elevated)" />
                    <rect x={SECTION_X[idx]} y={HB - 7} width={secW} height="3" fill="var(--mf-accent)" opacity="0.65" />
                    <text
                      x={SECTION_X[idx] + 12}
                      y={(HB - 5) / 2}
                      dominantBaseline="central"
                      className="mf-bpmn-sec-hd"
                    >
                      {sec.num} · {sec.label.toUpperCase()}
                    </text>
                  </g>
                );
              })}

              {Array.from({ length: LANES.length + 1 }).map((_, idx) => (
                <line
                  key={idx}
                  x1="0"
                  x2={CANVAS_W}
                  y1={HB + idx * LH}
                  y2={HB + idx * LH}
                  stroke="var(--mf-border-subtle)"
                  strokeWidth="1"
                />
              ))}

              {EDGES.map((edge) => {
                const { pts } = computeEdgePoints(edge);
                if (pts.length < 2) return null;
                const isIncluded = activeRoute.edges.includes(edge.id);
                const c = getToneColors(edge.tone);
                return (
                  <polyline
                    key={edge.id}
                    points={pts.map((p) => p.join(',')).join(' ')}
                    className={`mf-bpmn-edge ${edge.dash ? 'dash' : ''} ${
                      isIncluded ? (activeRouteId !== 'all' ? 'highlighted' : '') : 'dimmed'
                    }`}
                    stroke={c.text}
                    markerEnd={`url(#amb-ar-${edge.tone})`}
                  />
                );
              })}

              {NODES.map(renderShape)}

              {EDGES.map((edge) => {
                if (!edge.label) return null;
                const { labelPos } = computeEdgePoints(edge);
                if (!labelPos) return null;
                const isIncluded = activeRoute.edges.includes(edge.id);
                return (
                  <text
                    key={`lbl-${edge.id}`}
                    x={labelPos.x}
                    y={labelPos.y}
                    textAnchor={labelPos.anchor || 'middle'}
                    className="mf-bpmn-edge-lbl"
                    style={{ opacity: isIncluded ? 1 : 0.16 }}
                  >
                    {edge.label}
                  </text>
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      {/* INSPECTOR HORIZONTAL DE PROTOCOLO (100% ANCHO DEBAJO DEL TABLERO) */}
      <section className="mf-panel mf-bpmn-inspector-horiz" aria-live="polite">
        <div className="mf-bpmn-insp-col-main">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <span
              className="mf-inspector-badge"
              style={{ background: selectedColors.bg, borderColor: selectedColors.border, color: selectedColors.text }}
            >
              {selectedNode.symbolLabel} · {selectedNode.code}
            </span>
            <span style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--mf-text-secondary)' }}>
              {selectedNode.lane}
            </span>
          </div>
          <h3 className="mf-inspector-title" style={{ marginTop: '4px' }}>
            {selectedNode.title}
          </h3>
          <p className="mf-inspector-summary">{selectedNode.summary}</p>

          <div
            className="mf-inspector-block"
            style={{ background: selectedColors.bg, borderColor: selectedColors.border, marginTop: 'auto' }}
          >
            <div className="mf-inspector-block-title" style={{ color: selectedColors.text }}>
              <ShieldCheck size={13} /> Regla normativa y trazabilidad
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--mf-text-primary)', lineHeight: 1.45 }}>
              {selectedNode.rules}
            </div>
          </div>
        </div>

        <div className="mf-bpmn-insp-col">
          <div className="mf-inspector-block" style={{ height: '100%' }}>
            <div className="mf-inspector-block-title">
              <CheckCircle2 size={13} color={selectedColors.text} /> Acciones clave del paso
            </div>
            <ul className="mf-inspector-list">
              {selectedNode.actions.map((act, idx) => (
                <li key={idx}>{act}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mf-bpmn-insp-col">
          <div className="mf-inspector-block">
            <div className="mf-inspector-block-title">
              <Compass size={13} color={selectedColors.text} /> Dónde se ejecuta en el aplicativo
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--mf-text-primary)', lineHeight: 1.45, fontWeight: 600 }}>
              {selectedNode.whereInApp}
            </div>
          </div>

          <div className="mf-inspector-block" style={{ flex: 1 }}>
            <div className="mf-inspector-block-title">
              <Users size={13} color={selectedColors.text} /> Perfiles autorizados
            </div>
            <div className="mf-inspector-chips">
              {selectedNode.roles.map((r) => (
                <span key={r} className="mf-chip">
                  {r}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* TARJETAS DE ACCESO RÁPIDO A LAS VARIANTES */}
      <div className="mf-variants-grid">
        {FLOW_ROUTES.filter((r) => r.id !== 'all').map((route) => (
          <button
            key={route.id}
            type="button"
            className={`mf-panel mf-variant-card ${activeRouteId === route.id ? 'active' : ''}`}
            onClick={() => {
              setActiveRouteId(route.id);
              setSelectedNodeId(route.nodes[0]);
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
              <strong
                style={{
                  fontSize: '0.84rem',
                  color: activeRouteId === route.id ? 'var(--mf-accent)' : 'var(--mf-text-primary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Layers size={14} /> {route.label}
              </strong>
              <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--mf-text-secondary)' }}>
                {route.nodes.length} elementos
              </span>
            </div>
            <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--mf-text-secondary)', lineHeight: 1.45 }}>
              {route.shortDesc}
            </p>
          </button>
        ))}
      </div>
    </>
  );
};
