"use client";

import { useState, useEffect, useRef } from "react";
import {
  X,
  Save,
  Loader2,
  Upload,
  Trash2,
  Image as ImageIcon,
  ScanBarcode,
  Sparkles,
} from "lucide-react";
import {
  Product,
  ProductFormData,
  CATEGORIES,
  CONDITIONS,
  ProductCondition,
  ProductCurrency,
} from "@/types/inventory";
import {
  calcMarginPercent,
  formatCurrency,
  formatUsd,
  roundPrice,
} from "@/utils/format";
import { uploadProductPhoto } from "@/utils/imageUpload";

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: ProductFormData, existingId?: string) => Promise<void>;
  product?: Product | null;
  usdRate: number;
  defaultMargin: number;
  onRequestScanSku?: (onResult: (code: string) => void) => void;
}

const EMPTY_FORM: ProductFormData = {
  sku: "",
  nombre: "",
  marca: "",
  categoria: "Almacenamiento",
  estado: "Nuevo",
  stock: 1,
  stock_minimo: 2,
  moneda: "ARS",
  precio_costo: 0,
  precio_venta: 0,
  precio_costo_usd: null,
  precio_venta_usd: null,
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
  usdRate,
  defaultMargin,
  onRequestScanSku,
}: ProductModalProps) {
  const [form, setForm] = useState<ProductFormData>(EMPTY_FORM);
  const [customMargin, setCustomMargin] = useState<string>(
    String(defaultMargin >= 0 ? defaultMargin : 35)
  );
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
        moneda: product.moneda === "USD" ? "USD" : "ARS",
        precio_costo: Number(product.precio_costo) || 0,
        precio_venta: Number(product.precio_venta) || 0,
        precio_costo_usd:
          product.precio_costo_usd != null
            ? Number(product.precio_costo_usd)
            : null,
        precio_venta_usd:
          product.precio_venta_usd != null
            ? Number(product.precio_venta_usd)
            : null,
        proveedor: product.proveedor || "",
        ubicacion: product.ubicacion || "",
        notas: product.notas || "",
        imagen_url: product.imagen_url || "",
        activo: product.activo,
      });
      const existingCost = Number(product.precio_costo) || 0;
      const existingSale = Number(product.precio_venta) || 0;
      setCustomMargin(
        existingCost > 0
          ? String(calcMarginPercent(existingCost, existingSale))
          : String(defaultMargin >= 0 ? defaultMargin : 35)
      );
    } else {
      setForm(EMPTY_FORM);
      setCustomMargin(String(defaultMargin >= 0 ? defaultMargin : 35));
    }
    setError(null);
  }, [product, isOpen, defaultMargin]);

  if (!isOpen) return null;

  const isUsd = form.moneda === "USD";
  const effectiveRate = usdRate > 0 ? usdRate : 1200;

  const handleCurrencyChange = (nextCurrency: ProductCurrency) => {
    if (nextCurrency === form.moneda) return;
    if (nextCurrency === "USD") {
      const costUsd =
        form.precio_costo_usd != null
          ? Number(form.precio_costo_usd)
          : form.precio_costo > 0
          ? Math.round((form.precio_costo / effectiveRate) * 100) / 100
          : 0;
      const saleUsd =
        form.precio_venta_usd != null
          ? Number(form.precio_venta_usd)
          : form.precio_venta > 0
          ? Math.round((form.precio_venta / effectiveRate) * 100) / 100
          : 0;
      setForm({
        ...form,
        moneda: "USD",
        precio_costo_usd: costUsd,
        precio_venta_usd: saleUsd,
        precio_costo: roundPrice(costUsd * effectiveRate, 100),
        precio_venta: roundPrice(saleUsd * effectiveRate, 100),
      });
    } else {
      setForm({
        ...form,
        moneda: "ARS",
        precio_costo_usd: null,
        precio_venta_usd: null,
      });
    }
  };

  const handleCostUsdChange = (val: number) => {
    const safeVal = Math.max(0, val);
    setForm((prev) => ({
      ...prev,
      precio_costo_usd: safeVal,
      precio_costo: roundPrice(safeVal * effectiveRate, 1),
    }));
  };

  const handleSaleUsdChange = (val: number) => {
    const safeVal = Math.max(0, val);
    setForm((prev) => ({
      ...prev,
      precio_venta_usd: safeVal,
      precio_venta: roundPrice(safeVal * effectiveRate, 100),
    }));
  };

  const applyMarginPercent = (pct: number) => {
    if (!Number.isFinite(pct) || pct < 0) return;
    if (isUsd) {
      const costUsd = Number(form.precio_costo_usd) || 0;
      const saleUsd = Math.round(costUsd * (1 + pct / 100) * 100) / 100;
      setForm((prev) => ({
        ...prev,
        precio_venta_usd: saleUsd,
        precio_venta: roundPrice(saleUsd * effectiveRate, 100),
      }));
    } else {
      const cost = Number(form.precio_costo) || 0;
      setForm((prev) => ({
        ...prev,
        precio_venta: roundPrice(cost * (1 + pct / 100), 100),
      }));
    }
  };

  const handleApplyDefaultMargin = () => {
    const pct = defaultMargin >= 0 ? defaultMargin : 35;
    setCustomMargin(String(pct));
    applyMarginPercent(pct);
  };

  const handleCustomMarginChange = (raw: string) => {
    setCustomMargin(raw);
    if (raw.trim() === "") return;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 0) {
      applyMarginPercent(parsed);
    }
  };

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const publicUrl = await uploadProductPhoto(file);
      setForm((prev) => ({ ...prev, imagen_url: publicUrl }));
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "No se pudo subir la imagen."
      );
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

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
          moneda: isUsd ? "USD" : "ARS",
          precio_costo_usd: isUsd ? Number(form.precio_costo_usd) || 0 : null,
          precio_venta_usd: isUsd ? Number(form.precio_venta_usd) || 0 : null,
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

          {/* Foto del producto */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
            <div className="w-20 h-20 rounded-xl bg-slate-900 border border-slate-800 overflow-hidden flex items-center justify-center shrink-0">
              {form.imagen_url ? (
                <img
                  src={form.imagen_url}
                  alt={form.nombre || "Vista previa"}
                  className="w-full h-full object-cover"
                />
              ) : (
                <ImageIcon className="w-7 h-7 text-slate-600" />
              )}
            </div>

            <div className="flex-1 w-full space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoFile}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-xs font-medium text-sky-300 transition-colors disabled:opacity-50"
                >
                  {uploadingPhoto ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  {uploadingPhoto ? "Subiendo..." : "Subir foto"}
                </button>

                {form.imagen_url && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, imagen_url: "" })}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-xs text-red-300 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Quitar
                  </button>
                )}
              </div>

              <input
                type="url"
                value={form.imagen_url || ""}
                onChange={(e) =>
                  setForm({ ...form, imagen_url: e.target.value })
                }
                placeholder="O pegá un enlace de imagen (https://...)"
                className="w-full px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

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
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={form.sku || ""}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  placeholder="Ej: SSD-NV2-1TB"
                  className="w-full min-w-0 px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
                />
                {onRequestScanSku && (
                  <button
                    type="button"
                    title="Escanear código de barras con cámara"
                    onClick={() =>
                      onRequestScanSku((code) =>
                        setForm((prev) => ({ ...prev, sku: code }))
                      )
                    }
                    className="p-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-sky-400 transition-colors shrink-0"
                  >
                    <ScanBarcode className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Categoría *
              </label>
              <select
                value={form.categoria}
                onChange={(e) =>
                  setForm({ ...form, categoria: e.target.value })
                }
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
                  setForm({
                    ...form,
                    estado: e.target.value as ProductCondition,
                  })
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

          {/* Selector de Moneda + Precios */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-300">
                  Moneda de precio:
                </span>
                <div className="inline-flex rounded-lg bg-slate-900 p-0.5 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleCurrencyChange("ARS")}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                      !isUsd
                        ? "bg-sky-500 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    ARS ($)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCurrencyChange("USD")}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                      isUsd
                        ? "bg-emerald-500 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    USD (U$S)
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplyDefaultMargin}
                  title={`Aplicar margen sugerido (+${defaultMargin}%)`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-medium text-sky-300 transition-colors"
                >
                  <Sparkles className="w-3 h-3" />
                  Sugerido (+{defaultMargin}%)
                </button>

                <div className="inline-flex items-center rounded-lg bg-slate-900 border border-slate-700 overflow-hidden focus-within:border-sky-500">
                  <span className="pl-2 text-[11px] text-slate-400 select-none">
                    +
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={customMargin}
                    onChange={(e) => handleCustomMarginChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        applyMarginPercent(Number(customMargin));
                      }
                    }}
                    placeholder={String(defaultMargin)}
                    aria-label="Porcentaje de margen personalizado"
                    className="w-14 px-1 py-1 bg-transparent text-xs text-white font-mono text-center focus:outline-none"
                  />
                  <span className="pr-1.5 text-[11px] text-slate-400 select-none">
                    %
                  </span>
                  <button
                    type="button"
                    onClick={() => applyMarginPercent(Number(customMargin))}
                    className="px-2 py-1.5 bg-sky-500/15 hover:bg-sky-500/25 border-l border-slate-700 text-[11px] font-semibold text-sky-300 transition-colors"
                  >
                    Aplicar
                  </button>
                </div>
              </div>
            </div>

            {isUsd && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-emerald-300 mb-1.5">
                    Costo (USD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.precio_costo_usd ?? 0}
                    onChange={(e) =>
                      handleCostUsdChange(Number(e.target.value))
                    }
                    className="w-full px-3.5 py-2 bg-slate-900 border border-emerald-500/30 rounded-xl text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-emerald-300 mb-1.5">
                    Venta (USD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.precio_venta_usd ?? 0}
                    onChange={(e) =>
                      handleSaleUsdChange(Number(e.target.value))
                    }
                    className="w-full px-3.5 py-2 bg-slate-900 border border-emerald-500/30 rounded-xl text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
                    setForm({
                      ...form,
                      stock: Math.max(0, Number(e.target.value)),
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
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
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Costo (ARS)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.precio_costo}
                  onChange={(e) =>
                    setForm({ ...form, precio_costo: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white font-mono focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Venta (ARS) *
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
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white font-mono focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            {/* Resumen de ganancia */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
              <span className="text-slate-400">
                Ganancia por unidad:{" "}
                <strong
                  className={profit >= 0 ? "text-emerald-400" : "text-red-400"}
                >
                  {formatCurrency(profit)}
                </strong>
                {isUsd && (
                  <span className="text-slate-500 ml-2">
                    (Cotiz. {formatCurrency(effectiveRate)} /{" "}
                    {formatUsd(Number(form.precio_venta_usd) || 0)})
                  </span>
                )}
              </span>
              <span className="text-slate-400">
                Margen:{" "}
                <strong className="text-sky-400">{marginPct}%</strong>
              </span>
            </div>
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
              disabled={saving || uploadingPhoto}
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
