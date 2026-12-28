import React, { useState, useMemo } from 'react';
import {
  Database,
  Code2,
  ShieldCheck,
  Layers,
  GitCommitHorizontal,
  Lock,
} from 'lucide-react';

/* ══════════════════════════════════════════════════════════════════
   DIAGRAMA DE CLASES UML 2.5 — ARQUITECTURA DE ENTREGA DE TURNOS
   Exclusivo para el rol de Administrador
══════════════════════════════════════════════════════════════════ */

type Tone = 'info' | 'teal' | 'violet' | 'warning' | 'success' | 'danger';

interface UmlClassDef {
  id: string;
  stereotype: string;
  name: string;
  tone: Tone;
  x: number;
  y: number;
  w: number;
  h: number;
  collection: string;
  sourceFiles: string[];
  attributes: string[];
  methods: string[];
  responsibility: string;
  integrityRules: string;
}

interface UmlRelation {
  id: string;
  from: string;
  to: string;
  kind: 'composición' | 'agregación' | 'asociación' | 'dependencia';
  tone: Tone;
  pts: [number, number][];
  label?: { x: number; y: number; text: string };
  multStart?: { x: number; y: number; text: string };
  multEnd?: { x: number; y: number; text: string };
}

const UML_DOMAINS = [
  {
    id: 'all',
    label: 'Arquitectura Completa (8 clases)',
    shortDesc:
      'Modelo de dominio integral: Seguridad y Nómina, Flota de Ambulancias, Entregas de Turno, Pautas Conductor/TENS, Firmas Digitales y Novedades de Calidad.',
    classes: ['C_USER', 'C_LOOKUP', 'C_AMB', 'C_TURNO', 'C_SIG', 'C_CHECK_C', 'C_CHECK_T', 'C_NOV'],
    relations: ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7'],
  },
  {
    id: 'auth_users',
    label: 'Seguridad, RUN y Nómina',
    shortDesc:
      'Perfil de funcionarios con nombre estructurado en 3 campos, acceso por RUN y propagación retroactiva.',
    classes: ['C_USER', 'C_LOOKUP', 'C_TURNO'],
    relations: ['R1', 'R2'],
  },
  {
    id: 'handover_core',
    label: 'Núcleo Entrega de Turno y Firmas',
    shortDesc:
      'Documento unificado de turno (auto-vinculado por móvil + día + turno), pautas mecánicas/sanitarias y firmas obligatorias.',
    classes: ['C_AMB', 'C_TURNO', 'C_SIG', 'C_CHECK_C', 'C_CHECK_T'],
    relations: ['R3', 'R4', 'R5', 'R6'],
  },
  {
    id: 'quality_ops',
    label: 'Auditoría, Novedades y Taller',
    shortDesc:
      'Escalado automático de fallas desde Conductor o TENS hacia Novedades con reasignación al consolidar pares.',
    classes: ['C_AMB', 'C_TURNO', 'C_NOV'],
    relations: ['R3', 'R7'],
  },
];

