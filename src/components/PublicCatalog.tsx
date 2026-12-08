"use client";

import { useMemo, useState } from "react";
import {
  Search,
  MessageCircle,
  Instagram,
  Package,
  X,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import {
  CONDITIONS,
  ProductCondition,
  PublicCatalogProduct,
} from "@/types/inventory";
import { formatCurrency, formatUsd } from "@/utils/format";
import { buildWhatsAppUrl } from "@/utils/receipt";

interface PublicCatalogProps {
  enabled: boolean;
  configured: boolean;
  whatsappNumber: string | null;
  products: PublicCatalogProduct[];
}

export default function PublicCatalog({
  enabled,
  configured,
  whatsappNumber,
  products,
}: PublicCatalogProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Todas");
  const [condition, setCondition] = useState<"Todos" | ProductCondition>(
    "Todos"
  );
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(
    null
  );

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.categoria) set.add(p.categoria);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "es"));
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchSearch =
        !q ||
        p.nombre.toLowerCase().includes(q) ||
        (p.marca && p.marca.toLowerCase().includes(q)) ||
        (p.categoria && p.categoria.toLowerCase().includes(q)) ||
        (p.notas && p.notas.toLowerCase().includes(q));
      const matchCat = category === "Todas" || p.categoria === category;
      const matchCond = condition === "Todos" || p.estado === condition;
      return matchSearch && matchCat && matchCond;
    });
  }, [products, search, category, condition]);

  const buildInquiryUrl = (p: PublicCatalogProduct) => {
    const msg = `¡Hola Génesis Informática! Me interesa consultar por:\n• *${p.nombre}* (${p.estado})\n• Precio publicado: *${formatCurrency(
      Number(p.precio_venta)
    )}*\n¿Lo tienen disponible?`;
    return buildWhatsAppUrl(msg, whatsappNumber);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="sm:hidden w-9 h-9 rounded-xl overflow-hidden border border-sky-500/30 bg-black shrink-0">
              <img
                src="/logo-icon.jpg"
                alt="Génesis Informática"
                className="w-full h-full object-cover"
              />
            </div>
            <span className="sm:hidden text-sm font-bold text-white truncate">
              Génesis Informática
            </span>
            <img
              src="/logo-horizontal.jpg"
              alt="Génesis Informática"
              className="hidden sm:block h-11 w-auto object-contain mix-blend-screen select-none"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="https://instagram.com/_genesis.informatica"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-sky-400 transition-colors"
            >
              <Instagram className="w-4 h-4" />
              <span className="hidden sm:inline">@_genesis.informatica</span>
            </a>
            {whatsappNumber && (
              <a
                href={buildWhatsAppUrl(
                  "¡Hola Génesis Informática! Quiero hacer una consulta sobre el catálogo.",
                  whatsappNumber
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {!configured || !enabled ? (
          <div className="py-20 text-center max-w-md mx-auto space-y-3">
            <Package className="w-12 h-12 text-slate-600 mx-auto" />
            <h1 className="text-lg font-bold text-white">
              Catálogo temporalmente pausado
            </h1>
            <p className="text-sm text-slate-400">
              Consultanos directamente por Instagram{" "}
              <a
                href="https://instagram.com/_genesis.informatica"
                className="text-sky-400 underline"
              >
                @_genesis.informatica
              </a>{" "}
              para conocer nuestro stock disponible.
            </p>
          </div>
        ) : (
          <>
            {/* Hero intro */}
            <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 mb-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  Stock actualizado en tiempo real
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Catálogo de Productos
                </h1>
              </div>
              <p className="text-xs text-slate-400">
                {filtered.length} producto(s) disponible(s)
              </p>
            </section>

            {/* Search & Filters */}
            <section className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="catalog-search"
                    name="catalog-search"
                    aria-label="Buscar en catálogo"
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar SSD, RAM, placas de video, periféricos..."
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
                  />
                </div>
                <select
                  id="catalog-condition"
                  name="catalog-condition"
                  aria-label="Filtrar por estado"
                  value={condition}
                  onChange={(e) =>
                    setCondition(e.target.value as "Todos" | ProductCondition)
                  }
                  className="px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-sky-500"
                >
                  <option value="Todos">Todos los estados</option>
                  {CONDITIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {availableCategories.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setCategory("Todas")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border whitespace-nowrap transition-colors ${
                      category === "Todas"
                        ? "bg-sky-500 text-slate-950 border-sky-400 font-semibold"
                        : "bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    Todas
                  </button>
                  {availableCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border whitespace-nowrap transition-colors ${
                        category === cat
                          ? "bg-sky-500 text-slate-950 border-sky-400 font-semibold"
                          : "bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Product Grid */}
            {filtered.length === 0 ? (
              <div className="py-16 text-center rounded-2xl border border-slate-800 bg-slate-900/50">
                <Package className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                <p className="text-slate-300 font-medium">
                  No encontramos productos con esos filtros
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Probá con otro término o consultanos por WhatsApp si buscás
                  algo a pedido.
                </p>
              </div>
            ) : (
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filtered.map((p) => (
                  <article
                    key={p.id}
                    className="flex flex-col rounded-2xl bg-slate-900/75 border border-slate-800 overflow-hidden hover:border-sky-500/40 transition-colors"
                  >
                    <div className="relative aspect-[4/3] bg-slate-950 border-b border-slate-800/80 flex items-center justify-center overflow-hidden">
                      {p.imagen_url ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreview({ url: p.imagen_url!, name: p.nombre })
                          }
                          className="w-full h-full group"
                        >
                          <img
                            src={p.imagen_url}
                            alt={p.nombre}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </button>
                      ) : (
                        <img
                          src="/logo-icon.jpg"
                          alt="Génesis Informática"
                          className="w-20 h-20 rounded-2xl opacity-30 object-cover"
                        />
                      )}

                      <span
                        className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-lg text-[10px] font-semibold backdrop-blur-md border ${
                          p.estado === "Nuevo"
                            ? "bg-sky-950/80 border-sky-500/40 text-sky-300"
                            : p.estado === "Usado"
                            ? "bg-amber-950/80 border-amber-500/40 text-amber-300"
                            : "bg-purple-950/80 border-purple-500/40 text-purple-300"
                        }`}
                      >
                        {p.estado}
                      </span>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <p className="text-[11px] text-slate-400">
                          {p.categoria}
                          {p.marca ? ` · ${p.marca}` : ""}
                        </p>
                        <h2 className="text-sm font-semibold text-white mt-1 leading-snug">
                          {p.nombre}
                        </h2>
                        {p.notas && (
                          <p className="text-xs text-slate-400 mt-1.5 line-clamp-2">
                            {p.notas}
                          </p>
                        )}
                      </div>

                      <div className="space-y-3 pt-2 border-t border-slate-800/70">
                        <div className="flex items-end justify-between gap-2">
                          <div>
                            <div className="text-xl font-bold text-white font-mono leading-none">
                              {formatCurrency(Number(p.precio_venta))}
                            </div>
                            {p.moneda === "USD" &&
                              p.precio_venta_usd != null && (
                                <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-[10px] font-mono text-emerald-300">
                                  {formatUsd(Number(p.precio_venta_usd))}
                                </span>
                              )}
                          </div>

                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {p.stock <= 2 ? "Últimas u." : "En stock"}
                          </span>
                        </div>

                        <a
                          href={buildInquiryUrl(p)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors"
                        >
                          <MessageCircle className="w-4 h-4" />
                          Consultar por WhatsApp
                        </a>
                      </div>
                    </div>
                  </article>
                ))}
              </section>
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-800/70 py-5 text-center text-xs text-slate-500">
        Génesis Informática ·{" "}
        <a
          href="https://instagram.com/_genesis.informatica"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sky-400 hover:underline"
        >
          @_genesis.informatica
        </a>{" "}
        · Precios sujetos a disponibilidad
      </footer>

      {preview && (
        <div
          onClick={() => setPreview(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <p className="text-sm font-medium text-white truncate">
                {preview.name}
              </p>
              <button
                onClick={() => setPreview(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[75vh]">
              <img
                src={preview.url}
                alt={preview.name}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
