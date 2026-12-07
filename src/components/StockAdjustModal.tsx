"use client";

import { useState, useEffect } from "react";
import { X, ArrowDownCircle, ArrowUpCircle, Sliders, Loader2 } from "lucide-react";
import { Product, MovementType } from "@/types/inventory";

interface StockAdjustModalProps {
  product: Product | null;
  onClose: () => void;
  onConfirm: (
    product: Product,
    type: MovementType,
    quantity: number,
    reason: string
  ) => Promise<void>;
}

export default function StockAdjustModal({
  product,
  onClose,
  onConfirm,
}: StockAdjustModalProps) {
  const [type, setType] = useState<MovementType>("salida");
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setType("salida");
    setQuantity(1);
    setReason("");
    setError(null);
  }, [product]);

  if (!product) return null;

  const nextStock =
    type === "entrada"
      ? product.stock + quantity
      : type === "salida"
      ? product.stock - quantity
      : quantity;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nextStock < 0) {
      setError("El stock resultante no puede ser negativo.");
      return;
    }
    if (type !== "ajuste" && quantity <= 0) {
      setError("La cantidad debe ser mayor a 0.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await onConfirm(product, type, quantity, reason.trim());
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error al actualizar stock.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-white">
              Movimiento de stock
            </h2>
            <p className="text-xs text-slate-400 truncate max-w-[280px]">
              {product.nombre}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
              {error}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setType("salida")}
              className={`flex flex-col items-center gap-1 p-3 rounded-xl border text-xs font-medium transition-colors ${
                type === "salida"
                  ? "bg-amber-500/15 border-amber-500/50 text-amber-300"
                  : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700"
              }`}
            >
              <ArrowUpCircle className="w-4 h-4" />
              Salida / Venta
            </button>
            <button
              type="button"
              onClick={() => setType("entrada")}
              className={`flex flex-col items-center gap-1 p-3 rounded-xl border text-xs font-medium transition-colors ${
                type === "entrada"
                  ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-300"
                  : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700"
              }`}
            >
              <ArrowDownCircle className="w-4 h-4" />
              Entrada
            </button>
            <button
              type="button"
              onClick={() => {
                setType("ajuste");
                setQuantity(product.stock);
              }}
              className={`flex flex-col items-center gap-1 p-3 rounded-xl border text-xs font-medium transition-colors ${
                type === "ajuste"
                  ? "bg-sky-500/15 border-sky-500/50 text-sky-300"
                  : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700"
              }`}
            >
              <Sliders className="w-4 h-4" />
              Ajuste exacto
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {type === "ajuste" ? "Nuevo stock total" : "Cantidad"}
            </label>
            <input
              type="number"
              min={type === "ajuste" ? 0 : 1}
              required
              value={quantity}
              onChange={(e) => setQuantity(Math.max(0, Number(e.target.value)))}
              className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Motivo (opcional)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                type === "salida"
                  ? "Ej: Venta mostrador, Uso en reparación"
                  : type === "entrada"
                  ? "Ej: Compra a proveedor, Devolución"
                  : "Ej: Control físico de inventario"
              }
              className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-xs">
            <span className="text-slate-400">
              Stock actual: <strong className="text-white">{product.stock}</strong>
            </span>
            <span className="text-slate-500">&rarr;</span>
            <span className="text-slate-400">
              Nuevo stock:{" "}
              <strong
                className={
                  nextStock < 0
                    ? "text-red-400"
                    : nextStock <= product.stock_minimo
                    ? "text-amber-400"
                    : "text-emerald-400"
                }
              >
                {nextStock}
              </strong>
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || nextStock < 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Confirmar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