const UML_CLASSES: UmlClassDef[] = [
  {
    id: 'C_USER',
    stereotype: '«Auth / RBAC»',
    name: 'AppUser',
    tone: 'danger',
    x: 24, y: 24, w: 280, h: 244,
    collection: 'usuarios/{uid} + Firebase Auth',
    sourceFiles: ['src/views/MantenedorUsuariosView.tsx', 'src/utils/authUtils.ts', 'src/context/AuthContext.tsx'],
    attributes: [
      '+ id: string (UID)',
      '+ nombre: string (MAYÚSCULAS 3+)',
      '+ rut: string (XX.XXX.XXX-X)',
      '+ rol: conductor|tens|transporte|calidad|admin',
      '+ activo: boolean / eliminado: boolean',
      '# passwordEncrypted / passwordHash',
    ],
    methods: [
      '+ validateStructuredName(n, ap, am)',
      '+ propagarCambioNombreUsuario()',
      '+ eliminarCuentaUsuario() / reactivar()',
    ],
    responsibility:
      'Gobierna la identidad, roles RBAC y asistencia de contraseñas de todos los funcionarios del Hospital de Villarrica.',
    integrityRules:
      'Exige Nombres + Apellido Paterno + Apellido Materno en todo alta o cambio de nombre. Las bajas bloquean acceso futuro conservando actas y firmas históricas.',
  },
  {
    id: 'C_LOOKUP',
    stereotype: '«Index · Acceso RUN»',
    name: 'RutLookup',
    tone: 'violet',
    x: 368, y: 24, w: 266, h: 244,
    collection: 'rut_lookup/{cleanRut}',
    sourceFiles: ['src/firebase/firestoreService.ts', 'src/views/LoginView.tsx'],
    attributes: [
      '+ id: string (solo dígitos + k)',
      '+ authEmail: string',
      '+ nombre: string',
      '+ bloqueado?: boolean',
      '+ motivoBloqueo?: string',
      '+ actualizadoEn: Timestamp',
    ],
    methods: [
      '+ resolveAuthEmail(rutInput)',
      '+ saveRutLookup(rut, email, nom)',
      '+ verificarRutBloqueado(rut)',
    ],
    responsibility:
      'Permite inicio de sesión directo e infalible con RUN sin depender de que el funcionario recuerde su correo electrónico.',
    integrityRules:
      'Se sincroniza automáticamente al crear usuario, forzar contraseña o actualizar nombre formal.',
  },
  {
    id: 'C_AMB',
    stereotype: '«Entity · Flota»',
    name: 'Ambulancia',
    tone: 'warning',
    x: 698, y: 24, w: 282, h: 244,
    collection: 'ambulancias/{patente}',
    sourceFiles: ['src/views/MantenedorMovilesView.tsx', 'src/firebase/firestoreService.ts'],
    attributes: [
      '+ patente: string (PK)',
      '+ nombreMovil: string (ej. MERCEDES)',
      '+ modelo / anio: string | number',
      '+ kilometrajeActual: number',
      '+ estado: operativa|mantencion|fuera',
      '+ activo / eliminado?: boolean',
    ],
    methods: [
      '+ subscribeAmbulancias()',
      '+ saveAmbulancia(amb)',
      '+ eliminarAmbulancia(patente)',
    ],
    responsibility:
      'Catálogo oficial de móviles de la Unidad de Transporte que abastece selectores, odómetro inicial y reportes.',
    integrityRules:
      'Cada patente es única; al registrar entrega de Conductor se preserva la trazabilidad del kilometraje.',
  },
  {
    id: 'C_TURNO',
    stereotype: '«Aggregate Root»',
    name: 'TurnoEntrega',
    tone: 'success',
    x: 356, y: 342, w: 332, h: 274,
    collection: 'entregas_turno/{folioId}',
    sourceFiles: ['src/views/DashboardGestionView.tsx', 'src/firebase/firestoreService.ts', 'src/utils/shiftUtils.ts'],
    attributes: [
      '+ id / codigoFolio: string',
      '+ patente: string (FK Ambulancia)',
      '+ fecha: ISOString / kilometraje: number',
      '+ turnoTipo: Diurno | Día | Noche',
      '+ estado: completo|pendiente_*|con_novedades',
      '+ conductorSaliente / Entrante?: SignatureData',
      '+ tensSaliente / Entrante?: SignatureData',
    ],
    methods: [
      '+ findMatchingOpenTurno(pat, dia, turno)',
      '+ findConsolidatableTurnoPairs()',
      '+ consolidarParTurnos(cond, tens)',
      '+ evaluarTrazabilidadHoraria()',
    ],
    responsibility:
      'Entidad central de acreditación. Unifica pauta mecánica, pauta sanitaria, 4 firmas manuscritas y trazabilidad horaria en un solo expediente.',
    integrityRules:
      'Auto-vincula registros independientes con igual patente + día local + turnoTipo y permite consolidar pares históricos sin perder firmas.',
  },
  {
    id: 'C_SIG',
    stereotype: '«Value Object · Obligatorio»',
    name: 'SignatureData',
    tone: 'info',
    x: 24, y: 342, w: 274, h: 244,
    collection: 'Embebida en TurnoEntrega + Storage firmas/',
    sourceFiles: ['src/components/SignaturePad.tsx', 'functions/api/sig-proxy.js'],
    attributes: [
      '+ nombre: string (MAYÚSCULAS)',
      '+ rut: string (XX.XXX.XXX-X)',
      '+ firmaUrl: string (Storage URL)',
      '+ firmaDataUrl?: string (Base64 PNG)',
      '+ fechaHora: ISOString',
    ],
    methods: [
      '+ uploadSignature(folio, role, b64)',
      '+ resolveSignatureDataUrl() (proxy)',
      '+ validateDrawnStroke()',
    ],
    responsibility:
      'Resguarda la evidencia manuscrita de entrega y recepción sobre lienzo blanco oficial y garantiza su incrustación en Actas PDF.',
    integrityRules:
      'Obligatoria en creación, completación y edición. Exige trazo real (rechaza toques vacíos) y usa proxy same-origin en PDF.',
  },
  {
    id: 'C_NOV',
    stereotype: '«Entity · Calidad/Taller»',
    name: 'Novedad',
    tone: 'danger',
    x: 744, y: 342, w: 266, h: 244,
    collection: 'novedades/{novedadId}',
    sourceFiles: ['src/views/GestionNovedadesView.tsx', 'src/firebase/firestoreService.ts'],
    attributes: [
      '+ id / turnoId / folioTurno: string',
      '+ patente: string',
      '+ tipoOrigen: "conductor" | "tens"',
      '+ criticidad: media | alta | critica',
      '+ estado: pendiente|en_evaluacion|resuelta',
      '+ historialAcciones: AccionNovedad[]',
    ],
    methods: [
      '+ saveNovedad(nov)',
      '+ addAccionNovedad(id, accion)',
      '+ deleteNovedad(id) [Solo Admin]',
    ],
    responsibility:
      'Registra y gestiona fallas mecánicas o de cabina generadas automáticamente desde los formularios hasta su cierre documentado.',
    integrityRules:
      'Eliminación restringida exclusivamente al rol Administrador. Al consolidar pares de turnos se reasigna turnoId al folio único.',
  },
  {
    id: 'C_CHECK_C',
    stereotype: '«Embedded · Mecánica»',
    name: 'ChecklistConductor',
    tone: 'info',
    x: 168, y: 676, w: 296, h: 214,
    collection: 'Embebida en TurnoEntrega.checklistConductor',
    sourceFiles: ['src/views/FormularioConductorView.tsx', 'src/views/DocumentosContingenciaView.tsx'],
    attributes: [
      '+ cinturonConductor / Copiloto',
      '+ nivelAceite / Agua / Frenos / Combustible',
      '+ estadoAdBlue: Normal|Bajo|Critico|No Aplica',
      '+ estadoNeumaticos / lucesBalizasSirena',
      '+ permisoCirculacion / revisionTecnica',
    ],
    methods: [
      '+ generarNovedadesMecanicas()',
      '+ exportarContingenciaCondPDF()',
    ],
    responsibility:
      'Pauta técnico-mecánica preventiva y documentación legal obligatoria del móvil antes y después de cada turno.',
    integrityRules:
      'Sincronizada 1-a-1 con el formulario imprimible de contingencia CONT-COND-01.',
  },
  {
    id: 'C_CHECK_T',
    stereotype: '«Embedded · Cabina»',
    name: 'ChecklistTens',
    tone: 'teal',
    x: 536, y: 676, w: 296, h: 214,
    collection: 'Embebida en TurnoEntrega.checklistTens',
    sourceFiles: ['src/views/FormularioTensView.tsx', 'src/views/DocumentosContingenciaView.tsx'],
    attributes: [
      '+ camillaSujecionSuperior / Inferior',
      '+ camillaAnclajePiso',
      '+ cinturonCabecera / Laterales / SillaRuedas',
      '+ fijacionDesfibrilador / Monitor / Bombas',
      '+ cabinaDesinfectada / oxigenoLleno',
    ],
    methods: [
      '+ generarNovedadesClinicas()',
      '+ exportarContingenciaTensPDF()',
    ],
    responsibility:
      'Pauta clínica de cabina sanitaria, fijación de paciente y equipamiento biomédico crítico para traslados seguros.',
    integrityRules:
      'Sincronizada 1-a-1 con el formulario imprimible de contingencia CONT-TENS-02.',
  },
];

