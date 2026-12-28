import React, { useState, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  BookOpen,
  GitBranch,
  Printer,
  Search,
  Info,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  Layers,
  Users,
  Clock,
  Truck,
  HeartPulse,
  Link2,
  BarChart3,
  FileDown,
  Lock,
  ChevronDown,
  ChevronUp,
  KeyRound,
} from 'lucide-react';
import './ManualAndFlowPanel.css';
import { BpmnFlowTab } from '../components/BpmnFlowTab';
import { ClassDiagramTab } from '../components/ClassDiagramTab';

/* ══════════════════════════════════════════════════════════════════
   MANUAL OPERATIVO Y CENTRO DE PROTOCOLOS (9 CAPÍTULOS COMPLETOS)
   Visible exclusivamente para Administrador y Oficina de Calidad
══════════════════════════════════════════════════════════════════ */

const MANUAL_CHAPTERS = [
  { id: 'cap-1', num: '01', title: 'Visión General, Turnos y Temas', keywords: 'vision general diurno dia noche horarios trazabilidad modo claro oscuro acreditacion' },
  { id: 'cap-2', num: '02', title: 'Matriz de Perfiles y Permisos', keywords: 'roles perfiles permisos administrador calidad transporte conductor tens acceso' },
  { id: 'cap-3', num: '03', title: 'Acceso por RUN y Contraseñas', keywords: 'login ingreso run rut contraseña clave cambiar provisoria asistencia' },
  { id: 'cap-4', num: '04', title: 'Entrega de Turno Conductores', keywords: 'conductor mecanica fluidos aceite frenos adblue odometro kilometraje firmas obligatorias' },
  { id: 'cap-5', num: '05', title: 'Entrega de Turno TENS (Cabina)', keywords: 'tens cabina sanitaria camilla sujecion desfibrilador monitor oxigeno bioseguridad firmas' },
  { id: 'cap-6', num: '06', title: 'Vinculación Automática y Consolidación', keywords: 'vincular automatico unir pares pendientes mismo movil dia turno consolidar' },
  { id: 'cap-7', num: '07', title: 'Auditoría, Panel de Filtros y Actas PDF', keywords: 'auditoria panel filtros fechas desde hasta buscar estado acta pdf firmas manuscritas' },
  { id: 'cap-8', num: '08', title: 'Novedades, Flota y Contingencia Papel', keywords: 'novedades taller eliminar flota moviles contingencia pdf papel corte luz' },
  { id: 'cap-9', num: '09', title: 'Nómina de Usuarios (3 Campos) y FAQ', keywords: 'usuarios crear editar nombres apellido paterno materno retroactivo preguntas frecuentes faq' },
];

const ROLES_MATRIX = [
  {
    key: 'admin',
    name: 'Administrador',
    forms: 'Turno Conductor, Turno TENS y Contingencia PDF',
    audit: 'Auditoría completa, Panel de Filtros, edición/completación, consolidación de pares y Actas PDF',
    ops: 'Novedades (gestión y facultad exclusiva de eliminación), Flota Móviles y Usuarios (claves + bajas)',
    docs: 'Manual Operativo, Flujograma BPMN y Diagrama de Clases UML',
  },
  {
    key: 'calidad',
    name: 'Oficina de Calidad',
    forms: 'Turno Conductor, Turno TENS y Contingencia PDF',
    audit: 'Auditoría completa, Panel de Filtros, trazabilidad horaria y descarga de Actas Oficiales PDF',
    ops: 'Gestión y seguimiento de Novedades (sin eliminación), consulta de Flota y Nómina de Usuarios',
    docs: 'Manual Operativo y Flujograma BPMN (exclusivo Calidad y Administración)',
  },
  {
    key: 'transporte',
    name: 'Jefatura / Gestión de Transporte',
    forms: 'Turno Conductor, Turno TENS y Contingencia PDF',
    audit: 'Auditoría completa, edición/regularización, consolidación de pares y Actas PDF',
    ops: 'Gestión de Novedades, administración de Flota Móviles y administración de Usuarios/Contraseñas',
    docs: 'Sin acceso al módulo interno de Manual & Flujos',
  },
  {
    key: 'conductor',
    name: 'Conductor',
    forms: 'Turno Conductor (pauta mecánica, AdBlue, odómetro y 2 firmas obligatorias) + Contingencia PDF',
    audit: 'Sin acceso a Auditoría general ni edición de terceros',
    ops: 'Cambio de contraseña personal',
    docs: 'Sin acceso al módulo interno de Manual & Flujos',
  },
  {
    key: 'tens',
    name: 'TENS Clínico',
    forms: 'Turno TENS (cabina sanitaria, fijaciones, equipos, O2 y 2 firmas obligatorias) + Contingencia PDF',
    audit: 'Sin acceso a Auditoría general ni edición de terceros',
    ops: 'Cambio de contraseña personal',
    docs: 'Sin acceso al módulo interno de Manual & Flujos',
  },
];

