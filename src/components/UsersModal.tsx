"use client";

import { useCallback, useEffect, useState } from "react";
import {
  X,
  Users,
  UserPlus,
  User,
  Lock,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Shield,
} from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import { validatePassword, validateUsername } from "@/lib/auth";
import { UserRole } from "@/types/inventory";
import { formatDateTime } from "@/utils/format";

interface ManagedUser {
  id: string;
  username: string;
  role: UserRole;
  created_at: string;
  last_sign_in_at: string | null;
  is_current: boolean;
}

interface UsersModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function UsersModal({ isOpen, onClose }: UsersModalProps) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [adminNotConfigured, setAdminNotConfigured] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<UserRole>("vendedor");
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const getAccessToken = async (): Promise<string | null> => {
    const supabase = getSupabaseClient();
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token || null;
  };

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setAdminNotConfigured(false);

    try {
      const token = await getAccessToken();
      if (!token) {
        setLoadError(
          "No se encontró una sesión activa. Volvé a iniciar sesión."
        );
        setLoading(false);
        return;
      }

      const res = await fetch("/api/users", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = await res.json().catch(() => ({}));

      if (res.status === 503 && payload.code === "ADMIN_NOT_CONFIGURED") {
        setAdminNotConfigured(true);
        setLoading(false);
        return;
      }

      if (!res.ok) {
        setLoadError(
          payload.error || "No se pudo cargar la lista de usuarios."
        );
        setLoading(false);
        return;
      }

      setUsers(Array.isArray(payload.users) ? payload.users : []);
    } catch {
      setLoadError("Error de conexión al cargar usuarios.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setSuccessMessage(null);
    setUsername("");
    setPassword("");
    setConfirmPassword("");
    setRole("vendedor");
    fetchUsers();
  }, [isOpen, fetchUsers]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    const usernameError = validateUsername(username);
    if (usernameError) {
      setFormError(usernameError);
      return;
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      setFormError(passwordError);
      return;
    }

    if (password !== confirmPassword) {
      setFormError("Las contraseñas no coinciden.");
      return;
    }

    setSubmitting(true);
    try {
      const token = await getAccessToken();
      if (!token) {
        setFormError("Sesión expirada. Volvé a iniciar sesión.");
        setSubmitting(false);
        return;
      }

      const res = await fetch("/api/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ username, password, role }),
      });

      const payload = await res.json().catch(() => ({}));
      if (res.status === 503 && payload.code === "ADMIN_NOT_CONFIGURED") {
        setAdminNotConfigured(true);
        setSubmitting(false);
        return;
      }

      if (!res.ok) {
        setFormError(payload.error || "No se pudo crear el usuario.");
        setSubmitting(false);
        return;
      }

      if (payload.user) {
        setUsers((prev) => [payload.user as ManagedUser, ...prev]);
        setSuccessMessage(
          `Usuario "${payload.user.username}" (${
            payload.user.role === "admin" ? "Administrador" : "Vendedor"
          }) creado. Ya puede ingresar.`
        );
      }
      setUsername("");
      setPassword("");
      setConfirmPassword("");
      setRole("vendedor");
    } catch {
      setFormError("Error de conexión al crear el usuario.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleRole = async (user: ManagedUser) => {
    const nextRole: UserRole = user.role === "admin" ? "vendedor" : "admin";
    setUpdatingId(user.id);
    setFormError(null);
    setSuccessMessage(null);

    try {
      const token = await getAccessToken();
      if (!token) {
        setFormError("Sesión expirada. Volvé a iniciar sesión.");
        setUpdatingId(null);
        return;
      }

      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: user.id, role: nextRole }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(payload.error || "No se pudo cambiar el rol.");
        setUpdatingId(null);
        return;
      }

      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, role: nextRole } : u))
      );
      setSuccessMessage(
        `Rol de "${user.username}" actualizado a ${
          nextRole === "admin" ? "Administrador" : "Vendedor"
        }.`
      );
    } catch {
      setFormError("Error de conexión al actualizar el rol.");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteUser = async (user: ManagedUser) => {
    const confirmed = window.confirm(
      `¿Seguro que querés eliminar el usuario "${user.username}"? Ya no podrá ingresar al sistema.`
    );
    if (!confirmed) return;

    setDeletingId(user.id);
    setFormError(null);
    setSuccessMessage(null);

    try {
      const token = await getAccessToken();
      if (!token) {
        setFormError("Sesión expirada. Volvé a iniciar sesión.");
        setDeletingId(null);
        return;
      }

      const res = await fetch(
        `/api/users?id=${encodeURIComponent(user.id)}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(payload.error || "No se pudo eliminar el usuario.");
        setDeletingId(null);
        return;
      }

      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      setSuccessMessage(`Usuario "${user.username}" eliminado.`);
    } catch {
      setFormError("Error de conexión al eliminar el usuario.");
    } finally {
      setDeletingId(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-sky-400" />
            <h2 className="text-base font-semibold text-white">
              Gestión de usuarios y roles
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {adminNotConfigured ? (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3">
              <div className="flex items-start gap-2.5 text-amber-300">
                <KeyRound className="w-5 h-5 mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold">
                    Falta configurar la clave secreta de Supabase
                  </h3>
                  <p className="text-xs text-amber-200/80 mt-1 leading-relaxed">
                    Para crear y eliminar usuarios desde el panel, agregá tu{" "}
                    <code className="px-1.5 py-0.5 rounded bg-slate-950 text-amber-300">
                      SUPABASE_SECRET_KEY
                    </code>{" "}
                    en{" "}
                    <code className="px-1.5 py-0.5 rounded bg-slate-950 text-slate-200">
                      .env.local
                    </code>{" "}
                    y en Vercel.
                  </p>
                </div>
              </div>

              <pre className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-sky-300 overflow-x-auto">
                {`SUPABASE_SECRET_KEY=sb_secret_...`}
              </pre>
            </div>
          ) : (
            <>
              <form
                onSubmit={handleCreateUser}
                className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-4"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <UserPlus className="w-4 h-4 text-sky-400" />
                  Crear nuevo usuario
                </div>

                {formError && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                {successMessage && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{successMessage}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Nombre de usuario
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        autoComplete="off"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="ej: ventas"
                        className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Rol de acceso
                    </label>
                    <div className="relative">
                      <Shield className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <select
                        value={role}
                        onChange={(e) => setRole(e.target.value as UserRole)}
                        className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
                      >
                        <option value="vendedor">
                          Vendedor (sin costos ni borrado)
                        </option>
                        <option value="admin">
                          Administrador (acceso total)
                        </option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Contraseña
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Mín. 6 caracteres"
                        className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Confirmar contraseña
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repetí la clave"
                        className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] text-slate-500">
                    <strong>Vendedor:</strong> busca, escanea, vende y comparte
                    por WhatsApp, pero no ve costos, ganancias ni puede eliminar
                    productos o usuarios.
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-semibold text-xs transition-colors shrink-0"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Creando...
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" />
                        Crear usuario
                      </>
                    )}
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Usuarios con acceso ({users.length})
                </h3>

                {loading ? (
                  <div className="flex items-center justify-center py-8 text-slate-400 gap-2 text-sm">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Cargando usuarios...
                  </div>
                ) : loadError ? (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{loadError}</span>
                  </div>
                ) : users.length === 0 ? (
                  <p className="text-center py-8 text-sm text-slate-400">
                    No hay usuarios registrados.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {users.map((u) => (
                      <div
                        key={u.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                            <User className="w-4 h-4 text-sky-400" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-medium text-white truncate">
                                {u.username}
                              </p>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                                  u.role === "admin"
                                    ? "bg-violet-500/15 border-violet-500/30 text-violet-300"
                                    : "bg-amber-500/15 border-amber-500/30 text-amber-300"
                                }`}
                              >
                                {u.role === "admin" ? "Admin" : "Vendedor"}
                              </span>
                              {u.is_current && (
                                <span className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30 text-[10px] font-semibold text-sky-300 shrink-0">
                                  Tu cuenta
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Creado: {formatDateTime(u.created_at)}
                              {u.last_sign_in_at
                                ? ` · Último ingreso: ${formatDateTime(
                                    u.last_sign_in_at
                                  )}`
                                : " · Sin ingresos aún"}
                            </p>
                          </div>
                        </div>

                        {!u.is_current && (
                          <div className="flex items-center gap-1.5 shrink-0 pl-12 sm:pl-0">
                            <button
                              type="button"
                              onClick={() => handleToggleRole(u)}
                              disabled={updatingId === u.id}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] font-medium text-slate-300 transition-colors disabled:opacity-50"
                            >
                              {updatingId === u.id
                                ? "..."
                                : u.role === "admin"
                                ? "Pasar a Vendedor"
                                : "Hacer Admin"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u)}
                              disabled={deletingId === u.id}
                              title="Eliminar usuario"
                              className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 disabled:opacity-50 transition-colors"
                            >
                              {deletingId === u.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Trash2 className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
