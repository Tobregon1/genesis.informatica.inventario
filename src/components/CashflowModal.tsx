"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  X,
  Wallet,
  Plus,
  Trash2,
  Loader2,
  AlertCircle,
  Download,
  TrendingUp,
  TrendingDown,
  Wrench,
  DollarSign,
} from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import {
  EXPENSE_CATEGORIES,
  Expense,
  ExpenseCategory,
  PAYMENT_METHODS,
  PaymentMethod,
} from "@/types/inventory";
import { formatCurrency } from "@/utils/format";

interface CashflowModalProps {
  isOpen: boolean;
  userName: string;
  onClose: () => void;
}

type PeriodFilter = "today" | "7d" | "month" | "all";

interface SaleRow {
  total_venta: number;
  ganancia_neta: number;
  created_at: string;
}

interface RepairIncomeRow {
  mano_obra: number;
  total_repuestos: number;
  updated_at: string;
  created_at: string;
}

export default function CashflowModal({
  isOpen,
  userName,
  onClose,
}: CashflowModalProps) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [repairs, setRepairs] = useState<RepairIncomeRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<PeriodFilter>("month");

  const [concepto, setConcepto] = useState("");
  const [categoria, setCategoria] = useState<ExpenseCategory>("Operativo");
  const [monto, setMonto] = useState<number>(0);
  const [medioPago, setMedioPago] = useState<PaymentMethod>("Efectivo");
  const [fecha, setFecha] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [proveedor, setProveedor] = useState("");
  const [notas, setNotas] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const supabase = getSupabaseClient();

    const [expRes, salesRes, repRes] = await Promise.all([
      supabase
        .from("gastos")
        .select("*")
        .order("fecha", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(300),
      supabase
        .from("ventas")
        .select("total_venta, ganancia_neta, created_at")
        .limit(1000),
      supabase
        .from("ordenes_reparacion")
        .select("mano_obra, total_repuestos, updated_at, created_at")
        .eq("pagado", true)
        .limit(500),
    ]);

    if (expRes.error) {
      if (expRes.error.code === "42P01" || expRes.error.code === "PGRST205") {
        setError(
          "Todavía no se creó la tabla de gastos. Ejecutá supabase/migration_v3.sql en el SQL Editor de Supabase."
        );
      } else {
        setError(`Error al cargar gastos: ${expRes.error.message}`);
      }
    } else {
      setExpenses((expRes.data as Expense[]) || []);
    }

    if (!salesRes.error && salesRes.data) {
      setSales(salesRes.data as SaleRow[]);
    }
    if (!repRes.error && repRes.data) {
      setRepairs(repRes.data as RepairIncomeRow[]);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    loadData();
  }, [isOpen, loadData]);

  const inPeriod = useCallback(
    (dateStr: string): boolean => {
      if (period === "all") return true;
      const now = new Date();
      const startOfToday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate()
      );
      const startOf7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      // Si viene solo YYYY-MM-DD, interpretar en hora local
      const parsed =
        dateStr.length === 10
          ? new Date(`${dateStr}T12:00:00`)
          : new Date(dateStr);

      if (period === "today") return parsed >= startOfToday;
      if (period === "7d") return parsed >= startOf7Days;
      if (period === "month") return parsed >= startOfMonth;
      return true;
    },
    [period]
  );

  const filteredExpenses = useMemo(
    () => expenses.filter((e) => inPeriod(e.fecha || e.created_at)),
    [expenses, inPeriod]
  );

  const metrics = useMemo(() => {
    const filteredSales = sales.filter((s) => inPeriod(s.created_at));
    const filteredRepairs = repairs.filter((r) =>
      inPeriod(r.updated_at || r.created_at)
    );

    const revenue = filteredSales.reduce(
      (acc, s) => acc + Number(s.total_venta),
      0
    );
    const salesProfit = filteredSales.reduce(
      (acc, s) => acc + Number(s.ganancia_neta),
      0
    );
    const repairLabor = filteredRepairs.reduce(
      (acc, r) => acc + Number(r.mano_obra),
      0
    );
    const totalExpenses = filteredExpenses.reduce(
      (acc, e) => acc + Number(e.monto),
      0
    );
    const netResult = salesProfit + repairLabor - totalExpenses;

    const byCategory: Record<string, number> = {};
    for (const e of filteredExpenses) {
      byCategory[e.categoria] = (byCategory[e.categoria] || 0) + Number(e.monto);
    }

    return {
      revenue,
      salesProfit,
      repairLabor,
      totalExpenses,
      netResult,
      byCategory,
    };
  }, [sales, repairs, filteredExpenses, inPeriod]);

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!concepto.trim() || !monto || monto <= 0) {
      setError("Ingresá concepto y un monto mayor a 0.");
      return;
    }

    setSaving(true);
    setError(null);
    const supabase = getSupabaseClient();
    const { data, error: insErr } = await supabase
      .from("gastos")
      .insert({
        concepto: concepto.trim(),
        categoria,
        monto,
        medio_pago: medioPago,
        fecha,
        proveedor: proveedor.trim() || null,
        notas: notas.trim() || null,
        usuario: userName,
      })
      .select()
      .single();

    if (insErr) {
      setError(`No se pudo registrar el gasto: ${insErr.message}`);
    } else if (data) {
      setExpenses((prev) => [data as Expense, ...prev]);
      setConcepto("");
      setMonto(0);
      setProveedor("");
      setNotas("");
    }
    setSaving(false);
  };

  const handleDeleteExpense = async (exp: Expense) => {
    const confirmed = window.confirm(
      `¿Eliminar el gasto "${exp.concepto}" por ${formatCurrency(
        Number(exp.monto)
      )}?`
    );
    if (!confirmed) return;

    const supabase = getSupabaseClient();
    const { error: delErr } = await supabase
      .from("gastos")
      .delete()
      .eq("id", exp.id);

    if (delErr) {
      setError(`No se pudo eliminar: ${delErr.message}`);
    } else {
      setExpenses((prev) => prev.filter((e) => e.id !== exp.id));
    }
  };

  const handleExportCSV = () => {
    const headers = [
      "Fecha",
      "Concepto",
      "Categoría",
      "Monto",
      "Medio de Pago",
      "Proveedor",
      "Usuario",
      "Notas",
    ];
    const rows = filteredExpenses.map((e) => [
      e.fecha,
      e.concepto,
      e.categoria,
      e.monto,
      e.medio_pago,
      e.proveedor || "",
      e.usuario || "",
      e.notas || "",
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gastos-genesis-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Wallet className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">
              Caja, Gastos y Resultado Neto Real
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={filteredExpenses.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-medium text-emerald-300"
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
            <div className="flex items-start gap-2 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-200 text-xs">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Period */}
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
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border ${
                  period === opt.id
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* P&L Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                <span>Ganancia Ventas</span>
                <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
              </div>
              <p className="text-lg font-bold font-mono text-sky-400">
                {formatCurrency(metrics.salesProfit)}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">
                Facturado: {formatCurrency(metrics.revenue)}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                <span>Taller (Mano obra)</span>
                <Wrench className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <p className="text-lg font-bold font-mono text-amber-300">
                {formatCurrency(metrics.repairLabor)}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">
                Órdenes cobradas
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                <span>Gastos</span>
                <TrendingDown className="w-3.5 h-3.5 text-red-400" />
              </div>
              <p className="text-lg font-bold font-mono text-red-400">
                - {formatCurrency(metrics.totalExpenses)}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {filteredExpenses.length} registro(s)
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-emerald-500/30">
              <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1">
                <span>Resultado Neto Real</span>
                <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <p
                className={`text-lg font-bold font-mono ${
                  metrics.netResult >= 0 ? "text-emerald-400" : "text-red-400"
                }`}
              >
                {formatCurrency(metrics.netResult)}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">
                Ganancia + Taller − Gastos
              </p>
            </div>
          </div>

          {/* New expense form */}
          <form
            onSubmit={handleCreateExpense}
            className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3"
          >
            <p className="text-xs font-semibold text-white">
              Registrar nuevo gasto
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <input
                  type="text"
                  required
                  value={concepto}
                  onChange={(e) => setConcepto(e.target.value)}
                  placeholder="Concepto (ej: Envío moto, Alquiler, Bolsas, Luz...)"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <select
                  value={categoria}
                  onChange={(e) =>
                    setCategoria(e.target.value as ExpenseCategory)
                  }
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <input
                  type="number"
                  min={1}
                  step="100"
                  required
                  value={monto || ""}
                  onChange={(e) => setMonto(Number(e.target.value))}
                  placeholder="Monto ARS"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white font-mono placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <input
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white"
                />
              </div>
              <div>
                <select
                  value={medioPago}
                  onChange={(e) =>
                    setMedioPago(e.target.value as PaymentMethod)
                  }
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <input
                  type="text"
                  value={proveedor}
                  onChange={(e) => setProveedor(e.target.value)}
                  placeholder="Proveedor / Destinatario (opc.)"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                Guardar gasto
              </button>
            </div>
          </form>

          {/* Breakdown by category */}
          {Object.keys(metrics.byCategory).length > 0 && (
            <div className="flex flex-wrap gap-2">
              {Object.entries(metrics.byCategory).map(([cat, total]) => (
                <span
                  key={cat}
                  className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-300"
                >
                  {cat}:{" "}
                  <strong className="font-mono text-red-300">
                    {formatCurrency(total)}
                  </strong>
                </span>
              ))}
            </div>
          )}

          {/* Expense list */}
          {loading ? (
            <div className="flex items-center justify-center py-8 text-slate-400 gap-2 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" />
              Cargando caja...
            </div>
          ) : filteredExpenses.length === 0 ? (
            <p className="text-center py-8 text-xs text-slate-500">
              No hay gastos registrados en este período.
            </p>
          ) : (
            <div className="space-y-2">
              {filteredExpenses.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950/70 border border-slate-800"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-white">
                        {e.concepto}
                      </p>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300">
                        {e.categoria}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-400">
                        {e.medio_pago}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {e.fecha}
                      {e.proveedor ? ` · ${e.proveedor}` : ""}
                      {e.usuario ? ` · Por: ${e.usuario}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-mono font-semibold text-red-400">
                      - {formatCurrency(Number(e.monto))}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteExpense(e)}
                      title="Eliminar gasto"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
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
