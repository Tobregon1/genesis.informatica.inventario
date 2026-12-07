"use client";

import { useState, useEffect } from "react";
import { X, Save, Loader2 } from "lucide-react";
import {
  Product,
  ProductFormData,
  CATEGORIES,
  CONDITIONS,
  ProductCondition,
} from "@/types/inventory";
import { calcMarginPercent, formatCurrency } from "@/utils/format";

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: ProductFormData, existingId?: string) => Promise<void>;
  product?: Product | null;
}

const EMPTY_FORM: ProductFormData = {
  sku: "",
  nombre: "",
  marca: "",
  categoria: "Almacenamiento",
  estado: "Nuevo",
  stock: 1,
  stock_minimo: 2,
  precio_costo: 0,
  precio_venta: 0,
  proveedor: "",
  ubicacion: "",
  notas: "",
  imagen_url: "",
  activo: true,
};

export default function ProductModal({
  isOpen,
  onClose,
  onSave,
  product,
}: ProductModalProps) {
  const [form, setForm] = useState<ProductFormData>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (product) {
      setForm({
        sku: product.sku || "",
        nombre: product.nombre,
        marca: product.marca || "",
        categoria: product.categoria,
        estado: product.estado,
        stock: product.stock,
        stock_minimo: product.stock_minimo,
        precio_costo: Number(product.precio_costo) || 0,
        precio_venta: Number(product.precio_venta) || 0,
        proveedor: product.proveedor || "",
        ubicacion: product.ubicacion || "",
        notas: product.notas || "",
        imagen_url: product.imagen_url || "",
        activo: product.activo,
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setError(null);
  }, [product, isOpen]);

  if (!isOpen) return null;

  const profit = (form.precio_venta || 0) - (form.precio_costo || 0);
  const marginPct = calcMarginPercent(form.precio_costo, form.precio_venta);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombre.trim()) {
      setError("El nombre del producto es obligatorio.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          ...form,
          sku: form.sku?.trim() || null,
          nombre: form.nombre.trim(),
          marca: form.marca?.trim() || null,
          proveedor: form.proveedor?.trim() || null,
          ubicacion: form.ubicacion?.trim() || null,
          notas: form.notas?.trim() || null,
          imagen_url: form.imagen_url?.trim() || null,
        },
        product?.id
      );
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Error al guardar el producto.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-slate-900 border-b border-slate-800">
          <h2 className="text-lg font-semibold text-white">
            {product ? "Editar producto" : "Nuevo producto"}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Nombre del producto *
              </label>
              <input
                type="text"
                required
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder="Ej: SSD Kingston NV2 1TB M.2"
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Código / SKU
              </label>
              <input
                type="text"
                value={form.sku || ""}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="Ej: SSD-NV2-1TB"
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Categoría *
              </label>
              <select
                value={form.categoria}
                onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Marca
              </label>
              <input
                type="text"
                value={form.marca || ""}
                onChange={(e) => setForm({ ...form, marca: e.target.value })}
                placeholder="Ej: Kingston, MSI, Logitech"
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Estado
              </label>
              <select
                value={form.estado}
                onChange={(e) =>
                  setForm({ ...form, estado: e.target.value as ProductCondition })
                }
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
              >
                {CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Stock actual
              </label>
              <input
                type="number"
                min={0}
                required
                value={form.stock}
                onChange={(e) =>
                  setForm({ ...form, stock: Math.max(0, Number(e.target.value)) })
                }
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Stock mínimo
              </label>
              <input
                type="number"
                min={0}
                required
                value={form.stock_minimo}
                onChange={(e) =>
                  setForm({
                    ...form,
                    stock_minimo: Math.max(0, Number(e.target.value)),
                  })
                }
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Precio costo (ARS)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.precio_costo}
                onChange={(e) =>
                  setForm({ ...form, precio_costo: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Precio venta (ARS)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={form.precio_venta}
                onChange={(e) =>
                  setForm({ ...form, precio_venta: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* Resumen de ganancia */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs">
            <span className="text-slate-400">
              Ganancia estimada por unidad:{" "}
              <strong
                className={profit >= 0 ? "text-emerald-400" : "text-red-400"}
              >
                {formatCurrency(profit)}
              </strong>
            </span>
            <span className="text-slate-400">
              Margen sobre costo:{" "}
              <strong className="text-sky-400">{marginPct}%</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Proveedor
              </label>
              <input
                type="text"
                value={form.proveedor || ""}
                onChange={(e) =>
                  setForm({ ...form, proveedor: e.target.value })
                }
                placeholder="Ej: Distribuidora Tech"
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Ubicación física
              </label>
              <input
                type="text"
                value={form.ubicacion || ""}
                onChange={(e) =>
                  setForm({ ...form, ubicacion: e.target.value })
                }
                placeholder="Ej: Vitrina 1, Estante B2, Taller"
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Notas / Garantía / Observaciones
            </label>
            <textarea
              rows={2}
              value={form.notas || ""}
              onChange={(e) => setForm({ ...form, notas: e.target.value })}
              placeholder="Ej: Garantía 6 meses, caja sellada, compatible con..."
              className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm text-slate-300 hover:bg-slate-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-semibold text-sm transition-colors"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Guardando...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  {product ? "Guardar cambios" : "Crear producto"}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
