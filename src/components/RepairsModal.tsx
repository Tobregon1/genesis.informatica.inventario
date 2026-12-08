"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  X,
  Wrench,
  Plus,
  Loader2,
  AlertCircle,
  MessageCircle,
  Printer,
  Edit3,
  Trash2,
  Search,
  CheckCircle2,
  Package,
} from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import {
  PAYMENT_METHODS,
  PaymentMethod,
  Product,
  REPAIR_STATUSES,
  RepairOrder,
  RepairPart,
  RepairStatus,
} from "@/types/inventory";
import { formatCurrency, formatDateTime } from "@/utils/format";
import {
  buildRepairWhatsAppText,
  buildWhatsAppUrl,
  printRepairOrder,
} from "@/utils/receipt";

interface RepairsModalProps {
  isOpen: boolean;
  isAdmin: boolean;
  userName: string;
  products: Product[];
  onClose: () => void;
  onStockChanged: () => void;
}

interface OrderFormState {
  cliente: string;
  telefono: string;
  equipo: string;
  falla: string;
  diagnostico: string;
  estado: RepairStatus;
  mano_obra: number;
  senia: number;
  medio_pago: PaymentMethod;
  pagado: boolean;
}

const EMPTY_ORDER: OrderFormState = {
  cliente: "",
  telefono: "",
  equipo: "",
  falla: "",
  diagnostico: "",
  estado: "Ingresado",
  mano_obra: 0,
  senia: 0,
  medio_pago: "Efectivo",
  pagado: false,
};

function statusBadgeClass(status: RepairStatus): string {
  switch (status) {
    case "Ingresado":
      return "bg-slate-800 border-slate-700 text-slate-200";
    case "En revisión":
      return "bg-sky-500/15 border-sky-500/40 text-sky-300";
    case "Esperando repuesto":
      return "bg-amber-500/15 border-amber-500/40 text-amber-300";
    case "Listo":
      return "bg-emerald-500/15 border-emerald-500/40 text-emerald-300";
    case "Entregado":
      return "bg-violet-500/15 border-violet-500/40 text-violet-300";
    case "Cancelado":
      return "bg-red-500/15 border-red-500/40 text-red-300";
  }
}

