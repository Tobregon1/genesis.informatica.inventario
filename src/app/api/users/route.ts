import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabaseAdmin";
import {
  formatDisplayUsername,
  normalizeUsername,
  usernameToInternalEmail,
  validatePassword,
  validateUsername,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

async function authenticateRequest(request: NextRequest) {
  const adminClient = getSupabaseAdminClient();
  if (!adminClient) {
    return {
      errorResponse: NextResponse.json(
        {
          code: "ADMIN_NOT_CONFIGURED",
          error:
            "Falta configurar SUPABASE_SECRET_KEY en el servidor para administrar usuarios.",
        },
        { status: 503 }
      ),
    };
  }

  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!token) {
    return {
      errorResponse: NextResponse.json(
        { error: "Sesión no autorizada. Volvé a iniciar sesión." },
        { status: 401 }
      ),
    };
  }

  const { data, error } = await adminClient.auth.getUser(token);
  if (error || !data.user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Tu sesión venció o no es válida. Volvé a iniciar sesión." },
        { status: 401 }
      ),
    };
  }

  return { adminClient, currentUser: data.user };
}

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  const { adminClient, currentUser } = auth;
  const { data, error } = await adminClient.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });

  if (error) {
    return NextResponse.json(
      { error: "No se pudo obtener la lista de usuarios." },
      { status: 500 }
    );
  }

  const users = [...data.users]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
    .map((u) => ({
      id: u.id,
      username: formatDisplayUsername(u),
      created_at: u.created_at,
      last_sign_in_at: u.last_sign_in_at ?? null,
      is_current: u.id === currentUser.id,
    }));

  return NextResponse.json({ users });
}

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if ("errorResponse" in auth) {
    return auth.errorResponse;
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

  const { data, error } = await auth.adminClient.auth.admin.createUser({
    email: internalEmail,
    password,
    email_confirm: true,
    user_metadata: {
      username,
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
      return NextResponse.json(
        { error: "Ese nombre de usuario ya existe. Elegí otro." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "No se pudo crear el usuario: " + error.message },
      { status: 400 }
    );
  }

  return NextResponse.json(
    {
      user: {
        id: data.user.id,
        username: formatDisplayUsername(data.user),
        created_at: data.user.created_at,
        last_sign_in_at: data.user.last_sign_in_at ?? null,
        is_current: false,
      },
    },
    { status: 201 }
  );
}

export async function DELETE(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  let targetId = request.nextUrl.searchParams.get("id") || "";
  if (!targetId) {
    try {
      const body = await request.json();
      if (typeof body?.id === "string") {
        targetId = body.id;
      }
    } catch {
      // Ignorar si no hay body JSON
    }
  }

  if (!targetId) {
    return NextResponse.json(
      { error: "Falta indicar el usuario a eliminar." },
      { status: 400 }
    );
  }

  if (targetId === auth.currentUser.id) {
    return NextResponse.json(
      { error: "No podés eliminar tu propio usuario mientras estás conectado." },
      { status: 400 }
    );
  }

  const { error } = await auth.adminClient.auth.admin.deleteUser(targetId);
  if (error) {
    return NextResponse.json(
      { error: "No se pudo eliminar el usuario: " + error.message },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true });
}
