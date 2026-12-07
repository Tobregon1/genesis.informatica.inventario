"use client";

import { useEffect, useState } from "react";
import {
  Lock,
  User,
  Loader2,
  Instagram,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import {
  identifierToLoginEmail,
  usernameToInternalEmail,
  validatePassword,
  validateUsername,
} from "@/lib/auth";

export default function LoginForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetch("/api/setup")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.needsSetup) {
          setNeedsSetup(true);
        }
      })
      .catch(() => {
        // Si falla la consulta, se muestra el login normal
      })
      .finally(() => {
        if (active) setCheckingSetup(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const trimmed = username.trim();
    if (!trimmed) {
      setError("Ingresá tu nombre de usuario.");
      setLoading(false);
      return;
    }

    const supabase = getSupabaseClient();
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: identifierToLoginEmail(trimmed),
      password,
    });

    if (authError) {
      setError("Credenciales inválidas. Verificá tu usuario y contraseña.");
    }
    setLoading(false);
  };

  const handleInitialSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const usernameError = validateUsername(username);
    if (usernameError) {
      setError(usernameError);
      return;
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(payload.error || "No se pudo crear el usuario inicial.");
        if (res.status === 403) {
          setNeedsSetup(false);
        }
        setLoading(false);
        return;
      }

      const supabase = getSupabaseClient();
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email: usernameToInternalEmail(username),
        password,
      });

      if (loginError) {
        setNeedsSetup(false);
        setError(
          "Usuario creado correctamente. Ingresá tus datos para iniciar sesión."
        );
      }
    } catch {
      setError("Error de conexión al crear el usuario inicial.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <div className="w-full max-w-md bg-slate-900/90 border border-slate-800 rounded-2xl shadow-2xl p-8">
        <div className="flex flex-col items-center text-center mb-8">
          <img
            src="/logo-horizontal.jpg"
            alt="Génesis Informática"
            className="w-full max-w-[270px] h-auto object-contain mix-blend-screen select-none mb-2"
          />
          <h1 className="sr-only">Génesis Informática</h1>
          <p className="text-sm text-slate-400">
            Panel de Gestión de Inventario
          </p>
          <a
            href="https://instagram.com/_genesis.informatica"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300 mt-2 transition-colors"
          >
            <Instagram className="w-3.5 h-3.5" />
            @_genesis.informatica
          </a>
        </div>

        {checkingSetup ? (
          <div className="flex items-center justify-center py-8 text-slate-400 text-sm gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Verificando acceso...
          </div>
        ) : needsSetup ? (
          <form onSubmit={handleInitialSetup} className="space-y-4">
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-200 text-xs leading-relaxed">
              <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-sky-400" />
              <span>
                <strong>Primera configuración:</strong> creá tu usuario
                administrador solo con nombre de usuario y contraseña.
              </span>
            </div>

            {error && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="setup-username"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Nombre de usuario
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="setup-username"
                  name="username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="tobias"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="setup-password"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Contraseña
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="setup-password"
                  name="password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="setup-confirm-password"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Confirmar contraseña
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="setup-confirm-password"
                  name="confirm-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repetí tu contraseña"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-semibold rounded-xl text-sm transition-colors flex items-center justify-center gap-2 mt-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creando usuario...
                </>
              ) : (
                "Crear usuario e ingresar"
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="login-username"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Nombre de usuario
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-username"
                  name="username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="tobias"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Contraseña
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-semibold rounded-xl text-sm transition-colors flex items-center justify-center gap-2 mt-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Ingresando...
                </>
              ) : (
                "Ingresar al sistema"
              )}
            </button>
          </form>
        )}

        <p className="text-[11px] text-slate-500 text-center mt-6">
          Acceso restringido. Los nuevos usuarios se crean desde el panel una vez conectado.
        </p>
      </div>
    </div>
  );
}