export default function RepairsModal({
  isOpen,
  isAdmin,
  userName,
  products,
  onClose,
  onStockChanged,
}: RepairsModalProps) {
  const [orders, setOrders] = useState<RepairOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"Todos" | RepairStatus>(
    "Todos"
  );
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingOrder, setEditingOrder] = useState<RepairOrder | null>(null);
  const [form, setForm] = useState<OrderFormState>(EMPTY_ORDER);
  const [savedParts, setSavedParts] = useState<RepairPart[]>([]);
  const [newParts, setNewParts] = useState<RepairPart[]>([]);
  const [selectedPartId, setSelectedPartId] = useState("");
  const [selectedPartQty, setSelectedPartQty] = useState(1);
  const [saving, setSaving] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    const supabase = getSupabaseClient();
    const { data, error: fetchError } = await supabase
      .from("ordenes_reparacion")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);

    if (fetchError) {
      if (fetchError.code === "42P01" || fetchError.code === "PGRST205") {
        setError(
          "Todavía no se creó la tabla de taller. Ejecutá supabase/migration_v3.sql en el SQL Editor de Supabase."
        );
      } else {
        setError(`Error al cargar reparaciones: ${fetchError.message}`);
      }
    } else {
      setOrders((data as RepairOrder[]) || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setShowForm(false);
    setEditingOrder(null);
    loadOrders();
  }, [isOpen, loadOrders]);

  const inStockProducts = useMemo(
    () => products.filter((p) => p.stock > 0),
    [products]
  );

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "Todos" && o.estado !== statusFilter) return false;
      if (q) {
        const match =
          o.cliente.toLowerCase().includes(q) ||
          o.equipo.toLowerCase().includes(q) ||
          o.falla.toLowerCase().includes(q) ||
          String(o.numero).includes(q) ||
          (o.telefono && o.telefono.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [orders, statusFilter, search]);

  const openNewForm = () => {
    setEditingOrder(null);
    setForm(EMPTY_ORDER);
    setSavedParts([]);
    setNewParts([]);
    setSelectedPartId("");
    setSelectedPartQty(1);
    setError(null);
    setShowForm(true);
  };

  const openEditForm = (order: RepairOrder) => {
    setEditingOrder(order);
    setForm({
      cliente: order.cliente,
      telefono: order.telefono || "",
      equipo: order.equipo,
      falla: order.falla,
      diagnostico: order.diagnostico || "",
      estado: order.estado,
      mano_obra: Number(order.mano_obra) || 0,
      senia: Number(order.senia) || 0,
      medio_pago: order.medio_pago || "Efectivo",
      pagado: Boolean(order.pagado),
    });
    setSavedParts(
      Array.isArray(order.repuestos_json) ? order.repuestos_json : []
    );
    setNewParts([]);
    setSelectedPartId("");
    setSelectedPartQty(1);
    setError(null);
    setShowForm(true);
  };

  const handleAddPart = () => {
    const prod = inStockProducts.find((p) => p.id === selectedPartId);
    if (!prod) return;
    const qty = Math.max(1, Math.min(prod.stock, selectedPartQty));

    setNewParts((prev) => {
      const idx = prev.findIndex((x) => x.producto_id === prod.id);
      if (idx >= 0) {
        const updated = [...prev];
        const nextQty = Math.min(prod.stock, updated[idx].cantidad + qty);
        updated[idx] = { ...updated[idx], cantidad: nextQty };
        return updated;
      }
      return [
        ...prev,
        {
          producto_id: prod.id,
          nombre: prod.nombre,
          sku: prod.sku,
          cantidad: qty,
          precio_costo: Number(prod.precio_costo) || 0,
          precio_venta: Number(prod.precio_venta) || 0,
        },
      ];
    });
    setSelectedPartId("");
    setSelectedPartQty(1);
  };

  const allParts = [...savedParts, ...newParts];
  const totalRepuestos = allParts.reduce(
    (acc, p) => acc + p.cantidad * p.precio_venta,
    0
  );
  const totalGeneral = (Number(form.mano_obra) || 0) + totalRepuestos;
  const saldoRestante = Math.max(0, totalGeneral - (Number(form.senia) || 0));

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.cliente.trim() || !form.equipo.trim() || !form.falla.trim()) {
      setError("Completá cliente, equipo y falla o trabajo solicitado.");
      return;
    }

    setSaving(true);
    setError(null);
    const supabase = getSupabaseClient();

    try {
      const payload = {
        cliente: form.cliente.trim(),
        telefono: form.telefono.trim() || null,
        equipo: form.equipo.trim(),
        falla: form.falla.trim(),
        diagnostico: form.diagnostico.trim() || null,
        estado: form.estado,
        mano_obra: Math.max(0, Number(form.mano_obra) || 0),
        repuestos_json: allParts,
        total_repuestos: totalRepuestos,
        total: totalGeneral,
        senia: Math.max(0, Number(form.senia) || 0),
        medio_pago: form.medio_pago,
        pagado: form.pagado,
        usuario: userName,
      };

      let savedOrderNumber = editingOrder?.numero || 0;

      if (editingOrder) {
        const { error: updErr } = await supabase
          .from("ordenes_reparacion")
          .update(payload)
          .eq("id", editingOrder.id);
        if (updErr) throw new Error(updErr.message);
      } else {
        const { data: created, error: insErr } = await supabase
          .from("ordenes_reparacion")
          .insert(payload)
          .select()
          .single();
        if (insErr) throw new Error(insErr.message);
        savedOrderNumber = created?.numero || 0;
      }

      // Descontar del inventario los repuestos nuevos agregados en esta edición/alta
      if (newParts.length > 0) {
        for (const part of newParts) {
          if (!part.producto_id) continue;
          const { data: prod } = await supabase
            .from("productos")
            .select("id, stock")
            .eq("id", part.producto_id)
            .single();

          if (prod) {
            const nextStock = Math.max(0, Number(prod.stock) - part.cantidad);
            await supabase
              .from("productos")
              .update({ stock: nextStock })
              .eq("id", prod.id);

            await supabase.from("movimientos_stock").insert({
              producto_id: prod.id,
              tipo: "salida",
              cantidad: part.cantidad,
              stock_anterior: prod.stock,
              stock_nuevo: nextStock,
              motivo: `Repuesto Taller Orden #${savedOrderNumber} (${form.cliente.trim()})`,
              usuario: userName,
            });
          }
        }
        onStockChanged();
      }

      setShowForm(false);
      setEditingOrder(null);
      await loadOrders();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar la orden."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatusChange = async (
    order: RepairOrder,
    nextStatus: RepairStatus
  ) => {
    const supabase = getSupabaseClient();
    const { error: updErr } = await supabase
      .from("ordenes_reparacion")
      .update({
        estado: nextStatus,
        ...(nextStatus === "Entregado" ? { pagado: true } : {}),
      })
      .eq("id", order.id);

    if (updErr) {
      setError(`No se pudo cambiar el estado: ${updErr.message}`);
      return;
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id
          ? {
              ...o,
              estado: nextStatus,
              pagado: nextStatus === "Entregado" ? true : o.pagado,
            }
          : o
      )
    );
  };

  const handleDeleteOrder = async (order: RepairOrder) => {
    const confirmed = window.confirm(
      `¿Eliminar la Orden #${order.numero} de ${order.cliente} (${order.equipo})?`
    );
    if (!confirmed) return;

    const supabase = getSupabaseClient();
    const { error: delErr } = await supabase
      .from("ordenes_reparacion")
      .delete()
      .eq("id", order.id);

    if (delErr) {
      setError(`No se pudo eliminar: ${delErr.message}`);
    } else {
      setOrders((prev) => prev.filter((o) => o.id !== order.id));
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Wrench className="w-5 h-5 text-amber-400" />
            <h2 className="text-base font-semibold text-white">
              Servicio Técnico y Reparaciones
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {!showForm && (
              <button
                type="button"
                onClick={openNewForm}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors"
              >
                <Plus className="w-4 h-4" />
                Nueva orden
              </button>
            )}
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
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-200 text-xs">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {showForm ? (
            <form onSubmit={handleSaveOrder} className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">
                  {editingOrder
                    ? `Editar Orden #${editingOrder.numero}`
                    : "Nueva Orden de Reparación"}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  &larr; Volver al listado
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Cliente *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.cliente}
                    onChange={(e) =>
                      setForm({ ...form, cliente: e.target.value })
                    }
                    placeholder="Ej: Martín Pérez"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={form.telefono}
                    onChange={(e) =>
                      setForm({ ...form, telefono: e.target.value })
                    }
                    placeholder="Ej: 5491122334455"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Estado
                  </label>
                  <select
                    value={form.estado}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        estado: e.target.value as RepairStatus,
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                  >
                    {REPAIR_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Equipo *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.equipo}
                    onChange={(e) =>
                      setForm({ ...form, equipo: e.target.value })
                    }
                    placeholder="Ej: Notebook HP 15 / PC Gamer Ryzen 5"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Falla / Trabajo solicitado *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.falla}
                    onChange={(e) =>
                      setForm({ ...form, falla: e.target.value })
                    }
                    placeholder="Ej: Calienta mucho, cambiar pasta y poner SSD"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Diagnóstico / Trabajo realizado
                </label>
                <textarea
                  rows={2}
                  value={form.diagnostico}
                  onChange={(e) =>
                    setForm({ ...form, diagnostico: e.target.value })
                  }
                  placeholder="Detalle técnico, pruebas realizadas, garantía..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              {/* Repuestos desde el inventario */}
              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                  <Package className="w-4 h-4 text-sky-400" />
                  Repuestos del inventario (descuenta stock al guardar)
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={selectedPartId}
                    onChange={(e) => setSelectedPartId(e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-sky-500"
                  >
                    <option value="">Seleccionar producto en stock...</option>
                    {inStockProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} (Stock: {p.stock}) —{" "}
                        {formatCurrency(Number(p.precio_venta))}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={selectedPartQty}
                    onChange={(e) =>
                      setSelectedPartQty(Math.max(1, Number(e.target.value)))
                    }
                    className="w-20 px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white font-mono text-center"
                  />
                  <button
                    type="button"
                    onClick={handleAddPart}
                    disabled={!selectedPartId}
                    className="px-3.5 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 disabled:opacity-40 border border-sky-500/40 text-xs font-medium text-sky-300"
                  >
                    + Agregar
                  </button>
                </div>

                {allParts.length > 0 && (
                  <div className="space-y-1.5 text-xs">
                    {savedParts.map((part, idx) => (
                      <div
                        key={`saved-${idx}`}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-900/90 border border-slate-800"
                      >
                        <span className="text-slate-200">
                          {part.cantidad}x {part.nombre}{" "}
                          <span className="text-[10px] text-slate-500">
                            (ya descontado)
                          </span>
                        </span>
                        <span className="font-mono text-emerald-300">
                          {formatCurrency(part.cantidad * part.precio_venta)}
                        </span>
                      </div>
                    ))}
                    {newParts.map((part, idx) => (
                      <div
                        key={`new-${idx}`}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-sky-500/10 border border-sky-500/30"
                      >
                        <span className="text-sky-100">
                          {part.cantidad}x {part.nombre}{" "}
                          <span className="text-[10px] text-sky-300">
                            (nuevo)
                          </span>
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-emerald-300">
                            {formatCurrency(part.cantidad * part.precio_venta)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setNewParts((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-red-400 hover:text-red-300"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Mano de obra (ARS)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="500"
                    value={form.mano_obra}
                    onChange={(e) =>
                      setForm({ ...form, mano_obra: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Seña / Adelanto
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="500"
                    value={form.senia}
                    onChange={(e) =>
                      setForm({ ...form, senia: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Medio de pago
                  </label>
                  <select
                    value={form.medio_pago}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        medio_pago: e.target.value as PaymentMethod,
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.pagado}
                      onChange={(e) =>
                        setForm({ ...form, pagado: e.target.checked })
                      }
                      className="rounded border-slate-700 bg-slate-900"
                    />
                    Trabajo pagado
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                <span className="text-slate-400">
                  Total:{" "}
                  <strong className="text-white font-mono text-sm">
                    {formatCurrency(totalGeneral)}
                  </strong>{" "}
                  (Mano obra {formatCurrency(form.mano_obra)} + Repuestos{" "}
                  {formatCurrency(totalRepuestos)})
                </span>
                <span className="text-slate-400">
                  Saldo restante:{" "}
                  <strong className="text-emerald-400 font-mono text-sm">
                    {formatCurrency(saldoRestante)}
                  </strong>
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-xl text-sm text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-sm"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingOrder ? "Guardar cambios" : "Crear orden"}
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* Filters */}
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar por #orden, cliente, equipo, teléfono o falla..."
                    className="w-full pl-10 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStatusFilter("Todos")}
                    className={`px-3 py-1 rounded-lg text-xs font-medium border ${
                      statusFilter === "Todos"
                        ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                        : "bg-slate-950 border-slate-800 text-slate-400"
                    }`}
                  >
                    Todos ({orders.length})
                  </button>
                  {REPAIR_STATUSES.map((st) => {
                    const count = orders.filter((o) => o.estado === st).length;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-3 py-1 rounded-lg text-xs font-medium border ${
                          statusFilter === st
                            ? statusBadgeClass(st)
                            : "bg-slate-950 border-slate-800 text-slate-400"
                        }`}
                      >
                        {st} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Orders list */}
              {loading ? (
                <div className="flex items-center justify-center py-12 text-slate-400 gap-2 text-sm">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Cargando órdenes de taller...
                </div>
              ) : filteredOrders.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  No hay órdenes de reparación con esos filtros. Tocá{" "}
                  <strong>Nueva orden</strong> para ingresar un equipo.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((order) => {
                    const saldo = Math.max(
                      0,
                      Number(order.total) - Number(order.senia)
                    );
                    const parts = Array.isArray(order.repuestos_json)
                      ? order.repuestos_json
                      : [];
                    return (
                      <div
                        key={order.id}
                        className="p-4 rounded-xl bg-slate-950/75 border border-slate-800 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-slate-800 font-mono text-xs font-bold text-amber-300">
                                #{order.numero}
                              </span>
                              <h4 className="text-sm font-semibold text-white">
                                {order.equipo}
                              </h4>
                              {order.pagado && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-[10px] font-medium text-emerald-300">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Pagado
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-300 mt-1">
                              <strong>{order.cliente}</strong>
                              {order.telefono ? ` · ${order.telefono}` : ""} ·{" "}
                              <span className="text-slate-500">
                                {formatDateTime(order.created_at)}
                              </span>
                            </p>
                          </div>

                          <select
                            value={order.estado}
                            onChange={(e) =>
                              handleQuickStatusChange(
                                order,
                                e.target.value as RepairStatus
                              )
                            }
                            aria-label="Estado de la orden"
                            className={`px-2.5 py-1 rounded-lg border text-xs font-semibold focus:outline-none ${statusBadgeClass(
                              order.estado
                            )}`}
                          >
                            {REPAIR_STATUSES.map((st) => (
                              <option
                                key={st}
                                value={st}
                                className="bg-slate-900 text-white"
                              >
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="text-xs text-slate-400 space-y-1">
                          <p>
                            <span className="text-slate-500">Falla:</span>{" "}
                            {order.falla}
                          </p>
                          {order.diagnostico && (
                            <p>
                              <span className="text-slate-500">Trabajo:</span>{" "}
                              {order.diagnostico}
                            </p>
                          )}
                          {parts.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {parts.map((p, idx) => (
                                <span
                                  key={idx}
                                  className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[11px] text-sky-300"
                                >
                                  {p.cantidad}x {p.nombre}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                            <span className="text-white font-semibold">
                              Total: {formatCurrency(Number(order.total))}
                            </span>
                            {Number(order.senia) > 0 && (
                              <span className="text-slate-400">
                                Seña: {formatCurrency(Number(order.senia))} ·
                                Saldo:{" "}
                                <strong className="text-emerald-400">
                                  {formatCurrency(saldo)}
                                </strong>
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <a
                              href={buildWhatsAppUrl(
                                buildRepairWhatsAppText(order),
                                order.telefono
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Avisar estado por WhatsApp"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[11px] font-medium text-emerald-300"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              WhatsApp
                            </a>
                            <button
                              type="button"
                              onClick={() => printRepairOrder(order)}
                              title="Imprimir orden / recibo"
                              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-sky-400"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditForm(order)}
                              title="Editar orden"
                              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => handleDeleteOrder(order)}
                                title="Eliminar orden"
                                className="p-1.5 rounded-lg bg-slate-900 hover:bg-red-500/15 border border-slate-800 text-slate-400 hover:text-red-400"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