const UML_RELATIONS: UmlRelation[] = [
  {
    id: 'R1', from: 'C_USER', to: 'C_LOOKUP', kind: 'asociación', tone: 'violet',
    pts: [[304, 146], [368, 146]],
    label: { x: 336, y: 132, text: 'indexa RUN' },
    multStart: { x: 314, y: 162, text: '1' },
    multEnd: { x: 358, y: 162, text: '1' },
  },
  {
    id: 'R2', from: 'C_USER', to: 'C_TURNO', kind: 'dependencia', tone: 'danger',
    pts: [[240, 268], [240, 310], [450, 310], [450, 342]],
    label: { x: 345, y: 298, text: 'crea / firma' },
    multStart: { x: 252, y: 282, text: '1' },
    multEnd: { x: 468, y: 334, text: '0..*' },
  },
  {
    id: 'R3', from: 'C_AMB', to: 'C_TURNO', kind: 'asociación', tone: 'warning',
    pts: [[790, 268], [790, 310], [600, 310], [600, 342]],
    label: { x: 695, y: 298, text: 'patente' },
    multStart: { x: 802, y: 282, text: '1' },
    multEnd: { x: 618, y: 334, text: '0..*' },
  },
  {
    id: 'R4', from: 'C_TURNO', to: 'C_SIG', kind: 'composición', tone: 'info',
    pts: [[356, 464], [298, 464]],
    label: { x: 327, y: 450, text: '2..4 firmas' },
    multStart: { x: 346, y: 480, text: '1' },
    multEnd: { x: 312, y: 480, text: '2..4' },
  },
  {
    id: 'R5', from: 'C_TURNO', to: 'C_CHECK_C', kind: 'composición', tone: 'info',
    pts: [[448, 616], [448, 646], [316, 646], [316, 676]],
    label: { x: 382, y: 634, text: 'pauta mec.' },
    multEnd: { x: 334, y: 668, text: '0..1' },
  },
  {
    id: 'R6', from: 'C_TURNO', to: 'C_CHECK_T', kind: 'composición', tone: 'teal',
    pts: [[596, 616], [596, 646], [684, 646], [684, 676]],
    label: { x: 640, y: 634, text: 'pauta TENS' },
    multEnd: { x: 702, y: 668, text: '0..1' },
  },
  {
    id: 'R7', from: 'C_TURNO', to: 'C_NOV', kind: 'agregación', tone: 'danger',
    pts: [[688, 464], [744, 464]],
    label: { x: 716, y: 450, text: 'genera' },
    multStart: { x: 698, y: 480, text: '1' },
    multEnd: { x: 730, y: 480, text: '0..*' },
  },
];

