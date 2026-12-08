"use client";

import { useEffect, useMemo, useState } from "react";
import {
  X,
  DollarSign,
  Percent,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Store,
  Copy,
  Check,
  ExternalLink,
} from "lucide-react";
import {
  CATEGORIES,
  LiveDollarRates,
  Product,
  StoreConfig,
} from "@/types/inventory";
import {
  calcMarginPercent,
  formatCurrency,
  formatDateTime,
  formatUsd,
  roundPrice,
} from "@/utils/format";

export interface BulkPriceUpdateItem {
  id: string;
  precio_costo: number;
  precio_venta: number;
  precio_costo_usd?: number | null;
  precio_venta_usd?: number | null;
}

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: StoreConfig;
  liveRates?: LiveDollarRates | null;
  products: Product[];
  onUpdateConfig: (
    newRate: number,
    newDefaultMargin: number,
    recalcUsdProducts: boolean,
    roundStep: number
  ) => Promise<number>;
  onBulkUpdatePrices: (updates: BulkPriceUpdateItem[]) => Promise<void>;
  onUpdateStoreSettings?: (settings: {
    whatsapp_numero: string | null;
    catalogo_publico: boolean;
  }) => Promise<void>;
}

type ActiveTab = "usd" | "bulk" | "store";
type BulkMode = "percent_sale" | "percent_both" | "margin_over_cost";

