"use client";

import { useMemo, useState } from "react";
import {
  X,
  ClipboardList,
  Copy,
  Check,
  MessageCircle,
  Truck,
} from "lucide-react";
import { Product } from "@/types/inventory";
import { formatCurrency } from "@/utils/format";
import { buildWhatsAppUrl } from "@/utils/receipt";

interface RestockModalProps {
  isOpen: boolean;
  products: Product[];
  onClose: () => void;
}

export default function RestockModal({
  isOpen,
  products,
  onClose,
}: RestockModalProps) {
  const [onlyOutOfStock, setOnlyOutOfStock] = useState(false);
  const [qtyOverrides, setQtyOverrides] = useState<Record<string, number>>({});
  const [copiedSupplier, setCopiedSupplier] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const lowItems = products.filter((p) =>
      onlyOutOfStock ? p.stock === 0 : p.stock <= p.stock_minimo
    );

    const map = new Map<string, Product[]>();
    for (const item of lowItems) {
      const key = item.proveedor?.trim() || "Sin proveedor asignado";
      const list = map.get(key) || [];
      list.push(item);
      map.set(key, list);
    }

    return Array.from(map.entries()).sort((a, b) =>
      a[0].localeCompare(b[0], "es")
    );
  }, [products, onlyOutOfStock]);

  if (!isOpen) return null;

  const getSuggestedQty = (p: Product): number => {
    if (qtyOverrides[p.id] !== undefined) return qtyOverrides[p.id];
    const target = Math.max(2, p.stock_minimo * 2);
    return Math.max(1, target - p.stock);
  };

  const buildOrderMessage = (supplier: string, items: Product[]): string => {
    const lines: string[] = [];
    lines.push(
      `📦 *Pedido de reposición — Génesis Informática*`
    );
    if (supplier !== "Sin proveedor asignado") {
      lines.push(`🏢 Proveedor: ${supplier}`);
    }
    lines.push("");
    for (const p of items) {
      const qty = getSuggestedQty(p);
      if (qty <= 0) continue;
      lines.push(
        `• *${qty}x* ${p.nombre}${p.sku ? ` (${p.sku})` : ""}${
          p.marca ? ` — ${p.marca}` : ""
        }`
      );
    }
    lines.push("");
    lines.push("¡Gracias! Quedo atento a disponibilidad y precios.");
    return lines.join("\n");
  };

  const handleCopy = async (supplier: string, items: Product[]) => {
    const text = buildOrderMessage(supplier, items);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedSupplier(supplier);
    setTimeout(() => setCopiedSupplier(null), 2500);
  };

  const totalProducts = grouped.reduce((acc, [, list]) => acc + list.length, 0);
  const grandEstimatedCost = grouped.reduce(
    (acc, [, list]) =>
      acc +
      list.reduce(
        (sum, p) => sum + getSuggestedQty(p) * (Number(p.precio_costo) || 0),
        0
      ),
    0
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <ClipboardList className="w-5 h-5 text-amber-400" />
            <h2 className="text-base font-semibold text-white">
              Lista de Reposición por Proveedor
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyOutOfStock(false)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border ${
                  !onlyOutOfStock
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                Bajo mínimo y sin stock
              </button>
              <button
                type="button"
                onClick={() => setOnlyOutOfStock(true)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border ${
                  onlyOutOfStock
                    ? "bg-red-500/15 border-red-500/40 text-red-300"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                Solo sin stock (0)
              </button>
            </div>

            {totalProducts > 0 && (
              <div className="text-xs text-slate-400">
                Inversión est.:{" "}
                <strong className="text-white font-mono">
                  {formatCurrency(grandEstimatedCost)}
                </strong>
              </div>
            )}
          </div>

          {grouped.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              ¡Excelente! No tenés productos{" "}
              {onlyOutOfStock ? "sin stock" : "por debajo del stock mínimo"}.
            </div>
          ) : (
            <div className="space-y-4">
              {grouped.map(([supplier, items]) => {
                const groupCost = items.reduce(
                  (sum, p) =>
                    sum + getSuggestedQty(p) * (Number(p.precio_costo) || 0),
                  0
                );
                return (
                  <div
                    key={supplier}
                    className="rounded-xl border border-slate-800 bg-slate-950/70 overflow-hidden"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-900/90 border-b border-slate-800">
                      <div className="flex items-center gap-2">
                        <Truck className="w-4 h-4 text-sky-400" />
                        <h3 className="text-sm font-semibold text-white">
                          {supplier}
                        </h3>
                        <span className="text-xs text-slate-400">
                          ({items.length} ítems · Est.{" "}
                          {formatCurrency(groupCost)})
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopy(supplier, items)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-slate-200"
                        >
                          {copiedSupplier === supplier ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              Copiado
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-sky-400" />
                              Copiar pedido
                            </>
                          )}
                        </button>
                        <a
                          href={buildWhatsAppUrl(
                            buildOrderMessage(supplier, items)
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[11px] font-medium text-emerald-300"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WhatsApp
                        </a>
                      </div>
                    </div>

                    <div className="divide-y divide-slate-800/70 text-xs">
                      {items.map((p) => {
                        const qty = getSuggestedQty(p);
                        return (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-3 px-4 py-2.5"
                          >
                            <div className="min-w-0">
                              <p className="text-slate-200 font-medium truncate">
                                {p.nombre}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Stock actual:{" "}
                                <strong
                                  className={
                                    p.stock === 0
                                      ? "text-red-400"
                                      : "text-amber-400"
                                  }
                                >
                                  {p.stock}
                                </strong>{" "}
                                / Mín: {p.stock_minimo}
                                {p.sku ? ` · ${p.sku}` : ""}
                              </p>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-slate-400">Pedir:</span>
                                <input
                                  type="number"
                                  min={0}
                                  value={qty}
                                  onChange={(e) =>
                                    setQtyOverrides((prev) => ({
                                      ...prev,
                                      [p.id]: Math.max(
                                        0,
                                        Number(e.target.value)
                                      ),
                                    }))
                                  }
                                  className="w-16 px-2 py-1 bg-slate-900 border border-slate-800 rounded-lg text-white font-mono text-center"
                                />
                              </div>
                              <span className="font-mono text-slate-300 min-w-[78px] text-right">
                                {formatCurrency(
                                  qty * (Number(p.precio_costo) || 0)
                                )}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
