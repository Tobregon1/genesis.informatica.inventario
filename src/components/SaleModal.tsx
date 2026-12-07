"use client";

import { useEffect, useState } from "react";
import {
  X,
  ShoppingCart,
  Loader2,
  AlertCircle,
  CreditCard,
  User,
} from "lucide-react";
import {
  PAYMENT_METHODS,
  PaymentMethod,
  Product,
  SaleInput,
} from "@/types/inventory";
import { formatCurrency } from "@/utils/format";

interface SaleModalProps {
  product: Product | null;
  isAdmin: boolean;
  onClose: () => void;
  onConfirmSale: (input: SaleInput) => Promise<void>;
}

export default function SaleModal({
  product,
  isAdmin,
  onClose,
  onConfirmSale,
}: SaleModalProps) {
  const [cantidad, setCantidad] = useState(1);
  const [precioUnitario, setPrecioUnitario] = useState(0);
  const [medioPago, setMedioPago] = useState<PaymentMethod>("Efectivo");
  const [cliente, setCliente] = useState("");
  const [notas, setNotas] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!product) return;
    setCantidad(1);
    setPrecioUnitario(Number(product.precio_venta) || 0);
    setMedioPago("Efectivo");
    setCliente("");
    setNotas("");
    setError(null);
  }, [product]);

  if (!product) return null;

  const totalVenta = Math.max(0, cantidad) * Math.max(0, precioUnitario);
  const costoUnitario = Number(product.precio_costo) || 0;
  const gananciaNeta =
    (Math.max(0, precioUnitario) - costoUnitario) * Math.max(0, cantidad);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (product.stock <= 0) {
      setError("Este producto no tiene stock disponible.");
      return;
    }
    if (cantidad <= 0 || cantidad > product.stock) {
      setError(`La cantidad debe estar entre 1 y ${product.stock}.`);
      return;
    }
    if (precioUnitario < 0) {
      setError("El precio de venta no puede ser negativo.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onConfirmSale({
        product,
        cantidad,
        precio_venta_unitario: precioUnitario,
        medio_pago: medioPago,
        cliente: cliente.trim(),
        notas: notas.trim(),
      });
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "No se pudo registrar la venta."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <ShoppingCart className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-white">
                Registrar venta
              </h2>
              <p className="text-xs text-slate-400 truncate">
                {product.nombre} (Stock: {product.stock})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Cantidad *
              </label>
              <input
                type="number"
                min={1}
                max={Math.max(1, product.stock)}
                required
                value={cantidad}
                onChange={(e) =>
                  setCantidad(Math.max(1, Number(e.target.value)))
                }
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Precio unitario (ARS) *
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={precioUnitario}
                onChange={(e) => setPrecioUnitario(Number(e.target.value))}
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Medio de pago
            </label>
            <div className="relative">
              <CreditCard className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <select
                value={medioPago}
                onChange={(e) => setMedioPago(e.target.value as PaymentMethod)}
                className="w-full pl-10 pr-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Cliente (opcional)
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={cliente}
                onChange={(e) => setCliente(e.target.value)}
                placeholder="Ej: Lucas / Instagram / Mostrador"
                className="w-full pl-10 pr-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Notas (opcional)
            </label>
            <input
              type="text"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Ej: Descuento efectivo, envío, garantía..."
              className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Resumen */}
          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Total a cobrar</span>
              <strong className="text-base text-emerald-400 font-mono">
                {formatCurrency(totalVenta)}
              </strong>
            </div>
            {isAdmin && (
              <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                <span className="text-slate-500">Ganancia neta real</span>
                <strong
                  className={`font-mono ${
                    gananciaNeta >= 0 ? "text-sky-400" : "text-red-400"
                  }`}
                >
                  {formatCurrency(gananciaNeta)}
                </strong>
              </div>
            )}
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>Stock restante luego de la venta</span>
              <span className="font-mono text-slate-300">
                {Math.max(0, product.stock - cantidad)}
              </span>
            </div>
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
              disabled={saving || product.stock <= 0}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShoppingCart className="w-4 h-4" />
              )}
              Confirmar venta
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
