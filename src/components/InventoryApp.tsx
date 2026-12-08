"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Plus,
  Search,
  Package,
  AlertTriangle,
  DollarSign,
  TrendingUp,
  Edit3,
  Trash2,
  ArrowUpDown,
  Download,
  Upload,
  History,
  LogOut,
  RefreshCw,
  Boxes,
  Users,
  ShoppingCart,
  Receipt,
  Share2,
  ScanBarcode,
  Image as ImageIcon,
  X,
  Database,
  Wrench,
  Wallet,
  Store,
  ClipboardList,
  ShoppingBag,
} from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import {
  Product,
  ProductFormData,
  MovementType,
  CATEGORIES,
  CONDITIONS,
  StoreConfig,
  UserRole,
  SaleInput,
  LiveDollarRates,
  CartItem,
} from "@/types/inventory";
import {
  formatCurrency,
  formatUsd,
  calcMarginPercent,
  roundPrice,
} from "@/utils/format";
import ProductModal from "./ProductModal";
import StockAdjustModal from "./StockAdjustModal";
import MovementsModal from "./MovementsModal";
import UsersModal from "./UsersModal";
import PricingModal, { BulkPriceUpdateItem } from "./PricingModal";
import SaleModal from "./SaleModal";
import SalesModal from "./SalesModal";
import ShareProductModal from "./ShareProductModal";
import BarcodeScannerModal from "./BarcodeScannerModal";
import ImportModal from "./ImportModal";
import CartModal, { CartCheckoutPayload } from "./CartModal";
import RepairsModal from "./RepairsModal";
import CashflowModal from "./CashflowModal";
import RestockModal from "./RestockModal";

interface InventoryAppProps {
  userName: string;
  userRole: UserRole;
}

const DEFAULT_CONFIG: StoreConfig = {
  id: 1,
  cotizacion_usd: 1200,
  margen_default: 35,
};

function isMissingSchemaError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const code = err.code || "";
  const msg = (err.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "42703" ||
    code === "PGRST204" ||
    code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("schema cache")
  );
}

