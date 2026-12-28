import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import {
  Ambulance,
  Lock,
  User,
  ArrowRight,
  ShieldCheck,
  HeartPulse,
  Wifi,
  KeyRound,
  Send,
  CheckCircle2,
  AlertTriangle,
  Sun,
  Moon,
  Eye,
  EyeOff,
  X,
} from "lucide-react";
import { formatRut } from "../utils/authUtils";
import { resolveAuthEmail } from "../firebase/firestoreService";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../firebase/config";

export const LoginView: React.FC = () => {
  const { login } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [credential, setCredential] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Modal / Estado de recuperación de clave
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotInput, setForgotInput] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMsg, setForgotMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await login(credential, password);
    setLoading(false);
    if (!res.success) {
      setError(res.error || "Error al iniciar sesión.");
    }
  };

  const handleCredentialChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val.includes("@")) {
      setCredential(val);
    } else {
      setCredential(formatRut(val));
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotMsg(null);
    const input = (forgotInput || credential || "").trim();
    if (!input) {
      setForgotMsg({ type: 'error', text: 'Por favor ingrese su RUN o correo institucional.' });
      return;
    }
    setForgotLoading(true);
    try {
      const email = await resolveAuthEmail(input);
      if (!email || !email.includes('@')) {
        setForgotMsg({ type: 'error', text: 'No se encontró un correo institucional asociado a este RUN.' });
        return;
      }
      await sendPasswordResetEmail(auth, email);
      setForgotMsg({
        type: 'success',
        text: `Enlace oficial de restablecimiento enviado a ${email}. Revisa tu bandeja de entrada o spam para definir tu clave e ingresar con tu RUN.`
      });
    } catch (err: any) {
      if (err.code === 'auth/user-not-found') {
        setForgotMsg({ type: 'error', text: 'No se encontró ningún usuario con ese RUN o correo.' });
      } else {
        setForgotMsg({ type: 'error', text: err.message || 'Error al enviar enlace de restablecimiento.' });
      }
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#070c18] transition-colors duration-200 flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Subtle clinical accent field */}
      <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[38rem] h-[22rem] bg-sky-500/12 dark:bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top-right Light / Dark toggle */}
      <div className="fixed top-4 right-4 z-20">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? "Cambiar a Modo Claro" : "Cambiar a Modo Oscuro"}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700/80 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          {isDark ? (
            <>
              <Sun className="w-4 h-4 text-amber-400" />
              <span>Modo Claro</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-sky-600" />
              <span>Modo Oscuro</span>
            </>
          )}
        </button>
      </div>

      <div className="max-w-md w-full relative z-10">
        {/* Header */}
        <div className="text-center mb-7">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-sky-600 dark:bg-sky-500 shadow-lg shadow-sky-600/20 text-white mb-4">
            <Ambulance className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Hospital de Villarrica
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 font-medium">
            Sistema Oficial de Entrega de Turno de Ambulancias
          </p>
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-sky-300 text-xs font-semibold shadow-xs">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Proceso de Acreditación Institucional</span>
          </div>
        </div>

        {/* Card */}
        <div className="clinical-card rounded-2xl p-7">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-1">Iniciar Sesión</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
            Ingresa con tu RUN/RUT de funcionario o correo de administrador
          </p>

          {error && (
            <div className="mb-4 p-3 text-xs bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 rounded-xl border border-rose-200 dark:border-rose-500/30 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-500 dark:text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-credential" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                RUT de funcionario (o correo)
              </label>
              <div className="relative">
                <input
                  id="login-credential"
                  type="text"
                  required
                  autoComplete="username"
                  value={credential}
                  onChange={handleCredentialChange}
                  placeholder="12.345.678-9 (o correo institucional)"
                  className="w-full px-3.5 py-2.5 pl-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm font-mono"
                />
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 pl-10 pr-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <button
                  type="button"
                  aria-label="Mostrar u ocultar contraseña"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-2.5 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="flex justify-end mt-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setForgotInput(credential);
                    setForgotMsg(null);
                    setShowForgotModal(true);
                  }}
                  className="text-xs text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 font-semibold transition-colors"
                >
                  ¿Olvidaste tu contraseña o necesitas recuperarla?
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 font-bold rounded-xl text-sm transition-all shadow-md shadow-sky-600/20 active:scale-[0.99] disabled:opacity-50"
            >
              <span>{loading ? "Verificando acceso..." : "Ingresar al Sistema"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Modal Recuperación de Contraseña */}
          {showForgotModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
              <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-700/80 space-y-4">
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-sky-700 dark:text-sky-300 font-bold text-sm">
                    <KeyRound className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    <span>Recuperar / Definir Clave</span>
                  </div>
                  <button
                    type="button"
                    aria-label="Cerrar"
                    onClick={() => setShowForgotModal(false)}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Ingresa tu RUN institucional o correo registrado. Si presentas inconvenientes con el correo, solicita a Transporte o Administración la asignación directa de tu clave.
                </p>

                {forgotMsg && (
                  <div className={`p-3 text-xs rounded-xl flex items-start gap-2 border ${
                    forgotMsg.type === 'success' 
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30' 
                      : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30'
                  }`}>
                    {forgotMsg.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-500 dark:text-rose-400 mt-0.5" />
                    )}
                    <span>{forgotMsg.text}</span>
                  </div>
                )}

                <form onSubmit={handleForgotSubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      RUN o correo institucional
                    </label>
                    <input
                      type="text"
                      required
                      value={forgotInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForgotInput(val.includes("@") ? val : formatRut(val));
                      }}
                      placeholder="12.345.678-9 (o correo)"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs font-mono font-semibold"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowForgotModal(false)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold"
                    >
                      Cerrar
                    </button>
                    <button
                      type="submit"
                      disabled={forgotLoading}
                      className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm disabled:opacity-50 transition-all"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{forgotLoading ? "Enviando..." : "Enviar Enlace"}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Security notice */}
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <Wifi className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
              <span>
                Acceso protegido para funcionarios del <strong className="text-slate-700 dark:text-slate-200">Hospital de Villarrica</strong>, con respaldo ante señal inestable en ruta.
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center mt-6 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
          <HeartPulse className="w-3.5 h-3.5 text-rose-500" />
          <span>Servicio de Salud Araucanía Sur • Red Asistencial MINSAL</span>
        </div>
      </div>
    </div>
  );
};
