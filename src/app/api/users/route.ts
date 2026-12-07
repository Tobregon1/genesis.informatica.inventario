import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabaseAdmin";
import {
  formatDisplayUsername,
  getUserRole,
  normalizeUsername,
  usernameToInternalEmail,
  validatePassword,
  validateUsername,
} from "@/lib/auth";
import { UserRole } from "@/types/inventory";

export const dynamic = "force-dynamic";

async function authenticateAdmin(request: NextRequest) {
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

  if (getUserRole(data.user) !== "admin") {
    return {
      errorResponse: NextResponse.json(
        { error: "Solo los administradores pueden gestionar usuarios." },
        { status: 403 }
      ),
    };
  }

  return { adminClient, currentUser: data.user };
}

export async function GET(request: NextRequest) {
  const auth = await authenticateAdmin(request);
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
      role: getUserRole(u),
      created_at: u.created_at,
      last_sign_in_at: u.last_sign_in_at ?? null,
      is_current: u.id === currentUser.id,
    }));

  return NextResponse.json({ users });
}

export async function POST(request: NextRequest) {
  const auth = await authenticateAdmin(request);
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  let body: { username?: unknown; password?: unknown; role?: unknown };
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
  const role: UserRole = body.role === "vendedor" ? "vendedor" : "admin";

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
    app_metadata: {
      role,
    },
    user_metadata: {
      username,
      role,
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (
      msg.includes("already") ||
      msg.includes("registered") ||
      msg.includes("exists")
    ) {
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
        role: getUserRole(data.user),
        created_at: data.user.created_at,
        last_sign_in_at: data.user.last_sign_in_at ?? null,
        is_current: false,
      },
    },
    { status: 201 }
  );
}

export async function PATCH(request: NextRequest) {
  const auth = await authenticateAdmin(request);
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  let body: { id?: unknown; role?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Solicitud inválida." },
      { status: 400 }
    );
  }

  const targetId = typeof body.id === "string" ? body.id : "";
  const nextRole: UserRole = body.role === "vendedor" ? "vendedor" : "admin";

  if (!targetId) {
    return NextResponse.json(
      { error: "Falta indicar el usuario a actualizar." },
      { status: 400 }
    );
  }

  if (targetId === auth.currentUser.id) {
    return NextResponse.json(
      { error: "No podés cambiar tu propio rol mientras estás conectado." },
      { status: 400 }
    );
  }

  const { data: existingData, error: getErr } =
    await auth.adminClient.auth.admin.getUserById(targetId);
  if (getErr || !existingData.user) {
    return NextResponse.json(
      { error: "Usuario no encontrado." },
      { status: 404 }
    );
  }

  const { data, error } = await auth.adminClient.auth.admin.updateUserById(
    targetId,
    {
      app_metadata: {
        ...(existingData.user.app_metadata || {}),
        role: nextRole,
      },
      user_metadata: {
        ...(existingData.user.user_metadata || {}),
        role: nextRole,
      },
    }
  );

  if (error) {
    return NextResponse.json(
      { error: "No se pudo actualizar el rol: " + error.message },
      { status: 400 }
    );
  }

  return NextResponse.json({
    user: {
      id: data.user.id,
      username: formatDisplayUsername(data.user),
      role: getUserRole(data.user),
      created_at: data.user.created_at,
      last_sign_in_at: data.user.last_sign_in_at ?? null,
      is_current: false,
    },
  });
}

export async function DELETE(request: NextRequest) {
  const auth = await authenticateAdmin(request);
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
      {
        error: "No podés eliminar tu propio usuario mientras estás conectado.",
      },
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
