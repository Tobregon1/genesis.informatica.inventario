"use client";

import { useMemo, useState } from "react";
import {
  X,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Printer,
  MessageCircle,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Search,
  CreditCard,
  User,
} from "lucide-react";
import {
  CartItem,
  PAYMENT_METHODS,
  PaymentMethod,
  Product,
} from "@/types/inventory";
import { formatCurrency } from "@/utils/format";
import {
  buildCartWhatsAppText,
  buildWhatsAppUrl,
  computeCartTotals,
  PrintableReceiptData,
  printCartReceipt,
} from "@/utils/receipt";

export interface CartCheckoutPayload {
  items: CartItem[];
  adjustmentPercent: number;
  medioPago: PaymentMethod;
  cliente: string;
  notas: string;
}

interface CartModalProps {
  isOpen: boolean;
  isAdmin: boolean;
  userName: string;
  products: Product[];
  items: CartItem[];
  onClose: () => void;
  onAddItem: (product: Product) => void;
  onUpdateItem: (
    productId: string,
    patch: { cantidad?: number; precio_unitario?: number }
  ) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onConfirmCheckout: (payload: CartCheckoutPayload) => Promise<void>;
}

export default function CartModal({
  isOpen,
  isAdmin,
  userName,
  products,
  items,
  onClose,
  onAddItem,
  onUpdateItem,
  onRemoveItem,
  onClearCart,
  onConfirmCheckout,
}: CartModalProps) {
  const [quickSearch, setQuickSearch] = useState("");
  const [adjustmentPercent, setAdjustmentPercent] = useState(0);
  const [medioPago, setMedioPago] = useState<PaymentMethod>("Efectivo");
  const [cliente, setCliente] = useState("");
  const [notas, setNotas] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedReceipt, setCompletedReceipt] =
    useState<PrintableReceiptData | null>(null);

  const searchResults = useMemo(() => {
    const q = quickSearch.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.stock > 0 &&
          (p.nombre.toLowerCase().includes(q) ||
            (p.sku && p.sku.toLowerCase().includes(q)) ||
            (p.marca && p.marca.toLowerCase().includes(q)))
      )
      .slice(0, 6);
  }, [products, quickSearch]);

  const totals = useMemo(
    () => computeCartTotals(items, adjustmentPercent),
    [items, adjustmentPercent]
  );

  if (!isOpen) return null;

  const buildReceiptData = (
    type: "PRESUPUESTO" | "COMPROBANTE DE VENTA"
  ): PrintableReceiptData => ({
    type,
    items: items.map((i) => ({
      nombre: i.product.nombre,
      sku: i.product.sku,
      cantidad: i.cantidad,
      precio_unitario: i.precio_unitario,
    })),
    subtotal: totals.subtotal,
    adjustmentPercent,
    adjustmentAmount: totals.adjustmentAmount,
    total: totals.total,
    medioPago,
    cliente: cliente.trim(),
    notas: notas.trim(),
    vendedor: userName,
    dateIso: new Date().toISOString(),
  });

  const handleConfirmSale = async () => {
    if (items.length === 0) {
      setError("Agregá al menos un producto al carrito.");
      return;
    }

    for (const item of items) {
      if (item.cantidad <= 0 || item.cantidad > item.product.stock) {
        setError(
          `Stock insuficiente para "${item.product.nombre}" (disponible: ${item.product.stock}).`
        );
        return;
      }
    }

    setSaving(true);
    setError(null);
    const snapshot = buildReceiptData("COMPROBANTE DE VENTA");
    try {
      await onConfirmCheckout({
        items,
        adjustmentPercent,
        medioPago,
        cliente: cliente.trim(),
        notas: notas.trim(),
      });
      setCompletedReceipt(snapshot);
      onClearCart();
      setAdjustmentPercent(0);
      setCliente("");
      setNotas("");
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "No se pudo registrar la venta."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    setCompletedReceipt(null);
    setError(null);
    setQuickSearch("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <ShoppingCart className="w-5 h-5 text-sky-400" />
            <h2 className="text-base font-semibold text-white">
              Carrito Multi-Producto y Presupuestos
            </h2>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {completedReceipt ? (
            <div className="py-6 text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7 text-emerald-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">
                  ¡Venta registrada correctamente!
                </h3>
                <p className="text-sm text-slate-400 mt-1">
                  Se descontó el stock de {completedReceipt.items.length}{" "}
                  producto(s) por un total de{" "}
                  <strong className="text-emerald-400 font-mono">
                    {formatCurrency(completedReceipt.total)}
                  </strong>
                  .
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => printCartReceipt(completedReceipt)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs transition-colors"
                >
                  <Printer className="w-4 h-4" />
                  Imprimir / Guardar PDF
                </button>
                <a
                  href={buildWhatsAppUrl(
                    buildCartWhatsAppText(completedReceipt)
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Enviar comprobante por WhatsApp
                </a>
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors"
                >
                  Cerrar
                </button>
              </div>
            </div>
          ) : (
            <>
              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Quick product adder */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={quickSearch}
                  onChange={(e) => setQuickSearch(e.target.value)}
                  placeholder="Agregar producto al carrito (buscá por nombre, SKU o marca)..."
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
                {searchResults.length > 0 && (
                  <div className="absolute left-0 right-0 mt-1.5 z-20 rounded-xl bg-slate-950 border border-slate-800 shadow-2xl divide-y divide-slate-800/80 overflow-hidden">
                    {searchResults.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onAddItem(p);
                          setQuickSearch("");
                        }}
                        className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-slate-800/70 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-white truncate">
                            {p.nombre}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Stock: {p.stock}
                            {p.sku ? ` · ${p.sku}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-mono text-emerald-400">
                            {formatCurrency(Number(p.precio_venta))}
                          </span>
                          <Plus className="w-4 h-4 text-sky-400" />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Cart Items */}
              {items.length === 0 ? (
                <div className="py-10 text-center rounded-xl border border-dashed border-slate-800 bg-slate-950/40">
                  <ShoppingCart className="w-9 h-9 text-slate-600 mx-auto mb-2" />
                  <p className="text-sm text-slate-300 font-medium">
                    El carrito está vacío
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Buscá productos arriba o tocá el botón <strong>+</strong> en
                    la lista de inventario para armar un combo o presupuesto.
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-2.5">
                    {items.map((item) => (
                      <div
                        key={item.product.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-white">
                            {item.product.nombre}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Stock disponible: {item.product.stock}
                            {item.product.sku ? ` · ${item.product.sku}` : ""}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          {/* Quantity stepper */}
                          <div className="inline-flex items-center rounded-lg bg-slate-900 border border-slate-800">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateItem(item.product.id, {
                                  cantidad: Math.max(1, item.cantidad - 1),
                                })
                              }
                              className="p-1.5 text-slate-400 hover:text-white"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 text-xs font-mono text-white">
                              {item.cantidad}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateItem(item.product.id, {
                                  cantidad: Math.min(
                                    item.product.stock,
                                    item.cantidad + 1
                                  ),
                                })
                              }
                              className="p-1.5 text-slate-400 hover:text-white"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Editable unit price */}
                          <div className="flex items-center gap-1">
                            <span className="text-[11px] text-slate-500">$</span>
                            <input
                              type="number"
                              min={0}
                              step="100"
                              value={item.precio_unitario}
                              onChange={(e) =>
                                onUpdateItem(item.product.id, {
                                  precio_unitario: Math.max(
                                    0,
                                    Number(e.target.value)
                                  ),
                                })
                              }
                              aria-label="Precio unitario"
                              className="w-24 px-2 py-1 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white font-mono text-right focus:outline-none focus:border-sky-500"
                            />
                          </div>

                          <span className="text-xs font-mono font-semibold text-emerald-400 min-w-[82px] text-right">
                            {formatCurrency(
                              item.cantidad * item.precio_unitario
                            )}
                          </span>

                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.product.id)}
                            title="Quitar"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Checkout details */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Medio de pago
                      </label>
                      <div className="relative">
                        <CreditCard className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <select
                          value={medioPago}
                          onChange={(e) =>
                            setMedioPago(e.target.value as PaymentMethod)
                          }
                          className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-sky-500"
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
                        Descuento / Recargo (%)
                      </label>
                      <input
                        type="number"
                        step="1"
                        value={adjustmentPercent}
                        onChange={(e) =>
                          setAdjustmentPercent(Number(e.target.value) || 0)
                        }
                        placeholder="Ej: -10 o +15"
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white font-mono focus:outline-none focus:border-sky-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Cliente (opcional)
                      </label>
                      <div className="relative">
                        <User className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={cliente}
                          onChange={(e) => setCliente(e.target.value)}
                          placeholder="Nombre o @usuario"
                          className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Notas / Validez del presupuesto (opcional)
                    </label>
                    <input
                      type="text"
                      value={notas}
                      onChange={(e) => setNotas(e.target.value)}
                      placeholder="Ej: Presupuesto válido por 48hs · Garantía 6 meses"
                      className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
                    />
                  </div>

                  {/* Summary */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
                    {adjustmentPercent !== 0 && (
                      <>
                        <div className="flex justify-between text-slate-400">
                          <span>Subtotal</span>
                          <span className="font-mono">
                            {formatCurrency(totals.subtotal)}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>
                            {adjustmentPercent < 0 ? "Descuento" : "Recargo"} (
                            {adjustmentPercent > 0 ? "+" : ""}
                            {adjustmentPercent}%)
                          </span>
                          <span className="font-mono">
                            {formatCurrency(totals.adjustmentAmount)}
                          </span>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between items-center pt-1">
                      <span className="text-slate-300 font-semibold">
                        Total Final
                      </span>
                      <strong className="text-lg text-emerald-400 font-mono">
                        {formatCurrency(totals.total)}
                      </strong>
                    </div>
                    {isAdmin && (
                      <div className="flex justify-between text-[11px] pt-1 border-t border-slate-800/80 text-slate-500">
                        <span>Ganancia neta estimada</span>
                        <strong
                          className={`font-mono ${
                            totals.netProfit >= 0
                              ? "text-sky-400"
                              : "text-red-400"
                          }`}
                        >
                          {formatCurrency(totals.netProfit)}
                        </strong>
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {!completedReceipt && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 px-6 py-4 border-t border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              {items.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      printCartReceipt(buildReceiptData("PRESUPUESTO"))
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-sky-300 transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Presupuesto PDF
                  </button>
                  <a
                    href={buildWhatsAppUrl(
                      buildCartWhatsAppText(buildReceiptData("PRESUPUESTO"))
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-emerald-300 transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Presupuesto WA
                  </a>
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="px-2.5 py-2 rounded-xl text-xs text-slate-400 hover:text-red-300 transition-colors"
                  >
                    Vaciar
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              disabled={saving || items.length === 0}
              onClick={handleConfirmSale}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              Registrar venta ({items.length})
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
