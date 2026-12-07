import { UserRole } from "@/types/inventory";

export const INTERNAL_AUTH_DOMAIN = "genesis.app";

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateUsername(raw: string): string | null {
  const username = normalizeUsername(raw);

  if (!username) {
    return "Ingresá un nombre de usuario.";
  }

  if (username.includes("@")) {
    return "No hace falta ingresar un correo; usá solo un nombre de usuario (ej: tobias o admin).";
  }

  if (username.length < 3 || username.length > 30) {
    return "El nombre de usuario debe tener entre 3 y 30 caracteres.";
  }

  if (
    !/^[a-z0-9](?:[a-z0-9._-]{1,28}[a-z0-9])?$/.test(username) ||
    username.includes("..")
  ) {
    return "Usá solo letras, números, puntos, guiones o guion bajo (sin espacios).";
  }

  return null;
}

export function validatePassword(password: string): string | null {
  if (!password || password.length < 6) {
    return "La contraseña debe tener al menos 6 caracteres.";
  }
  return null;
}

export function usernameToInternalEmail(username: string): string {
  return `${normalizeUsername(username)}@${INTERNAL_AUTH_DOMAIN}`;
}

export function identifierToLoginEmail(input: string): string {
  const cleaned = input.trim().toLowerCase();
  if (cleaned.includes("@")) {
    return cleaned;
  }
  return `${cleaned}@${INTERNAL_AUTH_DOMAIN}`;
}

export function formatDisplayUsername(
  user:
    | {
        email?: string | null;
        user_metadata?: Record<string, unknown> | null;
      }
    | null
    | undefined
): string {
  const metaUsername = user?.user_metadata?.username;
  if (typeof metaUsername === "string" && metaUsername.trim()) {
    return metaUsername.trim();
  }

  const email = user?.email?.trim() || "";
  const suffix = `@${INTERNAL_AUTH_DOMAIN}`;
  if (email.toLowerCase().endsWith(suffix)) {
    return email.slice(0, -suffix.length);
  }

  return email || "Administrador";
}

export function getUserRole(
  user:
    | {
        app_metadata?: Record<string, unknown> | null;
        user_metadata?: Record<string, unknown> | null;
      }
    | null
    | undefined
): UserRole {
  const appRole = user?.app_metadata?.role;
  if (appRole === "vendedor" || appRole === "admin") {
    return appRole;
  }
  const metaRole = user?.user_metadata?.role;
  if (metaRole === "vendedor" || metaRole === "admin") {
    return metaRole;
  }
  // Cuentas previas sin rol explícito mantienen acceso de administrador
  return "admin";
}