function getToneColors(tone: Tone) {
  return {
    bg: `var(--mf-tone-${tone}-bg)`,
    border: `var(--mf-tone-${tone}-border)`,
    text: `var(--mf-tone-${tone}-text)`,
  };
}

export const ClassDiagramTab: React.FC = () => {
  const [activeDomainId, setActiveDomainId] = useState('all');
  const [selectedClassId, setSelectedClassId] = useState('C_TURNO');
  const [zoom, setZoom] = useState(0.95);

  const activeDomain = useMemo(
    () => UML_DOMAINS.find((d) => d.id === activeDomainId) || UML_DOMAINS[0],
    [activeDomainId]
  );

  const selectedClass = useMemo(
    () => UML_CLASSES.find((c) => c.id === selectedClassId) || UML_CLASSES[3],
    [selectedClassId]
  );

  const relatedEdges = useMemo(
    () => UML_RELATIONS.filter((r) => r.from === selectedClass.id || r.to === selectedClass.id),
    [selectedClass.id]
  );

  const getClassNameById = (id: string) => UML_CLASSES.find((c) => c.id === id)?.name || id;
  const cSel = getToneColors(selectedClass.tone);

  const SVG_W = 1040;
  const SVG_H = 920;

  return (
    <>
      <div className="mf-panel mf-flow-toolbar">
        <div className="mf-route-pills" role="group" aria-label="Filtrar subdominio UML">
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
            <Lock size={13} /> Subdominio UML:
          </span>
          {UML_DOMAINS.map((dom) => (
            <button
              key={dom.id}
              type="button"
              className={`mf-route-pill ${activeDomainId === dom.id ? 'active' : ''}`}
              onClick={() => {
                setActiveDomainId(dom.id);
                if (!dom.classes.includes(selectedClassId)) {
                  setSelectedClassId(dom.classes[0]);
                }
              }}
            >
              {dom.label}
            </button>
          ))}
        </div>

        <div className="mf-zoom-controls">
          {[0.8, 0.95, 1.1].map((z) => (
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

      <div className="mf-flow-workspace">
        <div className="mf-panel mf-flow-canvas-card">
          <div style={{ fontSize: '0.78rem', color: 'var(--mf-text-secondary)' }}>
            <strong style={{ color: 'var(--mf-text-primary)' }}>{activeDomain.label}:</strong> {activeDomain.shortDesc}
          </div>

          <div className="mf-flow-scroll">
            <svg
              className="mf-flow-svg"
              width={Math.round(SVG_W * zoom)}
              height={Math.round(SVG_H * zoom)}
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              role="img"
              aria-label="Diagrama de Clases UML 2.5 del Sistema de Entrega de Turno de Ambulancias"
            >
              {UML_RELATIONS.map((rel) => {
                const isIncluded = activeDomain.relations.includes(rel.id);
                const c = getToneColors(rel.tone);
                return (
                  <polyline
                    key={rel.id}
                    points={rel.pts.map((p) => p.join(',')).join(' ')}
                    className={`mf-edge-path ${isIncluded ? (activeDomainId !== 'all' ? 'highlighted' : '') : 'dimmed'}`}
                    stroke={c.text}
                    strokeDasharray={rel.kind === 'dependencia' ? '5 4' : undefined}
                  />
                );
              })}

              {UML_CLASSES.map((cls) => {
                const colors = getToneColors(cls.tone);
                const isSelected = selectedClassId === cls.id;
                const isIncluded = activeDomain.classes.includes(cls.id);
                const strokeColor = isSelected ? colors.text : colors.border;
                const headerH = 44;
                const attrStart = cls.y + headerH + 17;
                const attrLineH = 15.5;
                const dividerY = attrStart + cls.attributes.length * attrLineH + 4;
                const methodStart = dividerY + 16;
                const methodLineH = 15.5;

                return (
                  <g
                    key={cls.id}
                    className={`mf-node-group ${isSelected ? 'selected' : ''} ${!isIncluded ? 'dimmed' : ''}`}
                    onClick={() => setSelectedClassId(cls.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedClassId(cls.id);
                      }
                    }}
                  >
                    <rect
                      x={cls.x}
                      y={cls.y}
                      width={cls.w}
                      height={cls.h}
                      rx="8"
                      fill="var(--mf-surface-card)"
                      stroke={strokeColor}
                      className="mf-node-rect"
                    />
                    <rect x={cls.x + 1} y={cls.y + 1} width={cls.w - 2} height={headerH} rx="7" fill={colors.bg} />
                    <line x1={cls.x} y1={cls.y + headerH} x2={cls.x + cls.w} y2={cls.y + headerH} stroke={strokeColor} strokeWidth="1.2" />
                    <text x={cls.x + cls.w / 2} y={cls.y + 16} textAnchor="middle" className="mf-uml-stereo" fill={colors.text}>
                      {cls.stereotype}
                    </text>
                    <text x={cls.x + cls.w / 2} y={cls.y + 34} textAnchor="middle" className="mf-uml-classname">
                      {cls.name}
                    </text>
                    {isSelected && <circle cx={cls.x + cls.w - 13} cy={cls.y + 14} r="4.2" fill={colors.text} />}

                    {cls.attributes.map((attr, idx) => (
                      <text key={idx} x={cls.x + 10} y={attrStart + idx * attrLineH} className="mf-uml-member">
                        {attr}
                      </text>
                    ))}

                    <line x1={cls.x} y1={dividerY} x2={cls.x + cls.w} y2={dividerY} stroke="var(--mf-border-subtle)" strokeWidth="1.1" />

                    {cls.methods.map((meth, idx) => (
                      <text key={idx} x={cls.x + 10} y={methodStart + idx * methodLineH} className="mf-uml-method" fill={colors.text}>
                        {meth}
                      </text>
                    ))}
                  </g>
                );
              })}

              {UML_RELATIONS.map((rel) => {
                const isIncluded = activeDomain.relations.includes(rel.id);
                return (
                  <g key={`lbl-${rel.id}`} style={{ opacity: isIncluded ? 1 : 0.16, pointerEvents: 'none' }}>
                    {rel.label && (() => {
                      const pillW = Math.max(rel.label.text.length * 6 + 14, 42);
                      return (
                        <>
                          <rect x={rel.label.x - pillW / 2} y={rel.label.y - 9} width={pillW} height="17" rx="5" className="mf-edge-label-bg" />
                          <text x={rel.label.x} y={rel.label.y + 3} textAnchor="middle" className="mf-edge-label">
                            {rel.label.text}
                          </text>
                        </>
                      );
                    })()}
                    {rel.multStart && (
                      <text x={rel.multStart.x} y={rel.multStart.y} textAnchor="middle" className="mf-uml-mult">
                        {rel.multStart.text}
                      </text>
                    )}
                    {rel.multEnd && (
                      <text x={rel.multEnd.x} y={rel.multEnd.y} textAnchor="middle" className="mf-uml-mult">
                        {rel.multEnd.text}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        <aside className="mf-panel mf-inspector" aria-live="polite">
          <span className="mf-inspector-badge" style={{ background: cSel.bg, borderColor: cSel.border, color: cSel.text }}>
            {selectedClass.stereotype}
          </span>
          <h3 className="mf-inspector-title" style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }}>
            {selectedClass.name}
          </h3>
          <p className="mf-inspector-summary">{selectedClass.responsibility}</p>

          <div className="mf-inspector-block">
            <div className="mf-inspector-block-title">
              <Database size={13} color={cSel.text} /> Persistencia del modelo
            </div>
            <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--mf-text-primary)', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }}>
              {selectedClass.collection}
            </div>
          </div>

          <div className="mf-inspector-block">
            <div className="mf-inspector-block-title">
              <Code2 size={13} color={cSel.text} /> Archivos fuente principales
            </div>
            <div className="mf-inspector-chips">
              {selectedClass.sourceFiles.map((f) => (
                <span key={f} className="mf-chip" style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', fontSize: '0.67rem' }}>
                  {f}
                </span>
              ))}
            </div>
          </div>

          <div className="mf-inspector-block">
            <div className="mf-inspector-block-title">
              <GitCommitHorizontal size={13} color={cSel.text} /> Relaciones UML ({relatedEdges.length})
            </div>
            <ul className="mf-inspector-list">
              {relatedEdges.map((r) => (
                <li key={r.id}>
                  <strong>{getClassNameById(r.from)}</strong> → <strong>{getClassNameById(r.to)}</strong>{' '}
                  <span style={{ color: 'var(--mf-text-secondary)' }}>
                    ({r.kind}
                    {r.label ? `: ${r.label.text}` : ''})
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mf-inspector-block" style={{ background: cSel.bg, borderColor: cSel.border }}>
            <div className="mf-inspector-block-title" style={{ color: cSel.text }}>
              <ShieldCheck size={13} /> Reglas de integridad
            </div>
            <div style={{ fontSize: '0.77rem', color: 'var(--mf-text-primary)', lineHeight: 1.45 }}>
              {selectedClass.integrityRules}
            </div>
          </div>
        </aside>
      </div>

      <div className="mf-variants-grid">
        {UML_DOMAINS.filter((d) => d.id !== 'all').map((dom) => (
          <button
            key={dom.id}
            type="button"
            className={`mf-panel mf-variant-card ${activeDomainId === dom.id ? 'active' : ''}`}
            onClick={() => {
              setActiveDomainId(dom.id);
              setSelectedClassId(dom.classes[0]);
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
              <strong
                style={{
                  fontSize: '0.84rem',
                  color: activeDomainId === dom.id ? 'var(--mf-accent)' : 'var(--mf-text-primary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Layers size={14} /> {dom.label}
              </strong>
              <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--mf-text-secondary)' }}>
                {dom.classes.length} clases
              </span>
            </div>
            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--mf-text-secondary)', lineHeight: 1.45 }}>
              {dom.shortDesc}
            </p>
          </button>
        ))}
      </div>
    </>
  );
};
