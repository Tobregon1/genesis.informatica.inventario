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
  History,
  LogOut,
  Instagram,
  RefreshCw,
  Boxes,
  Users,
} from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import {
  Product,
  ProductFormData,
  MovementType,
  CATEGORIES,
  CONDITIONS,
} from "@/types/inventory";
import { formatCurrency, calcMarginPercent } from "@/utils/format";
import ProductModal from "./ProductModal";
import StockAdjustModal from "./StockAdjustModal";
import MovementsModal from "./MovementsModal";
import UsersModal from "./UsersModal";

interface InventoryAppProps {
  userName: string;
}

export default function InventoryApp({ userName }: InventoryAppProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Todas");
  const [conditionFilter, setConditionFilter] = useState("Todos");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "out">("all");

  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null);
  const [isMovementsOpen, setIsMovementsOpen] = useState(false);
  const [isUsersOpen, setIsUsersOpen] = useState(false);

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

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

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

  const handleSaveProduct = async (
    data: ProductFormData,
    existingId?: string
  ) => {
    const supabase = getSupabaseClient();
    if (existingId) {
      const { error } = await supabase
        .from("productos")
        .update(data)
        .eq("id", existingId);
      if (error) throw new Error(error.message);
    } else {
      const { data: inserted, error } = await supabase
        .from("productos")
        .insert(data)
        .select()
        .single();
      if (error) throw new Error(error.message);

      if (inserted && inserted.stock > 0) {
        await supabase.from("movimientos_stock").insert({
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

    await supabase.from("movimientos_stock").insert({
      producto_id: product.id,
      tipo: type,
      cantidad: type === "ajuste" ? Math.abs(newStock - product.stock) : quantity,
      stock_anterior: product.stock,
      stock_nuevo: newStock,
      motivo: reason || null,
    });

    await fetchProducts();
  };

  const handleExportCSV = () => {
    const headers = [
      "SKU",
      "Nombre",
      "Marca",
      "Categoría",
      "Estado",
      "Stock",
      "Stock Mínimo",
      "Precio Costo",
      "Precio Venta",
      "Proveedor",
      "Ubicación",
      "Notas",
    ];

    const rows = filteredProducts.map((p) => [
      p.sku || "",
      p.nombre,
      p.marca || "",
      p.categoria,
      p.estado,
      p.stock,
      p.stock_minimo,
      p.precio_costo,
      p.precio_venta,
      p.proveedor || "",
      p.ubicacion || "",
      p.notas || "",
    ]);

    const csvContent = [headers, ...rows]
      .map((row) =>
        row
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(",")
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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-slate-950/85 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="sm:hidden w-10 h-10 rounded-xl overflow-hidden border border-sky-500/30 bg-black shadow-md shadow-sky-500/10 shrink-0">
              <img
                src="/logo-icon.jpg"
                alt="Génesis Informática"
                className="w-full h-full object-cover select-none"
              />
            </div>
            <div className="sm:hidden min-w-0">
              <h1 className="text-base font-bold tracking-tight text-white leading-tight truncate">
                Génesis Informática
              </h1>
              <a
                href="https://instagram.com/_genesis.informatica"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300"
              >
                <Instagram className="w-3 h-3" />
                @_genesis.informatica
              </a>
            </div>
            <img
              src="/logo-horizontal.jpg"
              alt="Génesis Informática"
              className="hidden sm:block h-11 w-auto object-contain mix-blend-screen select-none shrink-0"
            />
            <span className="hidden lg:block h-5 w-px bg-slate-800 shrink-0" />
            <a
              href="https://instagram.com/_genesis.informatica"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden lg:inline-flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300 transition-colors shrink-0"
            >
              <Instagram className="w-3.5 h-3.5" />
              @_genesis.informatica
            </a>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden md:inline text-xs text-slate-400">
              {userName}
            </span>
            <button
              onClick={() => setIsUsersOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors"
            >
              <Users className="w-4 h-4 text-violet-400" />
              <span className="hidden sm:inline">Usuarios</span>
            </button>
            <button
              onClick={() => setIsMovementsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors"
            >
              <History className="w-4 h-4 text-sky-400" />
              <span className="hidden sm:inline">Historial</span>
            </button>
            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span className="hidden sm:inline">Exportar CSV</span>
            </button>
            <button
              onClick={handleSignOut}
              title="Cerrar sesión"
              className="p-2 rounded-xl bg-slate-900 hover:bg-red-500/15 border border-slate-800 hover:border-red-500/30 text-slate-400 hover:text-red-300 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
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

        {/* KPI Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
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

          <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
            <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
              <span>Valor de Venta</span>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-emerald-400 truncate">
              {formatCurrency(stats.totalSaleValue)}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Ganancia est.{" "}
              {formatCurrency(stats.totalSaleValue - stats.totalCostValue)}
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
        </section>

        {/* Controls & Filters */}
        <section className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex flex-col sm:flex-row flex-1 gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nombre, SKU, marca, proveedor o ubicación..."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-sky-500"
            >
              <option value="Todas">Todas las categorías</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={conditionFilter}
              onChange={(e) => setConditionFilter(e.target.value)}
              className="px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-sky-500"
            >
              <option value="Todos">Todos los estados</option>
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={stockFilter}
              onChange={(e) =>
                setStockFilter(e.target.value as "all" | "low" | "out")
              }
              className="px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-sky-500"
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
              onClick={() => {
                setEditingProduct(null);
                setIsProductModalOpen(true);
              }}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              Nuevo producto
            </button>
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
                Probá limpiando los filtros o cargá tu primer producto con el botón &ldquo;Nuevo producto&rdquo;.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/90 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-3.5 px-4">Producto</th>
                    <th className="py-3.5 px-4">Categoría / Estado</th>
                    <th className="py-3.5 px-4 text-center">Stock</th>
                    <th className="py-3.5 px-4 text-right">Costo</th>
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
                            {p.proveedor && (
                              <span className="text-slate-500">
                                • Prov: {p.proveedor}
                              </span>
                            )}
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
                          <button
                            onClick={() => setAdjustingProduct(p)}
                            title="Registrar entrada o salida"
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
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            Mín: {p.stock_minimo}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-right text-slate-400 font-mono text-xs">
                          {formatCurrency(Number(p.precio_costo))}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="font-semibold text-white font-mono">
                            {formatCurrency(Number(p.precio_venta))}
                          </div>
                          <div className="text-[10px] text-emerald-400">
                            +{margin}%
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-xs text-slate-400">
                          {p.ubicacion || "—"}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => setAdjustingProduct(p)}
                              title="Mover stock"
                              className="p-2 rounded-lg text-slate-400 hover:text-sky-400 hover:bg-slate-800 transition-colors"
                            >
                              <ArrowUpDown className="w-4 h-4" />
                            </button>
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
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <ProductModal
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        onSave={handleSaveProduct}
        product={editingProduct}
      />

      <StockAdjustModal
        product={adjustingProduct}
        onClose={() => setAdjustingProduct(null)}
        onConfirm={handleStockAdjust}
      />

      <MovementsModal
        isOpen={isMovementsOpen}
        onClose={() => setIsMovementsOpen(false)}
      />

      <UsersModal
        isOpen={isUsersOpen}
        onClose={() => setIsUsersOpen(false)}
      />
    </div>
  );
}