const FAQ_ITEMS = [
  {
    q: '¿Qué ocurre si un Conductor y un TENS crean ambos un "Registro Independiente" sin seleccionar el turno pendiente?',
    a: 'El sistema los une automáticamente en un único registro Completo siempre que coincidan exactamente la misma patente, el mismo día calendario y el mismo tipo de turno (Diurno, Día o Noche). Además, si existieran pares históricos antiguos separados, en Auditoría aparece un panel para consolidarlos en 1 clic sin perder firmas ni novedades.',
  },
  {
    q: '¿Puede guardarse una entrega de turno o completarse desde Auditoría sin las firmas manuscritas?',
    a: 'No. Tanto en el registro normal como al completar o editar desde Auditoría, el sistema exige obligatoriamente ambas firmas digitales (Saliente y Entrante) con trazo manuscrito real. Si un registro editado ya contaba con firmas válidas, estas se conservan automáticamente.',
  },
  {
    q: '¿Cómo se asegura que todos los usuarios futuros tengan su nombre formal completo?',
    a: 'El formulario de creación y edición de funcionarios exige por separado tres campos obligatorios: Nombres, Apellido Paterno y Apellido Materno (mínimo 2 letras reales cada uno, sin números), guardándolos unificados en mayúsculas. Al corregir el nombre de un funcionario existente, se puede propagar el cambio retroactivamente a sus turnos y novedades históricas.',
  },
  {
    q: '¿Por qué solo el Administrador puede eliminar una Novedad?',
    a: 'Para proteger la trazabilidad de Acreditación de Calidad. Todos los perfiles de gestión pueden pasar novedades a taller o marcarlas como resueltas documentando sus acciones, pero la eliminación definitiva ante errores de ingreso queda restringida exclusivamente al rol Administrador.',
  },
  {
    q: '¿Qué debemos hacer si ocurre un corte de luz o caída de internet durante el cambio de turno?',
    a: 'Todos los funcionarios disponen en la barra superior del botón "Contingencia", que permite descargar e imprimir las pautas oficiales en blanco (CONT-COND-01 y CONT-TENS-02) sincronizadas con las últimas variables del sistema. Una vez restablecido el servicio, el turno se regulariza en la plataforma indicando la fecha y hora exacta.',
  },
];

