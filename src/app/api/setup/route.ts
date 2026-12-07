import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabaseAdmin";
import {
  normalizeUsername,
  usernameToInternalEmail,
  validatePassword,
  validateUsername,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const adminClient = getSupabaseAdminClient();
  if (!adminClient) {
    return NextResponse.json({
      adminConfigured: false,
      needsSetup: false,
    });
  }

  const { data, error } = await adminClient.auth.admin.listUsers({
    page: 1,
    perPage: 1,
  });

  if (error) {
    return NextResponse.json({
      adminConfigured: true,
      needsSetup: false,
    });
  }

  return NextResponse.json({
    adminConfigured: true,
    needsSetup: data.users.length === 0,
  });
}

export async function POST(request: NextRequest) {
  const adminClient = getSupabaseAdminClient();
  if (!adminClient) {
    return NextResponse.json(
      {
        error:
          "Falta configurar SUPABASE_SECRET_KEY en el servidor para crear usuarios desde la app.",
      },
      { status: 503 }
    );
  }

  const { data: existing, error: listError } =
    await adminClient.auth.admin.listUsers({
      page: 1,
      perPage: 1,
    });

  if (listError) {
    return NextResponse.json(
      { error: "No se pudo verificar el estado inicial del sistema." },
      { status: 500 }
    );
  }

  if (existing.users.length > 0) {
    return NextResponse.json(
      {
        error:
          "Ya existe al menos un usuario registrado. Iniciá sesión para administrar usuarios.",
      },
      { status: 403 }
    );
  }

  let body: { username?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Solicitud inválida." },
      { status: 400 }
    );
  }

  const rawUsername = typeof body.username === "string" ? body.username : "";
  const password = typeof body.password === "string" ? body.password : "";

  const usernameError = validateUsername(rawUsername);
  if (usernameError) {
    return NextResponse.json({ error: usernameError }, { status: 400 });
  }

  const passwordError = validatePassword(password);
  if (passwordError) {
    return NextResponse.json({ error: passwordError }, { status: 400 });
  }

  const username = normalizeUsername(rawUsername);
  const internalEmail = usernameToInternalEmail(username);

  const { error } = await adminClient.auth.admin.createUser({
    email: internalEmail,
    password,
    email_confirm: true,
    app_metadata: {
      role: "admin",
    },
    user_metadata: {
      username,
      role: "admin",
    },
  });

  if (error) {
    return NextResponse.json(
      { error: "No se pudo crear el usuario inicial: " + error.message },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true, username }, { status: 201 });
}
