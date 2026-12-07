"use client";

import { useEffect, useState } from "react";
import { Session } from "@supabase/supabase-js";
import { Wrench, Loader2 } from "lucide-react";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { formatDisplayUsername, getUserRole } from "@/lib/auth";
import LoginForm from "@/components/LoginForm";
import InventoryApp from "@/components/InventoryApp";

export default function HomePage() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    const supabase = getSupabaseClient();

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-950 text-slate-100">
        <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
              <Wrench className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">
                Falta configurar Supabase
              </h1>
              <p className="text-xs text-slate-400">
                Génesis Informática (@_genesis.informatica)
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            Para conectar el sistema con tu base de datos, creá un archivo{" "}
            <code className="px-1.5 py-0.5 rounded bg-slate-800 text-sky-400">
              .env.local
            </code>{" "}
            en la raíz del proyecto (podés copiar{" "}
            <code className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">
              .env.example
            </code>
            ) y pegá tus claves de Supabase:
          </p>

          <pre className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-sky-300 overflow-x-auto">
{`NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key`}
          </pre>

          <p className="text-xs text-slate-400">
            Después ejecutá el archivo{" "}
            <code className="text-slate-200">supabase/schema.sql</code> en el
            SQL Editor de Supabase y reiniciá{" "}
            <code className="text-slate-200">npm run dev</code>.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-slate-400 gap-4">
        <div className="w-20 h-20 rounded-2xl overflow-hidden border border-sky-500/30 bg-black shadow-xl shadow-sky-500/15">
          <img
            src="/logo-icon.jpg"
            alt="Génesis Informática"
            className="w-full h-full object-cover select-none"
          />
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
          Iniciando Génesis Informática...
        </div>
      </div>
    );
  }

  if (!session) {
    return <LoginForm />;
  }

  return (
    <InventoryApp
      userName={formatDisplayUsername(session.user)}
      userRole={getUserRole(session.user)}
    />
  );
}
