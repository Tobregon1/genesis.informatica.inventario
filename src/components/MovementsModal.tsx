"use client";

import { useEffect, useState } from "react";
import { X, History, ArrowDownCircle, ArrowUpCircle, Sliders, Loader2, AlertCircle } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import { StockMovement } from "@/types/inventory";
import { formatDateTime } from "@/utils/format";

interface MovementsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function MovementsModal({ isOpen, onClose }: MovementsModalProps) {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const load = async () => {
      setLoading(true);
      setError(null);
      const supabase = getSupabaseClient();
      const { data, error: fetchError } = await supabase
        .from("movimientos_stock")
        .select("*, productos(nombre, sku)")
        .order("created_at", { ascending: false })
        .limit(60);

      if (fetchError) {
        setError(
          fetchError.code === "42501"
            ? "Permiso denegado en Supabase (42501). Ejecutá los permisos GRANT de supabase/schema.sql en el SQL Editor."
            : `No se pudo cargar el historial: ${fetchError.message}`
        );
      } else {
        setMovements((data as StockMovement[]) || []);
      }
      setLoading(false);
    };
    load();
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-3xl max-h-[85vh] flex flex-col bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <History className="w-5 h-5 text-sky-400" />
            <h2 className="text-base font-semibold text-white">
              Historial de movimientos de stock
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-slate-400 gap-2">
              <Loader2 className="w-5 h-5 animate-spin" />
              Cargando historial...
            </div>
          ) : error ? (
            <div className="flex items-start gap-2.5 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-200 text-sm">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          ) : movements.length === 0 ? (
            <p className="text-center py-12 text-sm text-slate-400">
              Todavía no hay movimientos registrados.
            </p>
          ) : (
            <div className="space-y-2.5">
              {movements.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800"
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5">
                      {m.tipo === "entrada" ? (
                        <ArrowDownCircle className="w-4 h-4 text-emerald-400" />
                      ) : m.tipo === "salida" ? (
                        <ArrowUpCircle className="w-4 h-4 text-amber-400" />
                      ) : (
                        <Sliders className="w-4 h-4 text-sky-400" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">
                        {m.productos?.nombre || "Producto eliminado"}
                        {m.productos?.sku && (
                          <span className="ml-2 text-xs text-slate-500">
                            {m.productos.sku}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {m.motivo || "Sin motivo especificado"}
                        {m.usuario && (
                          <span className="ml-2 text-sky-400/90">
                            • Por: {m.usuario}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 text-xs pl-7 sm:pl-0">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 font-mono">
                      {m.stock_anterior} &rarr; <strong>{m.stock_nuevo}</strong>
                    </span>
                    <span className="text-slate-500 whitespace-nowrap">
                      {formatDateTime(m.created_at)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