export default function InventoryApp({
  userName,
  userRole,
}: InventoryAppProps) {
  const isAdmin = userRole === "admin";

  const [products, setProducts] = useState<Product[]>([]);
  const [config, setConfig] = useState<StoreConfig>(DEFAULT_CONFIG);
  const [liveRates, setLiveRates] = useState<LiveDollarRates | null>(null);
  const [loadingRates, setLoadingRates] = useState(false);
  const [migrationPending, setMigrationPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Todas");
  const [conditionFilter, setConditionFilter] = useState("Todos");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "out">("all");

  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(
    null
  );
  const [sellingProduct, setSellingProduct] = useState<Product | null>(null);
  const [sharingProduct, setSharingProduct] = useState<Product | null>(null);
  const [previewImage, setPreviewImage] = useState<{
    url: string;
    name: string;
  } | null>(null);

  const [isMovementsOpen, setIsMovementsOpen] = useState(false);
  const [isSalesOpen, setIsSalesOpen] = useState(false);
  const [isPricingOpen, setIsPricingOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isUsersOpen, setIsUsersOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isRepairsOpen, setIsRepairsOpen] = useState(false);
  const [isCashflowOpen, setIsCashflowOpen] = useState(false);
  const [isRestockOpen, setIsRestockOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  const [scannerConfig, setScannerConfig] = useState<{
    title: string;
    onDetected: (code: string) => void;
  } | null>(null);

  const fetchConfig = useCallback(async () => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("configuracion")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      if (isMissingSchemaError(error)) {
        setMigrationPending(true);
      }
      return;
    }

    setMigrationPending(false);
    if (data) {
      setConfig({
        id: data.id,
        cotizacion_usd: Number(data.cotizacion_usd) || 1200,
        margen_default: Number(data.margen_default) || 35,
        whatsapp_numero:
          typeof data.whatsapp_numero === "string" ? data.whatsapp_numero : null,
        catalogo_publico:
          typeof data.catalogo_publico === "boolean"
            ? data.catalogo_publico
            : true,
        updated_by: data.updated_by,
        updated_at: data.updated_at,
      });
    }
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("productos")
      .select("*")
      .order("updated_at", { ascending: false });

    if (error) {
      setLoadError(
        error.code === "42501"
          ? "Permiso denegado en Supabase (42501). Ejecutá los permisos GRANT de supabase/schema.sql en el SQL Editor de Supabase."
          : `Error al cargar el inventario: ${error.message}`
      );
    } else if (data) {
      setProducts(data as Product[]);
    }
    setLoading(false);
  }, []);

  const fetchLiveRates = useCallback(async () => {
    setLoadingRates(true);
    try {
      const res = await fetch("/api/dolar", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as LiveDollarRates;
        setLiveRates(data);
      }
    } catch {
      // Si falla la consulta externa, se conserva la última cotización mostrada
    } finally {
      setLoadingRates(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
    fetchConfig();
    fetchLiveRates();

    const interval = window.setInterval(() => {
      fetchLiveRates();
    }, 3 * 60 * 1000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        fetchLiveRates();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [fetchProducts, fetchConfig, fetchLiveRates]);

  const insertMovementSafe = async (payload: {
    producto_id: string;
    tipo: MovementType;
    cantidad: number;
    stock_anterior: number;
    stock_nuevo: number;
    motivo: string | null;
  }) => {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from("movimientos_stock").insert({
      ...payload,
      usuario: userName,
    });
    if (error && isMissingSchemaError(error)) {
      await supabase.from("movimientos_stock").insert(payload);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesSearch =
        !q ||
        p.nombre.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        (p.marca && p.marca.toLowerCase().includes(q)) ||
        (p.proveedor && p.proveedor.toLowerCase().includes(q)) ||
        (p.ubicacion && p.ubicacion.toLowerCase().includes(q)) ||
        (p.notas && p.notas.toLowerCase().includes(q));

      const matchesCategory =
        categoryFilter === "Todas" || p.categoria === categoryFilter;
      const matchesCondition =
        conditionFilter === "Todos" || p.estado === conditionFilter;
      const matchesStock =
        stockFilter === "all" ||
        (stockFilter === "low" && p.stock > 0 && p.stock <= p.stock_minimo) ||
        (stockFilter === "out" && p.stock === 0);

      return (
        matchesSearch && matchesCategory && matchesCondition && matchesStock
      );
    });
  }, [products, search, categoryFilter, conditionFilter, stockFilter]);

  const stats = useMemo(() => {
    const totalSkus = products.length;
    const totalUnits = products.reduce((acc, p) => acc + p.stock, 0);
    const totalCostValue = products.reduce(
      (acc, p) => acc + Number(p.precio_costo) * p.stock,
      0
    );
    const totalSaleValue = products.reduce(
      (acc, p) => acc + Number(p.precio_venta) * p.stock,
      0
    );
    const lowStockCount = products.filter(
      (p) => p.stock <= p.stock_minimo
    ).length;

    return {
      totalSkus,
      totalUnits,
      totalCostValue,
      totalSaleValue,
      lowStockCount,
    };
  }, [products]);

  const stripV2ProductFields = (data: ProductFormData) => {
    const {
      moneda: _m,
      precio_costo_usd: _cu,
      precio_venta_usd: _vu,
      ...legacy
    } = data;
    void _m;
    void _cu;
    void _vu;
    return legacy;
  };

  const handleSaveProduct = async (
    data: ProductFormData,
    existingId?: string
  ) => {
    const supabase = getSupabaseClient();
    const payload = migrationPending ? stripV2ProductFields(data) : data;

    if (existingId) {
      let { error } = await supabase
        .from("productos")
        .update(payload)
        .eq("id", existingId);

      if (error && isMissingSchemaError(error)) {
        setMigrationPending(true);
        const retry = await supabase
          .from("productos")
          .update(stripV2ProductFields(data))
          .eq("id", existingId);
        error = retry.error;
      }
      if (error) throw new Error(error.message);
    } else {
      let { data: inserted, error } = await supabase
        .from("productos")
        .insert(payload)
        .select()
        .single();

      if (error && isMissingSchemaError(error)) {
        setMigrationPending(true);
        const retry = await supabase
          .from("productos")
          .insert(stripV2ProductFields(data))
          .select()
          .single();
        inserted = retry.data;
        error = retry.error;
      }
      if (error) throw new Error(error.message);

      if (inserted && inserted.stock > 0) {
        await insertMovementSafe({
          producto_id: inserted.id,
          tipo: "entrada",
          cantidad: inserted.stock,
          stock_anterior: 0,
          stock_nuevo: inserted.stock,
          motivo: "Carga inicial de producto",
        });
      }
    }
    await fetchProducts();
  };

  const handleDeleteProduct = async (product: Product) => {
    const confirmed = window.confirm(
      `¿Seguro que querés eliminar "${product.nombre}" del inventario?`
    );
    if (!confirmed) return;

    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from("productos")
      .delete()
      .eq("id", product.id);
    if (error) {
      setLoadError(`No se pudo eliminar el producto: ${error.message}`);
    } else {
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
    }
  };

  const handleStockAdjust = async (
    product: Product,
    type: MovementType,
    quantity: number,
    reason: string
  ) => {
    const newStock =
      type === "entrada"
        ? product.stock + quantity
        : type === "salida"
        ? product.stock - quantity
        : quantity;

    const supabase = getSupabaseClient();
    const { error: updateErr } = await supabase
      .from("productos")
      .update({ stock: newStock })
      .eq("id", product.id);

    if (updateErr) throw new Error(updateErr.message);

    await insertMovementSafe({
      producto_id: product.id,
      tipo: type,
      cantidad:
        type === "ajuste" ? Math.abs(newStock - product.stock) : quantity,
      stock_anterior: product.stock,
      stock_nuevo: newStock,
      motivo: reason || null,
    });

    await fetchProducts();
  };

  const handleConfirmSale = async (input: SaleInput) => {
    const {
      product,
      cantidad,
      precio_venta_unitario,
      medio_pago,
      cliente,
      notas,
    } = input;

    const newStock = product.stock - cantidad;
    if (newStock < 0) {
      throw new Error("No hay suficiente stock para completar la venta.");
    }

    const costoUnit = Number(product.precio_costo) || 0;
    const totalVenta = cantidad * precio_venta_unitario;
    const gananciaNeta = (precio_venta_unitario - costoUnit) * cantidad;

    const supabase = getSupabaseClient();
    const { error: saleErr } = await supabase.from("ventas").insert({
      producto_id: product.id,
      producto_nombre: product.nombre,
      producto_sku: product.sku,
      cantidad,
      precio_costo_unitario: costoUnit,
      precio_venta_unitario,
      total_venta: totalVenta,
      ganancia_neta: gananciaNeta,
      medio_pago,
      cliente: cliente || null,
      notas: notas || null,
      usuario: userName,
    });

    if (saleErr) {
      if (isMissingSchemaError(saleErr)) {
        setMigrationPending(true);
        throw new Error(
          "Falta ejecutar supabase/migration_v2.sql en Supabase para activar el registro de ventas."
        );
      }
      throw new Error(saleErr.message);
    }

    const { error: stockErr } = await supabase
      .from("productos")
      .update({ stock: newStock })
      .eq("id", product.id);

    if (stockErr) {
      throw new Error(
        `La venta se registró pero falló la actualización de stock: ${stockErr.message}`
      );
    }

    const motivoParts = [`Venta (${medio_pago})`];
    if (cliente) motivoParts.push(`Cliente: ${cliente}`);
    if (notas) motivoParts.push(notas);

    await insertMovementSafe({
      producto_id: product.id,
      tipo: "salida",
      cantidad,
      stock_anterior: product.stock,
      stock_nuevo: newStock,
      motivo: motivoParts.join(" · "),
    });

    await fetchProducts();
  };

  const handleUpdateConfig = async (
    newRate: number,
    newDefaultMargin: number,
    recalcUsdProducts: boolean,
    roundStep: number
  ): Promise<number> => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("configuracion")
      .upsert(
        {
          id: 1,
          cotizacion_usd: newRate,
          margen_default: newDefaultMargin,
          updated_by: userName,
        },
        { onConflict: "id" }
      )
      .select()
      .single();

    if (error) {
      if (isMissingSchemaError(error)) {
        setMigrationPending(true);
        throw new Error(
          "Falta ejecutar supabase/migration_v2.sql en Supabase para guardar la cotización USD."
        );
      }
      throw new Error(error.message);
    }

    if (data) {
      setConfig({
        id: data.id,
        cotizacion_usd: Number(data.cotizacion_usd),
        margen_default: Number(data.margen_default),
        updated_by: data.updated_by,
        updated_at: data.updated_at,
      });
    }

    let updatedCount = 0;
    if (recalcUsdProducts) {
      const usdItems = products.filter((p) => p.moneda === "USD");
      const updates: BulkPriceUpdateItem[] = usdItems.map((p) => {
        const costUsd = Number(p.precio_costo_usd) || 0;
        const saleUsd = Number(p.precio_venta_usd) || 0;
        const nextCost = roundPrice(costUsd * newRate, roundStep);
        const nextSale =
          saleUsd > 0
            ? roundPrice(saleUsd * newRate, roundStep)
            : roundPrice(
                nextCost * (1 + Math.max(0, newDefaultMargin) / 100),
                roundStep
              );
        return {
          id: p.id,
          precio_costo: nextCost,
          precio_venta: nextSale,
          precio_costo_usd: costUsd,
          precio_venta_usd: saleUsd > 0 ? saleUsd : null,
        };
      });

      if (updates.length > 0) {
        await handleBulkUpdatePrices(updates);
        updatedCount = updates.length;
      }
    }

    return updatedCount;
  };

  const handleBulkUpdatePrices = async (updates: BulkPriceUpdateItem[]) => {
    const supabase = getSupabaseClient();
    const chunkSize = 10;

    for (let i = 0; i < updates.length; i += chunkSize) {
      const chunk = updates.slice(i, i + chunkSize);
      const results = await Promise.all(
        chunk.map((u) => {
          const payload = migrationPending
            ? {
                precio_costo: u.precio_costo,
                precio_venta: u.precio_venta,
              }
            : {
                precio_costo: u.precio_costo,
                precio_venta: u.precio_venta,
                precio_costo_usd: u.precio_costo_usd,
                precio_venta_usd: u.precio_venta_usd,
              };
          return supabase.from("productos").update(payload).eq("id", u.id);
        })
      );

      const failed = results.find((r) => r.error);
      if (failed?.error) {
        throw new Error(failed.error.message);
      }
    }

    await fetchProducts();
  };

  const handleImportProducts = async (
    rows: ProductFormData[]
  ): Promise<{ created: number; updated: number }> => {
    const supabase = getSupabaseClient();
    const existingSkuMap = new Map<string, string>();
    for (const p of products) {
      if (p.sku?.trim()) {
        existingSkuMap.set(p.sku.trim().toLowerCase(), p.id);
      }
    }

    let created = 0;
    let updated = 0;

    const withSku = rows.filter((r) => Boolean(r.sku?.trim()));
    const withoutSku = rows.filter((r) => !r.sku?.trim());

    for (const row of withSku) {
      const skuKey = row.sku!.trim().toLowerCase();
      const existingId = existingSkuMap.get(skuKey);
      const payload = migrationPending ? stripV2ProductFields(row) : row;

      if (existingId) {
        const { error } = await supabase
          .from("productos")
          .update(payload)
          .eq("id", existingId);
        if (error) throw new Error(`Error al actualizar ${row.sku}: ${error.message}`);
        updated++;
      } else {
        const { error } = await supabase.from("productos").insert(payload);
        if (error) throw new Error(`Error al crear ${row.sku}: ${error.message}`);
        created++;
      }
    }

    if (withoutSku.length > 0) {
      const payloads = withoutSku.map((r) =>
        migrationPending ? stripV2ProductFields(r) : r
      );
      const { error } = await supabase.from("productos").insert(payloads);
      if (error) throw new Error(error.message);
      created += withoutSku.length;
    }

    await fetchProducts();
    return { created, updated };
  };

  const handleExportCSV = () => {
    const headers = isAdmin
      ? [
          "SKU",
          "Nombre",
          "Marca",
          "Categoría",
          "Estado",
          "Stock",
          "Stock Mínimo",
          "Moneda",
          "Precio Costo",
          "Precio Venta",
          "Costo USD",
          "Venta USD",
          "Proveedor",
          "Ubicación",
          "Notas",
        ]
      : [
          "SKU",
          "Nombre",
          "Marca",
          "Categoría",
          "Estado",
          "Stock",
          "Precio Venta",
          "Ubicación",
          "Notas",
        ];

    const rows = filteredProducts.map((p) =>
      isAdmin
        ? [
            p.sku || "",
            p.nombre,
            p.marca || "",
            p.categoria,
            p.estado,
            p.stock,
            p.stock_minimo,
            p.moneda || "ARS",
            p.precio_costo,
            p.precio_venta,
            p.precio_costo_usd ?? "",
            p.precio_venta_usd ?? "",
            p.proveedor || "",
            p.ubicacion || "",
            p.notas || "",
          ]
        : [
            p.sku || "",
            p.nombre,
            p.marca || "",
            p.categoria,
            p.estado,
            p.stock,
            p.precio_venta,
            p.ubicacion || "",
            p.notas || "",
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
    link.download = `inventario-genesis-informatica-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();
    await supabase.auth.signOut();
  };

  const cartTotalUnits = useMemo(
    () => cartItems.reduce((acc, i) => acc + i.cantidad, 0),
    [cartItems]
  );

  const handleAddToCart = (product: Product) => {
    if (product.stock <= 0) return;
    setCartItems((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          product,
          cantidad: Math.min(product.stock, next[idx].cantidad + 1),
        };
        return next;
      }
      return [
        ...prev,
        {
          product,
          cantidad: 1,
          precio_unitario: Number(product.precio_venta) || 0,
        },
      ];
    });
  };

  const handleUpdateCartItem = (
    productId: string,
    patch: { cantidad?: number; precio_unitario?: number }
  ) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, ...patch } : item
      )
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCartItems((prev) => prev.filter((i) => i.product.id !== productId));
  };

  const handleConfirmCartCheckout = async (payload: CartCheckoutPayload) => {
    const { items, adjustmentPercent, medioPago, cliente, notas } = payload;
    const factor = 1 + adjustmentPercent / 100;
    const supabase = getSupabaseClient();

    for (const item of items) {
      const { product, cantidad, precio_unitario } = item;
      const adjustedUnitPrice = Math.max(
        0,
        Math.round(precio_unitario * factor)
      );
      const costoUnit = Number(product.precio_costo) || 0;
      const totalVenta = cantidad * adjustedUnitPrice;
      const gananciaNeta = (adjustedUnitPrice - costoUnit) * cantidad;

      const noteParts: string[] = [];
      if (adjustmentPercent !== 0) {
        noteParts.push(
          `${adjustmentPercent < 0 ? "Desc." : "Rec."} ${
            adjustmentPercent > 0 ? "+" : ""
          }${adjustmentPercent}%`
        );
      }
      if (notas) noteParts.push(notas);

      const { error: saleErr } = await supabase.from("ventas").insert({
        producto_id: product.id,
        producto_nombre: product.nombre,
        producto_sku: product.sku,
        cantidad,
        precio_costo_unitario: costoUnit,
        precio_venta_unitario: adjustedUnitPrice,
        total_venta: totalVenta,
        ganancia_neta: gananciaNeta,
        medio_pago: medioPago,
        cliente: cliente || null,
        notas: noteParts.join(" · ") || null,
        usuario: userName,
      });

      if (saleErr) {
        if (isMissingSchemaError(saleErr)) {
          setMigrationPending(true);
          throw new Error(
            "Falta ejecutar supabase/migration_v2.sql en Supabase para registrar ventas."
          );
        }
        throw new Error(saleErr.message);
      }

      const nextStock = Math.max(0, product.stock - cantidad);
      const { error: stockErr } = await supabase
        .from("productos")
        .update({ stock: nextStock })
        .eq("id", product.id);
      if (stockErr) {
        throw new Error(stockErr.message);
      }

      const motivoParts = [`Venta carrito (${medioPago})`];
      if (cliente) motivoParts.push(`Cliente: ${cliente}`);
      await insertMovementSafe({
        producto_id: product.id,
        tipo: "salida",
        cantidad,
        stock_anterior: product.stock,
        stock_nuevo: nextStock,
        motivo: motivoParts.join(" · "),
      });
    }

    await fetchProducts();
  };

  const handleUpdateStoreSettings = async (settings: {
    whatsapp_numero: string | null;
    catalogo_publico: boolean;
  }) => {
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from("configuracion")
      .update({
        whatsapp_numero: settings.whatsapp_numero,
        catalogo_publico: settings.catalogo_publico,
        updated_by: userName,
      })
      .eq("id", 1);

    if (error) {
      if (isMissingSchemaError(error)) {
        throw new Error(
          "Falta ejecutar supabase/migration_v3.sql en Supabase para guardar la configuración del catálogo y WhatsApp."
        );
      }
      throw new Error(error.message);
    }

    setConfig((prev) => ({
      ...prev,
      whatsapp_numero: settings.whatsapp_numero,
      catalogo_publico: settings.catalogo_publico,
    }));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          {/* Fila principal */}
          <div className="h-14 sm:h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="sm:hidden w-9 h-9 rounded-xl overflow-hidden border border-sky-500/30 bg-black shadow-md shadow-sky-500/10 shrink-0">
                <img
                  src="/logo-icon.jpg"
                  alt="Génesis Informática"
                  className="w-full h-full object-cover select-none"
                />
              </div>
              <h1 className="sm:hidden text-sm font-bold tracking-tight text-white leading-tight truncate">
                Génesis Informática
              </h1>

              <img
                src="/logo-horizontal.jpg"
                alt="Génesis Informática"
                className="hidden sm:block h-11 w-auto object-contain mix-blend-screen select-none shrink-0"
              />
            </div>

            {/* Acciones desktop / tablet */}
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <div className="hidden lg:flex items-center gap-1.5 mr-1 text-xs text-slate-400">
                <span>{userName}</span>
                {!isAdmin && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-medium text-amber-300">
                    Vendedor
                  </span>
                )}
              </div>

              {isAdmin && (
                <button
                  onClick={() => setIsPricingOpen(true)}
                  title="Cotización USD, ajuste masivo y catálogo público"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-xs font-medium text-emerald-300 transition-colors whitespace-nowrap"
                >
                  <span className="text-[10px] font-bold tracking-wide text-emerald-400/80">
                    USD
                  </span>
                  <span className="font-mono">
                    {formatCurrency(config.cotizacion_usd)}
                  </span>
                </button>
              )}

              <button
                onClick={() => setIsCartOpen(true)}
                title="Carrito multi-producto y presupuestos"
                className={`relative inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                  cartTotalUnits > 0
                    ? "bg-sky-500/15 hover:bg-sky-500/25 border-sky-500/40 text-sky-200"
                    : "bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-200"
                }`}
              >
                <ShoppingBag className="w-4 h-4 text-sky-400" />
                <span className="hidden xl:inline">Carrito</span>
                {cartTotalUnits > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-sky-500 text-slate-950 text-[10px] font-bold leading-none">
                    {cartTotalUnits}
                  </span>
                )}
              </button>

              <button
                onClick={() => setIsSalesOpen(true)}
                title="Ventas y reporte de ganancias"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
              >
                <Receipt className="w-4 h-4 text-emerald-400" />
                <span className="hidden xl:inline">Ventas</span>
              </button>

              <button
                onClick={() => setIsRepairsOpen(true)}
                title="Servicio Técnico y Reparaciones"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
              >
                <Wrench className="w-4 h-4 text-amber-400" />
                <span className="hidden xl:inline">Taller</span>
              </button>

              {isAdmin && (
                <button
                  onClick={() => setIsCashflowOpen(true)}
                  title="Caja, gastos y resultado neto real"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
                >
                  <Wallet className="w-4 h-4 text-emerald-400" />
                  <span className="hidden xl:inline">Caja</span>
                </button>
              )}

              <button
                onClick={() => setIsMovementsOpen(true)}
                title="Historial de movimientos de stock"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
              >
                <History className="w-4 h-4 text-sky-400" />
                <span className="hidden xl:inline">Historial</span>
              </button>

              {isAdmin && (
                <button
                  onClick={() => setIsUsersOpen(true)}
                  title="Gestión de usuarios y roles"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
                >
                  <Users className="w-4 h-4 text-violet-400" />
                  <span className="hidden xl:inline">Usuarios</span>
                </button>
              )}

              <a
                href="/catalogo"
                target="_blank"
                rel="noopener noreferrer"
                title="Abrir catálogo público"
                className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-sky-400 hover:text-sky-300 transition-colors"
              >
                <Store className="w-4 h-4" />
              </a>

              <button
                onClick={handleSignOut}
                title="Cerrar sesión"
                className="p-2 rounded-xl bg-slate-900 hover:bg-red-500/15 border border-slate-800 hover:border-red-500/30 text-slate-400 hover:text-red-300 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

            {/* Usuario + Salir en móvil */}
            <div className="flex sm:hidden items-center gap-2 shrink-0">
              <span className="text-[11px] text-slate-400 max-w-[90px] truncate">
                {userName}
              </span>
              <button
                onClick={handleSignOut}
                title="Cerrar sesión"
                className="p-2 rounded-xl bg-slate-900 hover:bg-red-500/15 border border-slate-800 hover:border-red-500/30 text-slate-400 hover:text-red-300 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Barra de accesos rápidos exclusiva para celular */}
          <div className="sm:hidden flex items-center gap-2 pb-2.5 pt-1 border-t border-slate-800/60 overflow-x-auto">
            {isAdmin && (
              <button
                onClick={() => setIsPricingOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-500/10 active:bg-emerald-500/20 border border-emerald-500/30 text-xs font-medium text-emerald-300 whitespace-nowrap shrink-0"
              >
                <span className="text-[10px] font-bold text-emerald-400/80">
                  USD
                </span>
                <span className="font-mono">
                  {formatCurrency(config.cotizacion_usd)}
                </span>
              </button>
            )}

            <button
              onClick={() => setIsCartOpen(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 ${
                cartTotalUnits > 0
                  ? "bg-sky-500/15 border-sky-500/40 text-sky-200"
                  : "bg-slate-900 active:bg-slate-800 border-slate-800 text-slate-200"
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 text-sky-400" />
              Carrito
              {cartTotalUnits > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-sky-500 text-slate-950 text-[10px] font-bold leading-none">
                  {cartTotalUnits}
                </span>
              )}
            </button>

            <button
              onClick={() => setIsSalesOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 active:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
            >
              <Receipt className="w-3.5 h-3.5 text-emerald-400" />
              Ventas
            </button>

            <button
              onClick={() => setIsRepairsOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 active:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
            >
              <Wrench className="w-3.5 h-3.5 text-amber-400" />
              Taller
            </button>

            {isAdmin && (
              <button
                onClick={() => setIsCashflowOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 active:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
              >
                <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                Caja
              </button>
            )}

            <button
              onClick={() => setIsMovementsOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 active:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
            >
              <History className="w-3.5 h-3.5 text-sky-400" />
              Historial
            </button>

            {isAdmin && (
              <button
                onClick={() => setIsUsersOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 active:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
              >
                <Users className="w-3.5 h-3.5 text-violet-400" />
                Usuarios
              </button>
            )}

            <a
              href="/catalogo"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 active:bg-slate-800 border border-slate-800 text-xs font-medium text-sky-300 whitespace-nowrap shrink-0"
            >
              <Store className="w-3.5 h-3.5" />
              Catálogo
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {migrationPending && isAdmin && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
            <div className="flex items-start gap-2.5">
              <Database className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong>Actualización de base de datos pendiente:</strong>{" "}
                ejecutá{" "}
                <code className="px-1.5 py-0.5 rounded bg-slate-950 text-amber-300">
                  supabase/migration_v2.sql
                </code>{" "}
                en el SQL Editor de Supabase para habilitar cotización USD,
                registro de ventas, fotos en Storage y auditoría por usuario.
              </span>
            </div>
            <button
              onClick={fetchConfig}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/30 text-xs font-medium text-amber-100 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Verificar
            </button>
          </div>
        )}

        {loadError && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-200 text-sm">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <span>{loadError}</span>
            </div>
            <button
              onClick={fetchProducts}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-xs font-medium text-red-100 transition-colors shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reintentar
            </button>
          </div>
        )}

        {/* Live Dollar Ticker (Solo informativo, no modifica precios) */}
        <section className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-slate-900/70 border border-slate-800">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            <div className="inline-flex items-center gap-2 text-slate-300 font-medium">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              <span>Dólar en vivo</span>
            </div>

            {liveRates ? (
              <>
                {liveRates.oficial && (
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30 text-[11px] font-semibold text-sky-300">
                      Oficial
                    </span>
                    <span className="text-slate-400 font-mono">
                      C:{" "}
                      <strong className="text-slate-200">
                        {liveRates.oficial.compra != null
                          ? formatCurrency(liveRates.oficial.compra)
                          : "—"}
                      </strong>
                    </span>
                    <span className="text-slate-600">/</span>
                    <span className="text-slate-400 font-mono">
                      V:{" "}
                      <strong className="text-white">
                        {liveRates.oficial.venta != null
                          ? formatCurrency(liveRates.oficial.venta)
                          : "—"}
                      </strong>
                    </span>
                  </div>
                )}

                {liveRates.blue && (
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-semibold text-emerald-300">
                      Blue
                    </span>
                    <span className="text-slate-400 font-mono">
                      C:{" "}
                      <strong className="text-slate-200">
                        {liveRates.blue.compra != null
                          ? formatCurrency(liveRates.blue.compra)
                          : "—"}
                      </strong>
                    </span>
                    <span className="text-slate-600">/</span>
                    <span className="text-slate-400 font-mono">
                      V:{" "}
                      <strong className="text-emerald-300">
                        {liveRates.blue.venta != null
                          ? formatCurrency(liveRates.blue.venta)
                          : "—"}
                      </strong>
                    </span>
                  </div>
                )}
              </>
            ) : (
              <span className="text-slate-500">
                {loadingRates
                  ? "Consultando cotizaciones..."
                  : "Cotizaciones no disponibles"}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-500 ml-auto">
            {liveRates?.fetchedAt && (
              <span>
                Actualizado{" "}
                {new Intl.DateTimeFormat("es-AR", {
                  hour: "2-digit",
                  minute: "2-digit",
                }).format(new Date(liveRates.fetchedAt))}
              </span>
            )}
            <button
              type="button"
              onClick={fetchLiveRates}
              disabled={loadingRates}
              title="Actualizar cotización ahora"
              className="p-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition-colors disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingRates ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </section>

        {/* KPI Cards */}
        <section
          className={`grid grid-cols-2 gap-4 ${
            isAdmin ? "lg:grid-cols-4" : "lg:grid-cols-3"
          }`}
        >
          <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
            <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
              <span>Productos / Unidades</span>
              <Boxes className="w-4 h-4 text-sky-400" />
            </div>
            <p className="text-2xl font-bold text-white">{stats.totalSkus}</p>
            <p className="text-xs text-slate-400 mt-1">
              {stats.totalUnits} unidades en stock
            </p>
          </div>

          {isAdmin && (
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
              <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
                <span>Capital en Costo</span>
                <DollarSign className="w-4 h-4 text-slate-400" />
              </div>
              <p className="text-xl sm:text-2xl font-bold text-white truncate">
                {formatCurrency(stats.totalCostValue)}
              </p>
              <p className="text-xs text-slate-400 mt-1">Inversión actual</p>
            </div>
          )}

          <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
            <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
              <span>Valor de Venta</span>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-emerald-400 truncate">
              {formatCurrency(stats.totalSaleValue)}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {isAdmin
                ? `Ganancia est. ${formatCurrency(
                    stats.totalSaleValue - stats.totalCostValue
                  )}`
                : "Stock valorizado a venta"}
            </p>
          </div>

          <div
            onClick={() =>
              setStockFilter(stockFilter === "low" ? "all" : "low")
            }
            className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 hover:border-amber-500/40 cursor-pointer transition-colors"
          >
            <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
              <span>Alertas de Stock</span>
              <AlertTriangle className="w-4 h-4 text-amber-400" />
            </div>
            <div className="flex items-end justify-between gap-2">
              <div>
                <p
                  className={`text-2xl font-bold ${
                    stats.lowStockCount > 0 ? "text-amber-400" : "text-white"
                  }`}
                >
                  {stats.lowStockCount}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Bajo mínimo o sin stock
                </p>
              </div>
              {isAdmin && stats.lowStockCount > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsRestockOpen(true);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-[11px] font-semibold text-amber-300 shrink-0 transition-colors"
                >
                  Reponer
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Controls & Filters */}
        <section className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex flex-col sm:flex-row flex-1 gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="inventory-search"
                name="inventory-search"
                aria-label="Buscar productos"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nombre, SKU, marca, ubicación..."
                className="w-full pl-10 pr-11 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
              />
              <button
                type="button"
                title="Escanear código de barras con cámara"
                onClick={() =>
                  setScannerConfig({
                    title: "Buscar producto por código de barras",
                    onDetected: (code) => {
                      setSearch(code);
                      setCategoryFilter("Todas");
                      setConditionFilter("Todos");
                      setStockFilter("all");
                    },
                  })
                }
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-sky-400 hover:bg-slate-800 transition-colors"
              >
                <ScanBarcode className="w-4 h-4" />
              </button>
            </div>

            <select
              id="filter-category"
              name="filter-category"
              aria-label="Filtrar por categoría"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-sky-500"
            >
              <option value="Todas">Todas las categorías</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              id="filter-condition"
              name="filter-condition"
              aria-label="Filtrar por estado"
              value={conditionFilter}
              onChange={(e) => setConditionFilter(e.target.value)}
              className="px-3 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-sky-500"
            >
              <option value="Todos">Todos los estados</option>
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              id="filter-stock"
              name="filter-stock"
              aria-label="Filtrar por nivel de stock"
              value={stockFilter}
              onChange={(e) =>
                setStockFilter(e.target.value as "all" | "low" | "out")
              }
              className="px-3 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-sky-500"
            >
              <option value="all">Todo el stock</option>
              <option value="low">Stock bajo</option>
              <option value="out">Sin stock (0)</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchProducts}
              title="Actualizar"
              className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 transition-colors"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>

            <button
              onClick={handleExportCSV}
              title="Exportar inventario a CSV"
              className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-emerald-400 transition-colors"
            >
              <Download className="w-4 h-4" />
            </button>

            {isAdmin && (
              <button
                onClick={() => setIsRestockOpen(true)}
                title="Lista de reposición por proveedor"
                className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-amber-400 transition-colors"
              >
                <ClipboardList className="w-4 h-4" />
              </button>
            )}

            {isAdmin && (
              <button
                onClick={() => setIsImportOpen(true)}
                title="Importar productos desde CSV / Excel"
                className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-sky-400 transition-colors"
              >
                <Upload className="w-4 h-4" />
              </button>
            )}

            {isAdmin && (
              <button
                onClick={() => {
                  setEditingProduct(null);
                  setIsProductModalOpen(true);
                }}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                Nuevo producto
              </button>
            )}
          </div>
        </section>

        {/* Inventory Table */}
        <section className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden">
          {loading ? (
            <div className="py-16 text-center text-slate-400 text-sm">
              Cargando inventario...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-16 px-4 text-center">
              <Package className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <p className="text-slate-300 font-medium">
                No se encontraron productos
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Probá limpiando los filtros o cargá un producto nuevo.
              </p>
            </div>
          ) : (
            <>
              {/* Vista de tarjetas optimizada para celular */}
              <div className="md:hidden divide-y divide-slate-800/80">
                {filteredProducts.map((p) => {
                  const isOut = p.stock === 0;
                  const isLow = p.stock > 0 && p.stock <= p.stock_minimo;
                  const margin = calcMarginPercent(
                    Number(p.precio_costo),
                    Number(p.precio_venta)
                  );

                  return (
                    <div key={p.id} className="p-4 space-y-3">
                      <div className="flex items-start gap-3">
                        {p.imagen_url ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewImage({
                                url: p.imagen_url!,
                                name: p.nombre,
                              })
                            }
                            className="w-14 h-14 rounded-xl overflow-hidden border border-slate-800 bg-slate-950 shrink-0"
                          >
                            <img
                              src={p.imagen_url}
                              alt={p.nombre}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ) : (
                          <div className="w-14 h-14 rounded-xl border border-slate-800 bg-slate-950/70 flex items-center justify-center shrink-0">
                            <ImageIcon className="w-5 h-5 text-slate-700" />
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm font-semibold text-white leading-snug">
                            {p.nombre}
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-medium ${
                                p.estado === "Nuevo"
                                  ? "bg-sky-500/15 text-sky-300"
                                  : p.estado === "Usado"
                                  ? "bg-amber-500/15 text-amber-300"
                                  : "bg-purple-500/15 text-purple-300"
                              }`}
                            >
                              {p.estado}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {p.categoria}
                            </span>
                            {p.marca && (
                              <span className="text-[11px] text-slate-500">
                                · {p.marca}
                              </span>
                            )}
                          </div>
                          {(p.sku || p.ubicacion) && (
                            <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                              {p.sku && (
                                <span className="font-mono">{p.sku}</span>
                              )}
                              {p.sku && p.ubicacion ? " · " : ""}
                              {p.ubicacion}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-end justify-between gap-2 bg-slate-950/60 border border-slate-800/80 rounded-xl px-3 py-2.5">
                        <div>
                          <div className="text-lg font-bold text-white font-mono leading-tight">
                            {formatCurrency(Number(p.precio_venta))}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            {p.moneda === "USD" &&
                              p.precio_venta_usd != null && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-[10px] font-mono text-emerald-300">
                                  {formatUsd(Number(p.precio_venta_usd))}
                                </span>
                              )}
                            {isAdmin && (
                              <span className="text-[11px] text-slate-400 font-mono">
                                Costo {formatCurrency(Number(p.precio_costo))}{" "}
                                <span className="text-emerald-400">
                                  (+{margin}%)
                                </span>
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          {isAdmin ? (
                            <button
                              onClick={() => setAdjustingProduct(p)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                                isOut
                                  ? "bg-red-500/15 border-red-500/40 text-red-300"
                                  : isLow
                                  ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                                  : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                              }`}
                            >
                              Stock: {p.stock}
                              <ArrowUpDown className="w-3 h-3 opacity-70" />
                            </button>
                          ) : (
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                                isOut
                                  ? "bg-red-500/15 border-red-500/40 text-red-300"
                                  : isLow
                                  ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                                  : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                              }`}
                            >
                              Stock: {p.stock}
                            </span>
                          )}
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            Mín: {p.stock_minimo}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setSellingProduct(p)}
                          disabled={isOut}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-emerald-500/15 active:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-semibold text-xs disabled:opacity-35"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                          Vender
                        </button>
                        <button
                          onClick={() => handleAddToCart(p)}
                          disabled={isOut}
                          title="Sumar al carrito"
                          className="inline-flex items-center justify-center gap-1 py-2 px-2.5 rounded-xl bg-sky-500/15 active:bg-sky-500/25 border border-sky-500/30 text-sky-300 font-medium text-xs disabled:opacity-35"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          +
                        </button>
                        <button
                          onClick={() => setSharingProduct(p)}
                          title="Compartir WhatsApp / IG"
                          className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-sky-400"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              onClick={() => {
                                setEditingProduct(p);
                                setIsProductModalOpen(true);
                              }}
                              title="Editar"
                              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteProduct(p)}
                              title="Eliminar"
                              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-red-400"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Vista de tabla para tablet y escritorio */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/90 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-3.5 px-4">Producto</th>
                    <th className="py-3.5 px-4">Categoría / Estado</th>
                    <th className="py-3.5 px-4 text-center">Stock</th>
                    {isAdmin && (
                      <th className="py-3.5 px-4 text-right">Costo</th>
                    )}
                    <th className="py-3.5 px-4 text-right">Precio Venta</th>
                    <th className="py-3.5 px-4">Ubicación</th>
                    <th className="py-3.5 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {filteredProducts.map((p) => {
                    const isOut = p.stock === 0;
                    const isLow = p.stock > 0 && p.stock <= p.stock_minimo;
                    const margin = calcMarginPercent(
                      Number(p.precio_costo),
                      Number(p.precio_venta)
                    );

                    return (
                      <tr
                        key={p.id}
                        className="hover:bg-slate-800/35 transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            {p.imagen_url ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewImage({
                                    url: p.imagen_url!,
                                    name: p.nombre,
                                  })
                                }
                                title="Ver foto"
                                className="w-10 h-10 rounded-lg overflow-hidden border border-slate-800 bg-slate-950 shrink-0 hover:border-sky-500/60 transition-colors"
                              >
                                <img
                                  src={p.imagen_url}
                                  alt={p.nombre}
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            ) : (
                              <div className="hidden sm:flex w-10 h-10 rounded-lg border border-slate-800/70 bg-slate-950/60 items-center justify-center shrink-0">
                                <ImageIcon className="w-4 h-4 text-slate-700" />
                              </div>
                            )}

                            <div className="min-w-0">
                              <div className="font-medium text-white">
                                {p.nombre}
                              </div>
                              <div className="text-xs text-slate-400 flex flex-wrap gap-x-2 mt-0.5">
                                {p.sku && (
                                  <span className="font-mono text-slate-500">
                                    {p.sku}
                                  </span>
                                )}
                                {p.marca && <span>• {p.marca}</span>}
                                {isAdmin && p.proveedor && (
                                  <span className="text-slate-500">
                                    • Prov: {p.proveedor}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="text-xs text-slate-200">
                            {p.categoria}
                          </div>
                          <span
                            className={`inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-medium ${
                              p.estado === "Nuevo"
                                ? "bg-sky-500/15 text-sky-300"
                                : p.estado === "Usado"
                                ? "bg-amber-500/15 text-amber-300"
                                : "bg-purple-500/15 text-purple-300"
                            }`}
                          >
                            {p.estado}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-center">
                          {isAdmin ? (
                            <button
                              onClick={() => setAdjustingProduct(p)}
                              title="Ajustar stock (entrada / salida / ajuste)"
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                                isOut
                                  ? "bg-red-500/15 border-red-500/40 text-red-300"
                                  : isLow
                                  ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                                  : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                              }`}
                            >
                              <span>{p.stock}</span>
                              <ArrowUpDown className="w-3 h-3 opacity-70" />
                            </button>
                          ) : (
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                                isOut
                                  ? "bg-red-500/15 border-red-500/40 text-red-300"
                                  : isLow
                                  ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                                  : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                              }`}
                            >
                              {p.stock}
                            </span>
                          )}
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            Mín: {p.stock_minimo}
                          </div>
                        </td>

                        {isAdmin && (
                          <td className="py-3.5 px-4 text-right text-slate-400 font-mono text-xs">
                            <div>{formatCurrency(Number(p.precio_costo))}</div>
                            {p.moneda === "USD" &&
                              p.precio_costo_usd != null && (
                                <div className="text-[10px] text-emerald-400/80">
                                  {formatUsd(Number(p.precio_costo_usd))}
                                </div>
                              )}
                          </td>
                        )}

                        <td className="py-3.5 px-4 text-right">
                          <div className="font-semibold text-white font-mono">
                            {formatCurrency(Number(p.precio_venta))}
                          </div>
                          <div className="flex items-center justify-end gap-1.5 mt-0.5">
                            {p.moneda === "USD" &&
                              p.precio_venta_usd != null && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-[10px] font-mono text-emerald-300">
                                  {formatUsd(Number(p.precio_venta_usd))}
                                </span>
                              )}
                            {isAdmin && (
                              <span className="text-[10px] text-emerald-400">
                                +{margin}%
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-xs text-slate-400">
                          {p.ubicacion || "—"}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => setSellingProduct(p)}
                              disabled={isOut}
                              title={
                                isOut
                                  ? "Sin stock disponible"
                                  : "Venta rápida (1 producto)"
                              }
                              className="p-2 rounded-lg text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                            >
                              <ShoppingCart className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleAddToCart(p)}
                              disabled={isOut}
                              title={
                                isOut
                                  ? "Sin stock disponible"
                                  : "Sumar al carrito / presupuesto"
                              }
                              className="p-2 rounded-lg text-sky-400 hover:text-sky-300 hover:bg-sky-500/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                            >
                              <ShoppingBag className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setSharingProduct(p)}
                              title="Compartir por WhatsApp / IG"
                              className="p-2 rounded-lg text-slate-300 hover:text-sky-300 hover:bg-sky-500/10 transition-colors"
                            >
                              <Share2 className="w-4 h-4" />
                            </button>
                            {isAdmin && (
                              <>
                                <button
                                  onClick={() => {
                                    setEditingProduct(p);
                                    setIsProductModalOpen(true);
                                  }}
                                  title="Editar"
                                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteProduct(p)}
                                  title="Eliminar"
                                  className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </>
          )}
        </section>
      </main>

      {/* Photo zoom preview */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-lg w-full bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <p className="text-sm font-medium text-white truncate">
                {previewImage.name}
              </p>
              <button
                onClick={() => setPreviewImage(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[75vh]">
              <img
                src={previewImage.url}
                alt={previewImage.name}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {isAdmin && (
        <ProductModal
          isOpen={isProductModalOpen}
          onClose={() => setIsProductModalOpen(false)}
          onSave={handleSaveProduct}
          product={editingProduct}
          usdRate={config.cotizacion_usd}
          defaultMargin={config.margen_default}
          onRequestScanSku={(onResult) =>
            setScannerConfig({
              title: "Escanear SKU del producto",
              onDetected: onResult,
            })
          }
        />
      )}

      {isAdmin && (
        <StockAdjustModal
          product={adjustingProduct}
          onClose={() => setAdjustingProduct(null)}
          onConfirm={handleStockAdjust}
        />
      )}

      <SaleModal
        product={sellingProduct}
        isAdmin={isAdmin}
        onClose={() => setSellingProduct(null)}
        onConfirmSale={handleConfirmSale}
      />

      <SalesModal
        isOpen={isSalesOpen}
        isAdmin={isAdmin}
        userName={userName}
        onClose={() => setIsSalesOpen(false)}
        onStockChanged={fetchProducts}
      />

      <ShareProductModal
        product={sharingProduct}
        onClose={() => setSharingProduct(null)}
      />

      <MovementsModal
        isOpen={isMovementsOpen}
        onClose={() => setIsMovementsOpen(false)}
      />

      {isAdmin && (
        <PricingModal
          isOpen={isPricingOpen}
          onClose={() => setIsPricingOpen(false)}
          config={config}
          liveRates={liveRates}
          products={products}
          onUpdateConfig={handleUpdateConfig}
          onBulkUpdatePrices={handleBulkUpdatePrices}
          onUpdateStoreSettings={handleUpdateStoreSettings}
        />
      )}

      <CartModal
        isOpen={isCartOpen}
        isAdmin={isAdmin}
        userName={userName}
        products={products}
        items={cartItems}
        onClose={() => setIsCartOpen(false)}
        onAddItem={handleAddToCart}
        onUpdateItem={handleUpdateCartItem}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCartItems([])}
        onConfirmCheckout={handleConfirmCartCheckout}
      />

      <RepairsModal
        isOpen={isRepairsOpen}
        isAdmin={isAdmin}
        userName={userName}
        products={products}
        onClose={() => setIsRepairsOpen(false)}
        onStockChanged={fetchProducts}
      />

      {isAdmin && (
        <CashflowModal
          isOpen={isCashflowOpen}
          userName={userName}
          onClose={() => setIsCashflowOpen(false)}
        />
      )}

      {isAdmin && (
        <RestockModal
          isOpen={isRestockOpen}
          products={products}
          onClose={() => setIsRestockOpen(false)}
        />
      )}

      {isAdmin && (
        <ImportModal
          isOpen={isImportOpen}
          usdRate={config.cotizacion_usd}
          existingProducts={products}
          onClose={() => setIsImportOpen(false)}
          onImport={handleImportProducts}
        />
      )}

      {isAdmin && (
        <UsersModal
          isOpen={isUsersOpen}
          onClose={() => setIsUsersOpen(false)}
        />
      )}

      <BarcodeScannerModal
        isOpen={Boolean(scannerConfig)}
        title={scannerConfig?.title}
        onClose={() => setScannerConfig(null)}
        onDetected={(code) => scannerConfig?.onDetected(code)}
      />
    </div>
  );
}
