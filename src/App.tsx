import React, { useState } from 'react';
import { useAuth } from './context/AuthContext';
import { useTheme } from './context/ThemeContext';
import { LoginView } from './views/LoginView';
import { FormularioConductorView } from './views/FormularioConductorView';
import { FormularioTensView } from './views/FormularioTensView';
import { GestionNovedadesView } from './views/GestionNovedadesView';
import { MantenedorMovilesView } from './views/MantenedorMovilesView';
import { MantenedorUsuariosView } from './views/MantenedorUsuariosView';
import { DashboardGestionView } from './views/DashboardGestionView';
import { DocumentosContingenciaView } from './views/DocumentosContingenciaView';
import { ManualAndFlowPanel } from './views/ManualAndFlowPanel';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import {
  Ambulance,
  Truck,
  HeartPulse,
  AlertTriangle,
  Users,
  BarChart3,
  LogOut,
  Menu,
  X,
  FileDown,
  KeyRound,
  Sun,
  Moon,
  BookOpen,
} from 'lucide-react';

export function App() {
  const { currentUser, loading, logout, hasRole } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<string>('default');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  // Mientras Firebase verifica la sesión activa (al hacer F5 o recargar)
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-[#070c18] flex flex-col items-center justify-center text-slate-900 dark:text-white p-4 transition-colors">
        <div className="w-12 h-12 rounded-2xl bg-sky-600 dark:bg-sky-500 flex items-center justify-center mb-4 shadow-lg shadow-sky-600/20 animate-pulse">
          <Ambulance className="w-6 h-6 text-white" />
        </div>
        <p className="font-bold text-sm tracking-tight">Cargando Sistema Hospitalario...</p>
        <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Verificando sesión segura • Hospital de Villarrica
        </span>
      </div>
    );
  }

  // If not logged in, render Login
  if (!currentUser) {
    return <LoginView />;
  }

  // Determine initial tab according to role
  const getEffectiveTab = () => {
    if (activeTab !== 'default') return activeTab;
    if (currentUser.rol === 'conductor') return 'conductor';
    if (currentUser.rol === 'tens') return 'tens';
    return 'dashboard';
  };

  const currentTab = getEffectiveTab();

  // Role permissions
  const canSeeConductor = hasRole(['conductor', 'calidad', 'transporte', 'admin']);
  const canSeeTens = hasRole(['tens', 'calidad', 'transporte', 'admin']);
  const canSeeGestion = hasRole(['calidad', 'transporte', 'admin']);
  const canSeeManual = hasRole(['admin', 'calidad']);

  const navBtnClass = (isActive: boolean, activeBg: string) =>
    `flex items-center gap-1.5 px-2 py-2 rounded-xl text-[11px] font-bold transition-all whitespace-nowrap ${isActive
      ? `${activeBg} text-white shadow-sm`
      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80'
    }`;

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#070c18] text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
      {/* Password modal: forced when temporary or opened voluntarily */}
      <ChangePasswordModal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
      />

      {/* Top Clinical Navigation Bar — Light & Dark modes */}
      <header className="bg-white/95 dark:bg-[#0b1222]/95 backdrop-blur-md text-slate-900 dark:text-white border-b border-slate-200/90 dark:border-slate-800 sticky top-0 z-40 shadow-xs transition-colors">
        <div className="w-full max-w-[1620px] mx-auto px-4 sm:px-6 flex items-center justify-between min-h-[4.75rem] py-2.5 gap-3">
          {/* Logo & Title */}
          <div className="flex items-center gap-3 flex-shrink-0">
            <div className="w-10 h-10 rounded-xl bg-sky-600 dark:bg-sky-500 flex items-center justify-center text-white shadow-sm flex-shrink-0">
              <Ambulance className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 whitespace-nowrap">
                <span className="font-extrabold text-sm tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                  HOSPITAL DE VILLARRICA
                </span>
                <span className="text-[10px] font-bold bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 px-2 py-0.5 rounded-full border border-sky-200 dark:border-sky-500/30 whitespace-nowrap">
                  Acreditación
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug whitespace-nowrap">
                Entrega de Turno de Ambulancias
              </p>
            </div>
          </div>

          {/* Desktop Navigation — strictly 1 single row */}
          <nav className="hidden lg:flex items-center gap-1 flex-nowrap justify-center" aria-label="Navegación principal">
            {canSeeConductor && (
              <button
                type="button"
                onClick={() => setActiveTab('conductor')}
                className={navBtnClass(currentTab === 'conductor', 'bg-sky-600 dark:bg-sky-500')}
              >
                <Truck className="w-3.5 h-3.5 flex-shrink-0" />
                <span>Turno Conductor</span>
              </button>
            )}

            {canSeeTens && (
              <button
                type="button"
                onClick={() => setActiveTab('tens')}
                className={navBtnClass(currentTab === 'tens', 'bg-teal-600 dark:bg-teal-500')}
              >
                <HeartPulse className="w-3.5 h-3.5 flex-shrink-0" />
                <span>Turno TENS</span>
              </button>
            )}

            {canSeeGestion && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('dashboard')}
                  className={navBtnClass(currentTab === 'dashboard', 'bg-indigo-600 dark:bg-indigo-500')}
                >
                  <BarChart3 className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>Auditoría & Turnos</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('novedades')}
                  className={navBtnClass(currentTab === 'novedades', 'bg-amber-600 dark:bg-amber-500')}
                >
                  <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>Novedades</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('moviles')}
                  className={navBtnClass(currentTab === 'moviles', 'bg-blue-600 dark:bg-blue-500')}
                >
                  <Ambulance className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>Flota Móviles</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('usuarios')}
                  className={navBtnClass(currentTab === 'usuarios', 'bg-purple-600 dark:bg-purple-500')}
                >
                  <Users className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>Usuarios</span>
                </button>
              </>
            )}

            {/* Documentos de Contingencia: Disponible para TODOS los perfiles */}
            <button
              type="button"
              onClick={() => setActiveTab('contingencia')}
              className={`flex items-center gap-1.5 px-2 py-2 rounded-xl text-[11px] font-bold transition-all whitespace-nowrap ${currentTab === 'contingencia'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/15'
                }`}
            >
              <FileDown className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Contingencia</span>
            </button>

            {/* Manual de Usuario y Flujos: Exclusivo para Administrador y Oficina de Calidad */}
            {canSeeManual && (
              <button
                type="button"
                onClick={() => setActiveTab('manual')}
                className={navBtnClass(currentTab === 'manual', 'bg-slate-900 dark:bg-sky-500 dark:text-slate-950')}
                title="Manual Operativo y Flujograma (Exclusivo Administración y Calidad)"
              >
                <BookOpen className="w-3.5 h-3.5 flex-shrink-0" />
                <span>Manual & Flujos</span>
              </button>
            )}
          </nav>

          {/* Theme Toggle, User profile & Logout */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <div className="hidden xl:block text-right space-y-0.5 py-0.5 pr-1">
              <span className="block text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight whitespace-nowrap uppercase">
                {currentUser.nombre}
              </span>
              <span className="block text-[10px] font-medium text-sky-700 dark:text-sky-400 capitalize leading-tight whitespace-nowrap">
                {currentUser.rol} {currentUser.cargo ? `• ${currentUser.cargo}` : ''}
              </span>
            </div>

            {/* Light / Dark Mode Switch */}
            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Cambiar a Modo Claro' : 'Cambiar a Modo Oscuro'}
              aria-label={isDark ? 'Cambiar a Modo Claro' : 'Cambiar a Modo Oscuro'}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-300 transition-colors border border-slate-200 dark:border-slate-700 text-[11px] font-bold"
            >
              {isDark ? (
                <>
                  <Sun className="w-4 h-4 text-amber-400" />
                  <span className="hidden sm:inline text-slate-200">Claro</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-sky-600" />
                  <span className="hidden sm:inline text-slate-700">Oscuro</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setPasswordModalOpen(true)}
              title="Cambiar Mi Contraseña"
              aria-label="Cambiar Mi Contraseña"
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-sky-500/20 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors border border-slate-200 dark:border-slate-700"
            >
              <KeyRound className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={logout}
              title="Cerrar Sesión"
              aria-label="Cerrar Sesión"
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-500/20 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 transition-colors border border-slate-200 dark:border-slate-700"
            >
              <LogOut className="w-4 h-4" />
            </button>

            {/* Mobile Hamburger */}
            <button
              type="button"
              aria-label="Abrir menú de navegación"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 lg:hidden border border-slate-200 dark:border-slate-700"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white dark:bg-[#0b1222] border-t border-slate-200 dark:border-slate-800 p-4 space-y-2 shadow-lg">
            <div className="pb-2.5 mb-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                Conectado como: <strong className="text-slate-900 dark:text-white uppercase">{currentUser.nombre}</strong> ({currentUser.rol})
              </span>
            </div>

            {canSeeConductor && (
              <button
                type="button"
                onClick={() => { setActiveTab('conductor'); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-2 p-2.5 rounded-xl text-xs font-bold ${currentTab === 'conductor' ? 'bg-sky-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
              >
                <Truck className="w-4 h-4" />
                <span>Turno Conductor</span>
              </button>
            )}

            {canSeeTens && (
              <button
                type="button"
                onClick={() => { setActiveTab('tens'); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-2 p-2.5 rounded-xl text-xs font-bold ${currentTab === 'tens' ? 'bg-teal-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
              >
                <HeartPulse className="w-4 h-4" />
                <span>Turno TENS (Cabina)</span>
              </button>
            )}

            {canSeeGestion && (
              <>
                <button
                  type="button"
                  onClick={() => { setActiveTab('dashboard'); setMobileMenuOpen(false); }}
                  className={`w-full flex items-center gap-2 p-2.5 rounded-xl text-xs font-bold ${currentTab === 'dashboard' ? 'bg-indigo-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                >
                  <BarChart3 className="w-4 h-4" />
                  <span>Auditoría & Turnos</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setActiveTab('novedades'); setMobileMenuOpen(false); }}
                  className={`w-full flex items-center gap-2 p-2.5 rounded-xl text-xs font-bold ${currentTab === 'novedades' ? 'bg-amber-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                >
                  <AlertTriangle className="w-4 h-4" />
                  <span>Novedades Calidad</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setActiveTab('moviles'); setMobileMenuOpen(false); }}
                  className={`w-full flex items-center gap-2 p-2.5 rounded-xl text-xs font-bold ${currentTab === 'moviles' ? 'bg-blue-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                >
                  <Ambulance className="w-4 h-4" />
                  <span>Flota Móviles</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setActiveTab('usuarios'); setMobileMenuOpen(false); }}
                  className={`w-full flex items-center gap-2 p-2.5 rounded-xl text-xs font-bold ${currentTab === 'usuarios' ? 'bg-purple-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                >
                  <Users className="w-4 h-4" />
                  <span>Usuarios</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => { setActiveTab('contingencia'); setMobileMenuOpen(false); }}
              className={`w-full flex items-center gap-2 p-2.5 rounded-xl text-xs font-bold ${currentTab === 'contingencia' ? 'bg-amber-600 text-white' : 'text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/15'
                }`}
            >
              <FileDown className="w-4 h-4" />
              <span>Documentos Contingencia</span>
            </button>

            {canSeeManual && (
              <button
                type="button"
                onClick={() => { setActiveTab('manual'); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-2 p-2.5 rounded-xl text-xs font-bold ${currentTab === 'manual' ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>Manual & Flujos</span>
              </button>
            )}
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className={`flex-1 w-full mx-auto p-4 sm:p-6 lg:p-8 ${currentTab === 'manual' ? 'max-w-[1520px]' : 'max-w-7xl'}`}>
        {currentTab === 'conductor' && canSeeConductor && <FormularioConductorView />}
        {currentTab === 'tens' && canSeeTens && <FormularioTensView />}
        {currentTab === 'dashboard' && canSeeGestion && <DashboardGestionView />}
        {currentTab === 'novedades' && canSeeGestion && <GestionNovedadesView />}
        {currentTab === 'moviles' && canSeeGestion && <MantenedorMovilesView />}
        {currentTab === 'usuarios' && canSeeGestion && <MantenedorUsuariosView />}
        {currentTab === 'contingencia' && <DocumentosContingenciaView />}
        {currentTab === 'manual' && canSeeManual && <ManualAndFlowPanel />}
      </main>

      {/* Footer */}
      <footer className="bg-white dark:bg-[#0b1222] border-t border-slate-200 dark:border-slate-800 py-4 px-6 text-center text-xs text-slate-500 dark:text-slate-400 transition-colors">
        <p className="font-semibold text-slate-700 dark:text-slate-200">
          Hospital de Villarrica • Servicio de Salud Araucanía Sur (SSASUR)
        </p>
        <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
          Proceso de Acreditación de Calidad y Seguridad del Paciente en Traslados Asistenciales
        </p>
      </footer>
    </div>
  );
}

export default App;