export default function PricingModal({
  isOpen,
  onClose,
  config,
  liveRates,
  products,
  onUpdateConfig,
  onBulkUpdatePrices,
  onUpdateStoreSettings,
}: PricingModalProps) {
  const [tab, setTab] = useState<ActiveTab>("usd");

  // Store / Catalog Tab State
  const [whatsappNumber, setWhatsappNumber] = useState(
    config.whatsapp_numero || ""
  );
  const [catalogEnabled, setCatalogEnabled] = useState(
    config.catalogo_publico !== false
  );
  const [copiedLink, setCopiedLink] = useState(false);

  // USD Tab State
  const [usdRate, setUsdRate] = useState<number>(config.cotizacion_usd || 1200);
  const [defaultMargin, setDefaultMargin] = useState<number>(
    config.margen_default || 35
  );
  const [recalcUsd, setRecalcUsd] = useState(true);
  const [usdRoundStep, setUsdRoundStep] = useState<number>(100);

  // Bulk Tab State
  const [category, setCategory] = useState<string>("Todas");
  const [currencyFilter, setCurrencyFilter] = useState<"ALL" | "ARS" | "USD">(
    "ALL"
  );
  const [bulkMode, setBulkMode] = useState<BulkMode>("percent_sale");
  const [percentage, setPercentage] = useState<number>(10);
  const [bulkRoundStep, setBulkRoundStep] = useState<number>(100);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setUsdRate(Number(config.cotizacion_usd) || 1200);
    setDefaultMargin(Number(config.margen_default) || 35);
    setWhatsappNumber(config.whatsapp_numero || "");
    setCatalogEnabled(config.catalogo_publico !== false);
    setError(null);
    setSuccess(null);
  }, [isOpen, config]);

  const usdProducts = useMemo(
    () => products.filter((p) => p.moneda === "USD"),
    [products]
  );

  const usdPreview = useMemo(() => {
    const rate = Number(usdRate) || 0;
    return usdProducts.slice(0, 5).map((p) => {
      const costUsd = Number(p.precio_costo_usd) || 0;
      const saleUsd = Number(p.precio_venta_usd) || 0;
      const newCost = roundPrice(costUsd * rate, usdRoundStep);
      const newSale =
        saleUsd > 0
          ? roundPrice(saleUsd * rate, usdRoundStep)
          : roundPrice(
              newCost * (1 + (Number(defaultMargin) || 0) / 100),
              usdRoundStep
            );
      return {
        id: p.id,
        nombre: p.nombre,
        saleUsd,
        oldSale: Number(p.precio_venta),
        newSale,
      };
    });
  }, [usdProducts, usdRate, usdRoundStep, defaultMargin]);

  const bulkTargetProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat = category === "Todas" || p.categoria === category;
      const prodCurrency = p.moneda === "USD" ? "USD" : "ARS";
      const matchCur =
        currencyFilter === "ALL" || prodCurrency === currencyFilter;
      return matchCat && matchCur;
    });
  }, [products, category, currencyFilter]);

  const bulkComputed = useMemo(() => {
    const pct = Number(percentage) || 0;
    const factor = 1 + pct / 100;
    const rate = Number(config.cotizacion_usd) || 1200;

    return bulkTargetProducts.map((p) => {
      const oldCost = Number(p.precio_costo) || 0;
      const oldSale = Number(p.precio_venta) || 0;
      let newCost = oldCost;
      let newSale = oldSale;
      let newCostUsd = p.precio_costo_usd ?? null;
      let newSaleUsd = p.precio_venta_usd ?? null;

      if (bulkMode === "percent_sale") {
        newSale = roundPrice(Math.max(0, oldSale * factor), bulkRoundStep);
        if (p.moneda === "USD" && newSaleUsd != null) {
          newSaleUsd = Math.round(Math.max(0, Number(newSaleUsd) * factor) * 100) / 100;
        }
      } else if (bulkMode === "percent_both") {
        newCost = roundPrice(Math.max(0, oldCost * factor), bulkRoundStep);
        newSale = roundPrice(Math.max(0, oldSale * factor), bulkRoundStep);
        if (p.moneda === "USD") {
          if (newCostUsd != null) {
            newCostUsd =
              Math.round(Math.max(0, Number(newCostUsd) * factor) * 100) / 100;
          }
          if (newSaleUsd != null) {
            newSaleUsd =
              Math.round(Math.max(0, Number(newSaleUsd) * factor) * 100) / 100;
          }
        }
      } else if (bulkMode === "margin_over_cost") {
        newSale = roundPrice(
          Math.max(0, oldCost * (1 + Math.max(0, pct) / 100)),
          bulkRoundStep
        );
        if (p.moneda === "USD" && rate > 0) {
          newSaleUsd = Math.round((newSale / rate) * 100) / 100;
        }
      }

      return {
        product: p,
        update: {
          id: p.id,
          precio_costo: newCost,
          precio_venta: newSale,
          precio_costo_usd: newCostUsd,
          precio_venta_usd: newSaleUsd,
        } satisfies BulkPriceUpdateItem,
      };
    });
  }, [bulkTargetProducts, bulkMode, percentage, bulkRoundStep, config.cotizacion_usd]);

  if (!isOpen) return null;

  const handleSaveUsd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usdRate || usdRate <= 0) {
      setError("La cotización del dólar debe ser mayor a 0.");
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const updatedCount = await onUpdateConfig(
        usdRate,
        defaultMargin,
        recalcUsd,
        usdRoundStep
      );
      setSuccess(
        recalcUsd && updatedCount > 0
          ? `Cotización actualizada a ${formatCurrency(
              usdRate
            )} y se recalcularon ${updatedCount} producto(s) en USD.`
          : `Cotización guardada: 1 USD = ${formatCurrency(usdRate)}.`
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo actualizar la cotización."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleApplyBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bulkComputed.length === 0) {
      setError("No hay productos que coincidan con esos filtros.");
      return;
    }
    if (bulkMode !== "margin_over_cost" && percentage === 0) {
      setError("Ingresá un porcentaje distinto de 0.");
      return;
    }

    const confirmed = window.confirm(
      `¿Confirmás actualizar los precios de ${bulkComputed.length} producto(s)?`
    );
    if (!confirmed) return;

    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await onBulkUpdatePrices(bulkComputed.map((item) => item.update));
      setSuccess(
        `Se actualizaron correctamente ${bulkComputed.length} producto(s).`
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo aplicar la actualización masiva."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStoreSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateStoreSettings) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await onUpdateStoreSettings({
        whatsapp_numero: whatsappNumber.replace(/\D/g, "") || null,
        catalogo_publico: catalogEnabled,
      });
      setSuccess("Configuración del catálogo público y WhatsApp guardada.");
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo guardar la configuración."
      );
    } finally {
      setSaving(false);
    }
  };

  const catalogUrl =
    typeof window !== "undefined" ? `${window.location.origin}/catalogo` : "/catalogo";

  const handleCopyCatalogUrl = async () => {
    try {
      await navigator.clipboard.writeText(catalogUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <DollarSign className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">
              Cotización USD y Actualización Masiva
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-4 flex gap-2 border-b border-slate-800">
          <button
            type="button"
            onClick={() => {
              setTab("usd");
              setError(null);
              setSuccess(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              tab === "usd"
                ? "border-emerald-400 text-emerald-300"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" />
            Cotización Dólar ({usdProducts.length} en USD)
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("bulk");
              setError(null);
              setSuccess(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              tab === "bulk"
                ? "border-sky-400 text-sky-300"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <Percent className="w-3.5 h-3.5" />
            Ajuste Masivo
          </button>
          {onUpdateStoreSettings && (
            <button
              type="button"
              onClick={() => {
                setTab("store");
                setError(null);
                setSuccess(null);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
                tab === "store"
                  ? "border-violet-400 text-violet-300"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              Catálogo Público
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {tab === "usd" && (
            <form onSubmit={handleSaveUsd} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Cotización Dólar (ARS por 1 USD) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="0.01"
                    required
                    value={usdRate}
                    onChange={(e) => setUsdRate(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                  {(liveRates?.oficial?.venta || liveRates?.blue?.venta) && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {liveRates?.oficial?.venta != null && (
                        <button
                          type="button"
                          onClick={() => setUsdRate(liveRates.oficial!.venta!)}
                          className="px-2 py-1 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-[11px] font-medium text-sky-300 transition-colors"
                        >
                          Usar Oficial ({formatCurrency(liveRates.oficial.venta)})
                        </button>
                      )}
                      {liveRates?.blue?.venta != null && (
                        <button
                          type="button"
                          onClick={() => setUsdRate(liveRates.blue!.venta!)}
                          className="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-[11px] font-medium text-emerald-300 transition-colors"
                        >
                          Usar Blue ({formatCurrency(liveRates.blue.venta)})
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Margen sugerido por defecto (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={defaultMargin}
                    onChange={(e) => setDefaultMargin(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
                <label className="flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={recalcUsd}
                    onChange={(e) => setRecalcUsd(e.target.checked)}
                    className="mt-0.5 rounded border-slate-700 bg-slate-900 text-emerald-500"
                  />
                  <span>
                    Recalcular automáticamente el precio en ARS de los{" "}
                    <strong className="text-emerald-300">
                      {usdProducts.length} producto(s)
                    </strong>{" "}
                    cargados en moneda USD.
                  </span>
                </label>

                {recalcUsd && (
                  <div className="flex flex-wrap items-center gap-2 pl-6">
                    <span className="text-xs text-slate-400">Redondeo:</span>
                    {[
                      { label: "Exacto", value: 1 },
                      { label: "A $100", value: 100 },
                      { label: "A $500", value: 500 },
                      { label: "A $1.000", value: 1000 },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setUsdRoundStep(opt.value)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                          usdRoundStep === opt.value
                            ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                            : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                {config.updated_at && (
                  <p className="text-[11px] text-slate-500 pt-1">
                    Última actualización: {formatDateTime(config.updated_at)}
                    {config.updated_by ? ` por ${config.updated_by}` : ""}
                  </p>
                )}
              </div>

              {recalcUsd && usdPreview.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-400">
                    Vista previa (primeros {usdPreview.length} productos en USD):
                  </p>
                  <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950/60 text-xs">
                    {usdPreview.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-slate-200 truncate font-medium">
                            {item.nombre}
                          </p>
                          {item.saleUsd > 0 && (
                            <p className="text-[11px] text-emerald-400">
                              {formatUsd(item.saleUsd)}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 font-mono shrink-0">
                          <span className="text-slate-500 line-through">
                            {formatCurrency(item.oldSale)}
                          </span>
                          <span className="text-slate-500">&rarr;</span>
                          <span className="text-emerald-300 font-semibold">
                            {formatCurrency(item.newSale)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-sm text-slate-300 hover:bg-slate-800"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-semibold text-sm transition-colors"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                  Guardar cotización
                </button>
              </div>
            </form>
          )}
          {tab === "bulk" && (
            <form onSubmit={handleApplyBulk} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Categoría
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
                  >
                    <option value="Todas">Todas las categorías</option>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Moneda de los productos
                  </label>
                  <select
                    value={currencyFilter}
                    onChange={(e) =>
                      setCurrencyFilter(
                        e.target.value as "ALL" | "ARS" | "USD"
                      )
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500"
                  >
                    <option value="ALL">Todas (ARS y USD)</option>
                    <option value="ARS">Solo en Pesos (ARS)</option>
                    <option value="USD">Solo en Dólares (USD)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  {
                    id: "percent_sale" as const,
                    label: "Solo precio venta (%)",
                    desc: "Ej: +10% o -5%",
                  },
                  {
                    id: "percent_both" as const,
                    label: "Costo y venta (%)",
                    desc: "Sube/baja ambos",
                  },
                  {
                    id: "margin_over_cost" as const,
                    label: "Fijar margen (%)",
                    desc: "Venta = Costo + %",
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setBulkMode(opt.id);
                      if (opt.id === "margin_over_cost" && percentage <= 0) {
                        setPercentage(Number(config.margen_default) || 35);
                      }
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      bulkMode === opt.id
                        ? "bg-sky-500/15 border-sky-500/50 text-sky-200"
                        : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="text-[11px] opacity-75 mt-0.5">
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {bulkMode === "margin_over_cost"
                      ? "Margen sobre costo (%)"
                      : "Porcentaje de variación (%) — negativo para bajar"}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={percentage}
                    onChange={(e) => setPercentage(Number(e.target.value))}
                    className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white font-mono focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Redondeo en ARS
                  </label>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      { label: "Exacto", value: 1 },
                      { label: "$100", value: 100 },
                      { label: "$500", value: 500 },
                      { label: "$1.000", value: 1000 },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setBulkRoundStep(opt.value)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                          bulkRoundStep === opt.value
                            ? "bg-sky-500/15 border-sky-500/40 text-sky-300"
                            : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Preview */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>
                    Productos afectados:{" "}
                    <strong className="text-white">
                      {bulkComputed.length}
                    </strong>
                  </span>
                  {bulkComputed.length > 6 && (
                    <span>Mostrando primeros 6</span>
                  )}
                </div>

                {bulkComputed.length > 0 && (
                  <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950/60 text-xs">
                    {bulkComputed.slice(0, 6).map(({ product, update }) => {
                      const newMargin = calcMarginPercent(
                        update.precio_costo,
                        update.precio_venta
                      );
                      return (
                        <div
                          key={product.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="text-slate-200 truncate font-medium">
                              {product.nombre}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Margen resultante: +{newMargin}%
                            </p>
                          </div>
                          <div className="flex items-center gap-2 font-mono shrink-0">
                            <span className="text-slate-500 line-through">
                              {formatCurrency(Number(product.precio_venta))}
                            </span>
                            <span className="text-slate-500">&rarr;</span>
                            <span className="text-sky-300 font-semibold">
                              {formatCurrency(update.precio_venta)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-sm text-slate-300 hover:bg-slate-800"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  disabled={saving || bulkComputed.length === 0}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <TrendingUp className="w-4 h-4" />
                  )}
                  Aplicar a {bulkComputed.length} producto(s)
                </button>
              </div>
            </form>
          )}
          {tab === "store" && onUpdateStoreSettings && (
            <form onSubmit={handleSaveStoreSettings} className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                <p className="text-xs font-medium text-slate-300">
                  Link público para tu bio de Instagram (@_genesis.informatica)
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="flex-1 min-w-0 truncate px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-sky-300">
                    {catalogUrl}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyCatalogUrl}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-sky-400" />
                        Copiar
                      </>
                    )}
                  </button>
                  <a
                    href="/catalogo"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/40 text-xs font-medium text-violet-200"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Abrir
                  </a>
                </div>
                <p className="text-[11px] text-slate-500">
                  Muestra solo productos activos con stock mayor a 0 y precios
                  de venta. Nunca expone costos ni proveedores.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Número de WhatsApp del negocio (con código de país, sin +)
                </label>
                <input
                  type="text"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="Ej: 5491122334455"
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white font-mono focus:outline-none focus:border-violet-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Los clientes que toquen &ldquo;Consultar por WhatsApp&rdquo;
                  en tu catálogo te escribirán directo a este número.
                </p>
              </div>

              <label className="flex items-center gap-2.5 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={catalogEnabled}
                  onChange={(e) => setCatalogEnabled(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900"
                />
                <span>
                  Catálogo público <strong>activo</strong> (desmarcalo si querés
                  pausarlo temporalmente)
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-sm text-slate-300 hover:bg-slate-800"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-violet-500 hover:bg-violet-400 disabled:opacity-50 text-white font-semibold text-sm"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Guardar configuración
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