export const ManualAndFlowPanel: React.FC = () => {
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState<'flowchart' | 'manual' | 'class_diagram'>('flowchart');
  const [manualSearch, setManualSearch] = useState('');
  const [activeChapter, setActiveChapter] = useState('cap-1');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const isAdminRole = currentUser?.rol === 'admin';
  const effectiveTab = !isAdminRole && activeTab === 'class_diagram' ? 'flowchart' : activeTab;

  const normalizedSearch = manualSearch.trim().toLowerCase();
  const visibleChapters = useMemo(() => {
    if (!normalizedSearch) return MANUAL_CHAPTERS;
    return MANUAL_CHAPTERS.filter(
      (c) =>
        c.title.toLowerCase().includes(normalizedSearch) ||
        c.keywords.toLowerCase().includes(normalizedSearch)
    );
  }, [normalizedSearch]);

  const isChapterVisible = (id: string) => visibleChapters.some((c) => c.id === id);

  const scrollToChapter = (id: string) => {
    setActiveChapter(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const roleDisplayName =
    currentUser?.rol === 'admin'
      ? 'Administrador'
      : currentUser?.rol === 'calidad'
      ? 'Oficina de Calidad'
      : currentUser?.rol || '';

  return (
    <div className="mf-container">
      {/* CABECERA EDITORIAL INSTITUCIONAL */}
      <div className="mf-panel mf-header">
        <div className="mf-header-brand">
          <div className="mf-header-icon">
            {effectiveTab === 'flowchart' ? (
              <GitBranch size={24} />
            ) : effectiveTab === 'class_diagram' ? (
              <Layers size={24} />
            ) : (
              <BookOpen size={24} />
            )}
          </div>
          <div>
            <h2 className="mf-header-title">Centro de Protocolos y Manual Operativo</h2>
            <p className="mf-header-subtitle">
              Hospital de Villarrica · Flujo oficial de entrega de turno de ambulancias y guía paso a paso (Acceso restringido: Administración y Calidad)
            </p>
          </div>
        </div>

        <div className="mf-header-controls">
          <div className="mf-tab-strip" role="tablist" aria-label="Secciones de documentación">
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'flowchart'}
              className={`mf-tab-btn ${effectiveTab === 'flowchart' ? 'active' : ''}`}
              onClick={() => setActiveTab('flowchart')}
            >
              <GitBranch size={15} />
              Flujograma de Turnos
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'manual'}
              className={`mf-tab-btn ${effectiveTab === 'manual' ? 'active' : ''}`}
              onClick={() => setActiveTab('manual')}
            >
              <BookOpen size={15} />
              Manual del Aplicativo
            </button>
            {isAdminRole && (
              <button
                type="button"
                role="tab"
                aria-selected={effectiveTab === 'class_diagram'}
                className={`mf-tab-btn ${effectiveTab === 'class_diagram' ? 'active' : ''}`}
                onClick={() => setActiveTab('class_diagram')}
                title="Exclusivo para rol Administrador"
              >
                <Layers size={15} />
                Diagrama de Clases
                <Lock size={12} style={{ opacity: 0.78 }} />
              </button>
            )}
          </div>

          <button
            type="button"
            className="mf-print-btn"
            onClick={() => window.print()}
            title="Imprimir o guardar en PDF"
          >
            <Printer size={15} />
            Imprimir / PDF
          </button>
        </div>
      </div>

      {/* PESTAÑA 1: FLUJOGRAMA BPMN */}
      {effectiveTab === 'flowchart' && <BpmnFlowTab />}

      {/* PESTAÑA 2: MANUAL COMPLETO DEL APLICATIVO */}
      {effectiveTab === 'manual' && (
        <div className="mf-manual-layout">
          <aside className="mf-panel mf-toc-sidebar">
            <h3 className="mf-toc-title">
              <BookOpen size={15} color="var(--mf-accent)" />
              Índice del Manual ({visibleChapters.length}/{MANUAL_CHAPTERS.length})
            </h3>

            <div className="mf-search-box">
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: '10px',
                  color: 'var(--mf-text-secondary)',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="text"
                className="mf-search-input"
                placeholder="Buscar módulo o proceso..."
                aria-label="Buscar en el manual"
                value={manualSearch}
                onChange={(e) => setManualSearch(e.target.value)}
              />
            </div>

            {roleDisplayName && (
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: '9px',
                  background: 'var(--mf-tone-info-bg)',
                  border: '1px solid var(--mf-tone-info-border)',
                  fontSize: '0.73rem',
                  color: 'var(--mf-text-primary)',
                }}
              >
                <span style={{ color: 'var(--mf-tone-info-text)', fontWeight: 700 }}>Tu perfil actual:</span>{' '}
                <strong>{roleDisplayName}</strong>
              </div>
            )}

            <nav className="mf-toc-list" aria-label="Capítulos del manual">
              {visibleChapters.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  className={`mf-toc-btn ${activeChapter === ch.id ? 'active' : ''}`}
                  onClick={() => scrollToChapter(ch.id)}
                >
                  <span className="mf-toc-num">{ch.num}</span>
                  <span>{ch.title}</span>
                </button>
              ))}
              {visibleChapters.length === 0 && (
                <div style={{ fontSize: '0.76rem', color: 'var(--mf-text-secondary)', padding: '8px' }}>
                  Sin coincidencias para “{manualSearch}”.
                </div>
              )}
            </nav>
          </aside>

          <div className="mf-manual-body">
            {/* CAPÍTULO 01 */}
            {isChapterVisible('cap-1') && (
              <section id="cap-1" className="mf-panel mf-chapter-card">
                <div className="mf-chapter-head">
                  <div
                    className="mf-chapter-icon"
                    style={{
                      background: 'var(--mf-tone-info-bg)',
                      borderColor: 'var(--mf-tone-info-border)',
                      color: 'var(--mf-tone-info-text)',
                    }}
                  >
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <h3 className="mf-chapter-title">01. Visión General, Jornadas Oficiales y Modos Visuales</h3>
                    <p className="mf-chapter-lead">
                      Propósito institucional, régimen de turnos vigentes para Conductores y TENS, y estándares visuales de la plataforma de ambulancias del Hospital de Villarrica.
                    </p>
                  </div>
                </div>

                <div className="mf-two-col">
                  <div className="mf-subcard">
                    <h4>
                      <Clock size={15} color="var(--mf-accent)" /> Tres Jornadas Oficiales de Turno
                    </h4>
                    <ul>
                      <li><strong>Diurno (08:00 – 17:00):</strong> jornada de 9 horas para cobertura diurna de móviles.</li>
                      <li><strong>Turno Día (08:00 – 20:00):</strong> cobertura continua de 12 horas diurnas.</li>
                      <li><strong>Turno Noche (20:00 – 08:00):</strong> cobertura continua de 12 horas nocturnas.</li>
                    </ul>
                  </div>
                  <div className="mf-subcard">
                    <h4>
                      <CheckCircle2 size={15} color="var(--mf-tone-success-text)" /> Trazabilidad para Acreditación
                    </h4>
                    <p>
                      Cada relevo registra fecha/hora exacta, verificación de franja horaria (<em>En horario</em> o <em>Fuera de franja</em>), pauta mecánica, pauta de cabina sanitaria y las 4 firmas manuscritas descargables en Acta PDF.
                    </p>
                  </div>
                  <div className="mf-subcard">
                    <h4>
                      <Layers size={15} color="var(--mf-tone-violet-text)" /> Modo Claro y Modo Oscuro
                    </h4>
                    <p>
                      La aplicación inicia en <strong>Modo Claro</strong> por defecto y permite alternar en un clic a <strong>Modo Oscuro</strong> desde la barra superior, manteniendo siempre el lienzo de firma en blanco puro para nitidez del PDF.
                    </p>
                  </div>
                  <div className="mf-subcard">
                    <h4>
                      <Lock size={15} color="var(--mf-tone-warning-text)" /> Acceso Restringido a este Manual
                    </h4>
                    <p>
                      El módulo <strong>Manual & Flujos</strong> es visible exclusivamente para perfiles de <strong>Administración</strong> y <strong>Oficina de Calidad</strong> del establecimiento.
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* CAPÍTULO 02 */}
            {isChapterVisible('cap-2') && (
              <section id="cap-2" className="mf-panel mf-chapter-card">
                <div className="mf-chapter-head">
                  <div
                    className="mf-chapter-icon"
                    style={{
                      background: 'var(--mf-tone-violet-bg)',
                      borderColor: 'var(--mf-tone-violet-border)',
                      color: 'var(--mf-tone-violet-text)',
                    }}
                  >
                    <Users size={20} />
                  </div>
                  <div>
                    <h3 className="mf-chapter-title">02. Matriz de Perfiles y Permisos de Acceso</h3>
                    <p className="mf-chapter-lead">
                      Cada funcionario accede solo a las funciones correspondientes a su rol operativo o de supervisión. La fila resaltada indica su perfil activo.
                    </p>
                  </div>
                </div>

                <div className="mf-table-wrap">
                  <table className="mf-table">
                    <thead>
                      <tr>
                        <th>Perfil / Rol</th>
                        <th>Formularios Operativos</th>
                        <th>Auditoría & Actas PDF</th>
                        <th>Gestión y Administración</th>
                        <th>Protocolos y Manual</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ROLES_MATRIX.map((r) => (
                        <tr key={r.key} className={currentUser?.rol === r.key ? 'mf-row-current-role' : ''}>
                          <td>
                            <strong>{r.name}</strong>
                            {currentUser?.rol === r.key && (
                              <div style={{ fontSize: '0.68rem', color: 'var(--mf-accent)', fontWeight: 700, marginTop: '2px' }}>
                                ● Tu perfil activo
                              </div>
                            )}
                          </td>
                          <td>{r.forms}</td>
                          <td>{r.audit}</td>
                          <td>{r.ops}</td>
                          <td>{r.docs}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* CAPÍTULO 03 */}
            {isChapterVisible('cap-3') && (
              <section id="cap-3" className="mf-panel mf-chapter-card">
                <div className="mf-chapter-head">
                  <div
                    className="mf-chapter-icon"
                    style={{
                      background: 'var(--mf-tone-info-bg)',
                      borderColor: 'var(--mf-tone-info-border)',
                      color: 'var(--mf-tone-info-text)',
                    }}
                  >
                    <KeyRound size={20} />
                  </div>
                  <div>
                    <h3 className="mf-chapter-title">03. Acceso por RUN y Gestión de Contraseñas</h3>
                    <p className="mf-chapter-lead">
                      Procedimiento simplificado de inicio de sesión diseñado para funcionarios en terreno, sin depender de enlaces de recuperación por correo.
                    </p>
                  </div>
                </div>

                <div className="mf-steps">
                  <div className="mf-step-item">
                    <div className="mf-step-num">1</div>
                    <div className="mf-step-content">
                      <h4>Ingreso directo con RUN</h4>
                      <p>El funcionario ingresa su RUN (con o sin puntos ni guión) y su contraseña en la pantalla de acceso. El sistema identifica automáticamente su cuenta y abre su vista correspondiente.</p>
                    </div>
                  </div>
                  <div className="mf-step-item">
                    <div className="mf-step-num">2</div>
                    <div className="mf-step-content">
                      <h4>Cambio voluntario dentro del aplicativo</h4>
                      <p>Desde el ícono de llave en la barra superior, cualquier funcionario puede actualizar su contraseña personal en cualquier momento.</p>
                    </div>
                  </div>
                  <div className="mf-step-item">
                    <div className="mf-step-num">3</div>
                    <div className="mf-step-content">
                      <h4>Asistencia directa in situ por Transporte o Administración</h4>
                      <p>Ante olvido de clave, Administración o Jefatura de Transporte pueden visualizar la clave vigente o asignar una nueva contraseña directa desde el módulo <strong>Usuarios</strong>, activa al instante.</p>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* CAPÍTULO 04 */}
            {isChapterVisible('cap-4') && (
              <section id="cap-4" className="mf-panel mf-chapter-card">
                <div className="mf-chapter-head">
                  <div
                    className="mf-chapter-icon"
                    style={{
                      background: 'var(--mf-tone-info-bg)',
                      borderColor: 'var(--mf-tone-info-border)',
                      color: 'var(--mf-tone-info-text)',
                    }}
                  >
                    <Truck size={20} />
                  </div>
                  <div>
                    <h3 className="mf-chapter-title">04. Entrega de Turno Conductores (Pauta Mecánica y AdBlue)</h3>
                    <p className="mf-chapter-lead">
                      Guía paso a paso para documentar el estado técnico-mecánico, niveles críticos y relevo de conductores en ambulancias.
                    </p>
                  </div>
                </div>

                <div className="mf-steps">
                  <div className="mf-step-item">
                    <div className="mf-step-num">1</div>
                    <div className="mf-step-content">
                      <h4>Identificar móvil, fecha/hora, odómetro y tipo de turno</h4>
                      <p>Seleccione la placa patente, verifique la fecha y hora de entrega, actualice el kilometraje del odómetro y marque la jornada correspondiente (<strong>Diurno</strong>, <strong>Día</strong> o <strong>Noche</strong>).</p>
                    </div>
                  </div>
                  <div className="mf-step-item">
                    <div className="mf-step-num">2</div>
                    <div className="mf-step-content">
                      <h4>Completar fijaciones, documentación, fluidos (incl. AdBlue) y pruebas</h4>
                      <p>Revise cinturones de cabina, permiso de circulación, revisión técnica, niveles de aceite, refrigerante, frenos, combustible y <strong>Estado de Sistema AdBlue</strong> (<em>Normal</em>, <em>Bajo</em>, <em>Crítico</em> o <em>No Aplica</em>), además de neumáticos, luces/balizas y equipamiento.</p>
                    </div>
                  </div>
                  <div className="mf-step-item">
                    <div className="mf-step-num">3</div>
                    <div className="mf-step-content">
                      <h4>Seleccionar ambos conductores y registrar firmas obligatorias</h4>
                      <p>Elija al <strong>Conductor Saliente</strong> y al <strong>Conductor Entrante</strong> desde el listado ordenado alfabéticamente en mayúsculas y dibuje ambas firmas manuscritas. Sin ambas firmas el sistema bloquea el registro.</p>
                    </div>
                  </div>
                </div>

                <div className="mf-callout warning">
                  <AlertTriangle size={16} color="var(--mf-tone-warning-text)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>Escalado automático de fallas:</strong> marcar niveles en estado <em>Bajo</em> o <em>Crítico</em> (incluyendo AdBlue), neumáticos <em>Malos</em> o sistemas <em>No Operativos</em> genera automáticamente una Novedad para Transporte.
                  </div>
                </div>
              </section>
            )}

            {/* CAPÍTULO 05 */}
            {isChapterVisible('cap-5') && (
              <section id="cap-5" className="mf-panel mf-chapter-card">
                <div className="mf-chapter-head">
                  <div
                    className="mf-chapter-icon"
                    style={{
                      background: 'var(--mf-tone-teal-bg)',
                      borderColor: 'var(--mf-tone-teal-border)',
                      color: 'var(--mf-tone-teal-text)',
                    }}
                  >
                    <HeartPulse size={20} />
                  </div>
                  <div>
                    <h3 className="mf-chapter-title">05. Entrega de Turno TENS (Cabina Sanitaria)</h3>
                    <p className="mf-chapter-lead">
                      Verificación de seguridad clínica del paciente, fijaciones de equipamiento biomédico, oxígeno y bioseguridad en cabina.
                    </p>
                  </div>
                </div>

                <div className="mf-steps">
                  <div className="mf-step-item">
                    <div className="mf-step-num">1</div>
                    <div className="mf-step-content">
                      <h4>Seleccionar móvil, fecha y vincular a turno pendiente (opcional)</h4>
                      <p>Si el Conductor ya registró su parte, puede elegir el turno en <em>Vincular a Entrega de Turno Pendiente</em> (mostrando vehículo, nombre del conductor, fecha y turno, sin folio) o simplemente llenar el formulario y dejar que el sistema los una automáticamente.</p>
                    </div>
                  </div>
                  <div className="mf-step-item">
                    <div className="mf-step-num">2</div>
                    <div className="mf-step-content">
                      <h4>Inspeccionar fijaciones, equipos críticos y bioseguridad</h4>
                      <p>Evalúe sujeción de camilla (superior, inferior y anclaje al piso), cinturones sanitarios, fijación de desfibrilador, monitor y bombas biomédicas, desinfección de cabina y carga de cilindros de oxígeno.</p>
                    </div>
                  </div>
                  <div className="mf-step-item">
                    <div className="mf-step-num">3</div>
                    <div className="mf-step-content">
                      <h4>Firmas manuscritas obligatorias de TENS Saliente y Entrante</h4>
                      <p>Ambos TENS deben dibujar su firma sobre el recuadro blanco oficial. El sistema verifica que exista trazo real antes de permitir el guardado.</p>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* CAPÍTULO 06 */}
            {isChapterVisible('cap-6') && (
              <section id="cap-6" className="mf-panel mf-chapter-card">
                <div className="mf-chapter-head">
                  <div
                    className="mf-chapter-icon"
                    style={{
                      background: 'var(--mf-tone-violet-bg)',
                      borderColor: 'var(--mf-tone-violet-border)',
                      color: 'var(--mf-tone-violet-text)',
                    }}
                  >
                    <Link2 size={20} />
                  </div>
                  <div>
                    <h3 className="mf-chapter-title">06. Vinculación Automática y Consolidación Histórica</h3>
                    <p className="mf-chapter-lead">
                      Mecanismo de protección contra registros divididos cuando Conductor y TENS ingresan sus entregas de forma independiente.
                    </p>
                  </div>
                </div>

                <div className="mf-callout success">
                  <CheckCircle2 size={16} color="var(--mf-tone-success-text)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>Regla de Auto-Vinculación:</strong> al guardar un formulario de Conductor o TENS, si ya existe un turno abierto pendiente de su contraparte con la <strong>misma patente + mismo día calendario + mismo tipo de turno</strong>, ambos se fusionan automáticamente en un solo registro <strong>Completo</strong> con sus 4 firmas.
                  </div>
                </div>

                <div className="mf-two-col">
                  <div className="mf-subcard">
                    <h4>Aviso anticipado en pantalla</h4>
                    <p>Antes de pulsar guardar, si el sistema detecta un registro abierto coincidente, muestra un aviso informando con qué funcionario se unirá automáticamente.</p>
                  </div>
                  <div className="mf-subcard">
                    <h4>Consolidación histórica en Auditoría</h4>
                    <p>Si existieran pares antiguos guardados por separado, Administración y Transporte verán un panel sobre el historial para unirlos en 1 clic reasignando sus novedades al folio unificado.</p>
                  </div>
                </div>
              </section>
            )}

            {/* CAPÍTULO 07 */}
            {isChapterVisible('cap-7') && (
              <section id="cap-7" className="mf-panel mf-chapter-card">
                <div className="mf-chapter-head">
                  <div
                    className="mf-chapter-icon"
                    style={{
                      background: 'var(--mf-tone-info-bg)',
                      borderColor: 'var(--mf-tone-info-border)',
                      color: 'var(--mf-tone-info-text)',
                    }}
                  >
                    <BarChart3 size={20} />
                  </div>
                  <div>
                    <h3 className="mf-chapter-title">07. Auditoría & Turnos: Panel de Filtros y Actas PDF</h3>
                    <p className="mf-chapter-lead">
                      Herramientas de control para Calidad, Transporte y Administración orientadas a acreditación institucional.
                    </p>
                  </div>
                </div>

                <div className="mf-steps">
                  <div className="mf-step-item">
                    <div className="mf-step-num">1</div>
                    <div className="mf-step-content">
                      <h4>Panel de Filtros y Trazabilidad Horaria</h4>
                      <p>Permite filtrar por tipo de turno en la barra segmentada (<em>Diurno</em>, <em>Día</em>, <em>Noche</em> o botón <em>Todos los turnos</em>), buscar por folio/patente/nombre, filtrar por estado de entrega y acotar un período <strong>Desde / Hasta</strong> (con accesos rápidos <em>Hoy</em>, <em>7 días</em>, <em>Mes</em>).</p>
                    </div>
                  </div>
                  <div className="mf-step-item">
                    <div className="mf-step-num">2</div>
                    <div className="mf-step-content">
                      <h4>Revisión o completación con el formulario oficial completo</h4>
                      <p>Al hacer clic en la columna <strong>Conductor</strong> o <strong>TENS</strong> de cualquier registro, se abre el formulario original completo precompletado con su fecha, patente, pauta y firmas existentes.</p>
                    </div>
                  </div>
                  <div className="mf-step-item">
                    <div className="mf-step-num">3</div>
                    <div className="mf-step-content">
                      <h4>Descarga de Acta Oficial PDF con 4 firmas</h4>
                      <p>El botón <strong>PDF</strong> en la columna <em>Acta</em> genera el documento institucional con el detalle mecánico, sanitario, trazabilidad horaria y la grilla 2×2 de firmas manuscritas registradas.</p>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* CAPÍTULO 08 */}
            {isChapterVisible('cap-8') && (
              <section id="cap-8" className="mf-panel mf-chapter-card">
                <div className="mf-chapter-head">
                  <div
                    className="mf-chapter-icon"
                    style={{
                      background: 'var(--mf-tone-warning-bg)',
                      borderColor: 'var(--mf-tone-warning-border)',
                      color: 'var(--mf-tone-warning-text)',
                    }}
                  >
                    <FileDown size={20} />
                  </div>
                  <div>
                    <h3 className="mf-chapter-title">08. Novedades, Flota de Móviles y Contingencia Papel</h3>
                    <p className="mf-chapter-lead">
                      Seguimiento de fallas detectadas, mantención del parque automotriz y respaldo operacional en papel.
                    </p>
                  </div>
                </div>

                <div className="mf-two-col">
                  <div className="mf-subcard">
                    <h4>Gestión de Novedades</h4>
                    <p>Centraliza todas las alertas mecánicas y clínicas con filtro por estado (<em>Pendiente</em>, <em>En Taller</em>, <em>Resuelta</em>) y criticidad. Solo el <strong>Administrador</strong> puede eliminar novedades ingresadas por error.</p>
                  </div>
                  <div className="mf-subcard">
                    <h4>Flota de Móviles</h4>
                    <p>Permite ingresar nuevas ambulancias, actualizar su estado operativo (<em>Operativa</em>, <em>En Mantención</em>, <em>Fuera de Servicio</em>) y controlar el kilometraje acumulado.</p>
                  </div>
                  <div className="mf-subcard">
                    <h4>Documentos de Contingencia (PDF)</h4>
                    <p>Genera planillas oficiales imprimibles (<strong>CONT-COND-01</strong> y <strong>CONT-TENS-02</strong>) disponibles para todos los perfiles ante cortes de suministro o fallas de conectividad.</p>
                  </div>
                </div>
              </section>
            )}

            {/* CAPÍTULO 09 */}
            {isChapterVisible('cap-9') && (
              <section id="cap-9" className="mf-panel mf-chapter-card">
                <div className="mf-chapter-head">
                  <div
                    className="mf-chapter-icon"
                    style={{
                      background: 'var(--mf-tone-violet-bg)',
                      borderColor: 'var(--mf-tone-violet-border)',
                      color: 'var(--mf-tone-violet-text)',
                    }}
                  >
                    <Info size={20} />
                  </div>
                  <div>
                    <h3 className="mf-chapter-title">09. Administración de Usuarios (3 Campos) y Preguntas Frecuentes</h3>
                    <p className="mf-chapter-lead">
                      Reglas de formalización nominal de la nómina y respuestas a dudas habituales en auditorías y operación diaria.
                    </p>
                  </div>
                </div>

                <div className="mf-callout info">
                  <Info size={16} color="var(--mf-tone-info-text)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>Formalidad de Nómina:</strong> todo funcionario nuevo o modificado exige <strong>Nombres + Apellido Paterno + Apellido Materno</strong> en campos separados, almacenados en mayúsculas. Al editar un nombre, se puede activar la actualización retroactiva para que todas sus actas históricas reflejen el nombre oficial sin alterar firmas ni accesos.
                  </div>
                </div>

                <div className="mf-faq-list">
                  {FAQ_ITEMS.map((item, idx) => {
                    const isOpen = openFaqIdx === idx;
                    return (
                      <div key={idx} className="mf-faq-item">
                        <button
                          type="button"
                          className="mf-faq-trigger"
                          aria-expanded={isOpen}
                          onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                        >
                          <span>{item.q}</span>
                          {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                        </button>
                        {isOpen && <div className="mf-faq-body">{item.a}</div>}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        </div>
      )}

      {/* PESTAÑA 3: DIAGRAMA DE CLASES UML 2.5 (SOLO ADMINISTRADOR) */}
      {effectiveTab === 'class_diagram' && isAdminRole && <ClassDiagramTab />}
    </div>
  );
};
