"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  X,
  Receipt,
  Loader2,
  AlertCircle,
  Download,
  TrendingUp,
  DollarSign,
  ShoppingBag,
  Trash2,
  Search,
} from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import { PAYMENT_METHODS, PaymentMethod, Sale } from "@/types/inventory";
import { formatCurrency, formatDateTime } from "@/utils/format";

interface SalesModalProps {
  isOpen: boolean;
  isAdmin: boolean;
  userName: string;
  onClose: () => void;
  onStockChanged: () => void;
}

type PeriodFilter = "today" | "7d" | "month" | "all";

export default function SalesModal({
  isOpen,
  isAdmin,
  userName,
  onClose,
  onStockChanged,
}: SalesModalProps) {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<PeriodFilter>("month");
  const [paymentFilter, setPaymentFilter] = useState<"Todos" | PaymentMethod>(
    "Todos"
  );
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadSales = useCallback(async () => {
    setLoading(true);
    setError(null);
    const supabase = getSupabaseClient();
    const { data, error: fetchError } = await supabase
      .from("ventas")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);

    if (fetchError) {
      if (fetchError.code === "42P01" || fetchError.code === "PGRST205") {
        setError(
          "Todavía no se creó la tabla de ventas. Ejecutá supabase/migration_v2.sql en el SQL Editor de Supabase."
        );
      } else {
        setError(`No se pudieron cargar las ventas: ${fetchError.message}`);
      }
    } else {
      setSales((data as Sale[]) || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    loadSales();
  }, [isOpen, loadSales]);

  const filteredSales = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );
    const startOf7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const q = search.trim().toLowerCase();

    return sales.filter((s) => {
      const created = new Date(s.created_at);
      if (period === "today" && created < startOfToday) return false;
      if (period === "7d" && created < startOf7Days) return false;
      if (period === "month" && created < startOfMonth) return false;

      if (paymentFilter !== "Todos" && s.medio_pago !== paymentFilter) {
        return false;
      }

      if (q) {
        const match =
          s.producto_nombre.toLowerCase().includes(q) ||
          (s.producto_sku && s.producto_sku.toLowerCase().includes(q)) ||
          (s.cliente && s.cliente.toLowerCase().includes(q)) ||
          (s.usuario && s.usuario.toLowerCase().includes(q)) ||
          (s.notas && s.notas.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [sales, period, paymentFilter, search]);

  const summary = useMemo(() => {
    const count = filteredSales.length;
    const units = filteredSales.reduce((acc, s) => acc + Number(s.cantidad), 0);
    const revenue = filteredSales.reduce(
      (acc, s) => acc + Number(s.total_venta),
      0
    );
    const profit = filteredSales.reduce(
      (acc, s) => acc + Number(s.ganancia_neta),
      0
    );
    const byPayment: Record<string, number> = {};
    for (const s of filteredSales) {
      byPayment[s.medio_pago] =
        (byPayment[s.medio_pago] || 0) + Number(s.total_venta);
    }

    return { count, units, revenue, profit, byPayment };
  }, [filteredSales]);

  const handleExportSalesCSV = () => {
    const headers = isAdmin
      ? [
          "Fecha",
          "Producto",
          "SKU",
          "Cantidad",
          "Precio Unitario",
          "Total Venta",
          "Ganancia Neta",
          "Medio de Pago",
          "Cliente",
          "Usuario",
          "Notas",
        ]
      : [
          "Fecha",
          "Producto",
          "SKU",
          "Cantidad",
          "Precio Unitario",
          "Total Venta",
          "Medio de Pago",
          "Cliente",
          "Usuario",
          "Notas",
        ];

    const rows = filteredSales.map((s) =>
      isAdmin
        ? [
            formatDateTime(s.created_at),
            s.producto_nombre,
            s.producto_sku || "",
            s.cantidad,
            s.precio_venta_unitario,
            s.total_venta,
            s.ganancia_neta,
            s.medio_pago,
            s.cliente || "",
            s.usuario || "",
            s.notas || "",
          ]
        : [
            formatDateTime(s.created_at),
            s.producto_nombre,
            s.producto_sku || "",
            s.cantidad,
            s.precio_venta_unitario,
            s.total_venta,
            s.medio_pago,
            s.cliente || "",
            s.usuario || "",
            s.notas || "",
          ]
    );

    const csvContent = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ventas-genesis-informatica-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleVoidSale = async (sale: Sale) => {
    const confirmed = window.confirm(
      `¿Anular esta venta de "${sale.producto_nombre}" (x${sale.cantidad})? Se eliminará del reporte y se devolverán las unidades al stock si el producto aún existe.`
    );
    if (!confirmed) return;

    setDeletingId(sale.id);
    setError(null);
    const supabase = getSupabaseClient();

    try {
      const { error: delErr } = await supabase
        .from("ventas")
        .delete()
        .eq("id", sale.id);
      if (delErr) throw new Error(delErr.message);

      if (sale.producto_id) {
        const { data: prod } = await supabase
          .from("productos")
          .select("id, stock")
          .eq("id", sale.producto_id)
          .single();

        if (prod) {
          const restored = Number(prod.stock) + Number(sale.cantidad);
          await supabase
            .from("productos")
            .update({ stock: restored })
            .eq("id", prod.id);

          await supabase.from("movimientos_stock").insert({
            producto_id: prod.id,
            tipo: "entrada",
            cantidad: sale.cantidad,
            stock_anterior: prod.stock,
            stock_nuevo: restored,
            motivo: `Anulación de venta${
              sale.cliente ? ` (${sale.cliente})` : ""
            }`,
            usuario: userName,
          });
          onStockChanged();
        }
      }

      setSales((prev) => prev.filter((s) => s.id !== sale.id));
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "No se pudo anular la venta."
      );
    } finally {
      setDeletingId(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Receipt className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">
              Ventas y Reporte de Ganancias
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportSalesCSV}
              disabled={filteredSales.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-medium text-emerald-300 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar CSV
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="flex items-start gap-2.5 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-200 text-sm">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "today", label: "Hoy" },
                  { id: "7d", label: "7 días" },
                  { id: "month", label: "Este mes" },
                  { id: "all", label: "Todo" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriod(opt.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                    period === opt.id
                      ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                      : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar producto, cliente..."
                  className="w-full sm:w-48 pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <select
                value={paymentFilter}
                onChange={(e) =>
                  setPaymentFilter(e.target.value as "Todos" | PaymentMethod)
                }
                className="px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="Todos">Todos los medios</option>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* KPI Summary */}
          <div
            className={`grid grid-cols-1 gap-3 ${
              isAdmin ? "sm:grid-cols-3" : "sm:grid-cols-2"
            }`}
          >
            <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                <span>Operaciones</span>
                <ShoppingBag className="w-4 h-4 text-sky-400" />
              </div>
              <p className="text-xl font-bold text-white">{summary.count}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {summary.units} unidad(es) vendidas
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                <span>Facturación total</span>
                <DollarSign className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-xl font-bold text-emerald-400 font-mono">
                {formatCurrency(summary.revenue)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                En el período seleccionado
              </p>
            </div>

            {isAdmin && (
              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                  <span>Ganancia neta real</span>
                  <TrendingUp className="w-4 h-4 text-sky-400" />
                </div>
                <p
                  className={`text-xl font-bold font-mono ${
                    summary.profit >= 0 ? "text-sky-400" : "text-red-400"
                  }`}
                >
                  {formatCurrency(summary.profit)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Margen sobre venta:{" "}
                  {summary.revenue > 0
                    ? Math.round((summary.profit / summary.revenue) * 100)
                    : 0}
                  %
                </p>
              </div>
            )}
          </div>

          {/* Payment breakdown */}
          {Object.keys(summary.byPayment).length > 0 && (
            <div className="flex flex-wrap gap-2">
              {Object.entries(summary.byPayment).map(([method, total]) => (
                <div
                  key={method}
                  className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs flex items-center gap-2"
                >
                  <span className="text-slate-400">{method}:</span>
                  <strong className="text-white font-mono">
                    {formatCurrency(total)}
                  </strong>
                </div>
              ))}
            </div>
          )}

          {/* Sales List */}
          {loading ? (
            <div className="flex items-center justify-center py-12 text-slate-400 gap-2 text-sm">
              <Loader2 className="w-5 h-5 animate-spin" />
              Cargando ventas...
            </div>
          ) : filteredSales.length === 0 ? (
            <p className="text-center py-10 text-sm text-slate-400">
              No hay ventas registradas en este período. Usá el botón verde de
              carrito en cualquier producto para registrar una venta.
            </p>
          ) : (
            <div className="space-y-2.5">
              {filteredSales.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-white">
                        {s.producto_nombre}
                      </p>
                      <span className="px-2 py-0.5 rounded-md bg-slate-800 text-[11px] font-mono text-slate-300">
                        x{s.cantidad}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-[10px] font-medium text-emerald-300">
                        {s.medio_pago}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-400 mt-1">
                      <span>{formatDateTime(s.created_at)}</span>
                      {s.cliente && <span>• Cliente: {s.cliente}</span>}
                      {s.usuario && (
                        <span className="text-sky-400/90">
                          • Por: {s.usuario}
                        </span>
                      )}
                      {s.notas && (
                        <span className="text-slate-500">• {s.notas}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="text-right font-mono">
                      <div className="text-sm font-semibold text-white">
                        {formatCurrency(Number(s.total_venta))}
                      </div>
                      {isAdmin && (
                        <div
                          className={`text-[11px] ${
                            Number(s.ganancia_neta) >= 0
                              ? "text-sky-400"
                              : "text-red-400"
                          }`}
                        >
                          Gan: {formatCurrency(Number(s.ganancia_neta))}
                        </div>
                      )}
                    </div>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleVoidSale(s)}
                        disabled={deletingId === s.id}
                        title="Anular venta y devolver stock"
                        className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 disabled:opacity-50 transition-colors"
                      >
                        {deletingId === s.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    )}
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
