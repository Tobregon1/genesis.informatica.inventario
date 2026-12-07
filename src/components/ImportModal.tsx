"use client";

import { useRef, useState } from "react";
import {
  X,
  FileSpreadsheet,
  Upload,
  Download,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import {
  CATEGORIES,
  CONDITIONS,
  Product,
  ProductCondition,
  ProductCurrency,
  ProductFormData,
} from "@/types/inventory";
import { formatCurrency, roundPrice } from "@/utils/format";

interface ImportModalProps {
  isOpen: boolean;
  usdRate: number;
  existingProducts: Product[];
  onClose: () => void;
  onImport: (rows: ProductFormData[]) => Promise<{ created: number; updated: number }>;
}

interface ParsedRow {
  line: number;
  data: ProductFormData;
  willUpdate: boolean;
}

function normalizeHeader(h: string): string {
  return h
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_");
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseNumber(val: string | undefined, fallback = 0): number {
  if (!val) return fallback;
  let cleaned = val.replace(/[^0-9,.-]/g, "").trim();
  if (!cleaned) return fallback;
  // Formato argentino: 45.000,50 -> 45000.50
  if (cleaned.includes(".") && cleaned.includes(",")) {
    cleaned = cleaned.replace(/\./g, "").replace(",", ".");
  } else if (cleaned.includes(",")) {
    const parts = cleaned.split(",");
    cleaned =
      parts[1] && parts[1].length <= 2
        ? cleaned.replace(",", ".")
        : cleaned.replace(/,/g, "");
  }
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function matchCategory(raw: string | undefined): string {
  if (!raw?.trim()) return "Otros";
  const norm = normalizeHeader(raw);
  const found = CATEGORIES.find((c) => normalizeHeader(c) === norm);
  return found || raw.trim();
}

function matchCondition(raw: string | undefined): ProductCondition {
  if (!raw?.trim()) return "Nuevo";
  const norm = normalizeHeader(raw);
  const found = CONDITIONS.find((c) => normalizeHeader(c) === norm);
  return found || "Nuevo";
}

export default function ImportModal({
  isOpen,
  usdRate,
  existingProducts,
  onClose,
  onImport,
}: ImportModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [skippedLines, setSkippedLines] = useState<number>(0);
  const [fileName, setFileName] = useState<string>("");
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const existingSkus = new Set(
    existingProducts
      .map((p) => p.sku?.trim().toLowerCase())
      .filter((s): s is string => Boolean(s))
  );

  const handleDownloadTemplate = () => {
    const headers = [
      "SKU",
      "Nombre",
      "Marca",
      "Categoria",
      "Estado",
      "Stock",
      "Stock Minimo",
      "Moneda",
      "Precio Costo",
      "Precio Venta",
      "Proveedor",
      "Ubicacion",
      "Notas",
    ];
    const sample = [
      [
        "SSD-NV2-1TB",
        "SSD Kingston NV2 1TB M.2 NVMe",
        "Kingston",
        "Almacenamiento",
        "Nuevo",
        "5",
        "2",
        "USD",
        "58",
        "82",
        "Mayorista Tech",
        "Estante A1",
        "Garantía 12 meses",
      ],
      [
        "PER-TEC-K552",
        "Teclado Mecánico Kumara K552 RGB",
        "Redragon",
        "Periféricos",
        "Nuevo",
        "3",
        "1",
        "ARS",
        "42000",
        "65000",
        "Distribuidora Sur",
        "Vitrina 1",
        "Switch Red Español",
      ],
    ];

    const content = [headers, ...sample]
      .map((r) => r.map((c) => `"${c}"`).join(";"))
      .join("\n");
    const blob = new Blob(["\uFEFF" + content], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "plantilla-inventario-genesis.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setResultMsg(null);
    setFileName(file.name);

    try {
      const text = await file.text();
      const rawLines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      if (rawLines.length < 2) {
        setError("El archivo CSV no tiene filas de productos para importar.");
        setRows([]);
        return;
      }

      const headerLine = rawLines[0];
      const semicolonCount = (headerLine.match(/;/g) || []).length;
      const commaCount = (headerLine.match(/,/g) || []).length;
      const delimiter = semicolonCount >= commaCount ? ";" : ",";

      const headers = parseCsvLine(headerLine, delimiter).map(normalizeHeader);

      const findIndex = (aliases: string[]) =>
        headers.findIndex((h) => aliases.includes(h));

      const idxNombre = findIndex(["nombre", "producto", "descripcion", "name"]);
      if (idxNombre === -1) {
        setError(
          'No se encontró la columna "Nombre" (o "Producto") en la primera fila del CSV.'
        );
        setRows([]);
        return;
      }

      const idxSku = findIndex(["sku", "codigo", "codigo_barras", "code"]);
      const idxMarca = findIndex(["marca", "brand"]);
      const idxCategoria = findIndex(["categoria", "rubro", "category"]);
      const idxEstado = findIndex(["estado", "condicion", "condition"]);
      const idxStock = findIndex(["stock", "cantidad", "qty"]);
      const idxStockMin = findIndex([
        "stock_minimo",
        "minimo",
        "stock_min",
        "min_stock",
      ]);
      const idxMoneda = findIndex(["moneda", "currency"]);
      const idxCosto = findIndex(["precio_costo", "costo", "cost"]);
      const idxVenta = findIndex(["precio_venta", "venta", "precio", "price"]);
      const idxProveedor = findIndex(["proveedor", "supplier"]);
      const idxUbicacion = findIndex(["ubicacion", "location"]);
      const idxNotas = findIndex(["notas", "observaciones", "notes"]);

      const effectiveRate = usdRate > 0 ? usdRate : 1200;
      const parsed: ParsedRow[] = [];
      let skipped = 0;

      for (let i = 1; i < rawLines.length; i++) {
        const cols = parseCsvLine(rawLines[i], delimiter);
        const nombre = cols[idxNombre]?.trim();
        if (!nombre) {
          skipped++;
          continue;
        }

        const sku = idxSku >= 0 ? cols[idxSku]?.trim() || null : null;
        const rawCurrency =
          idxMoneda >= 0 ? cols[idxMoneda]?.trim().toUpperCase() : "ARS";
        const moneda: ProductCurrency =
          rawCurrency === "USD" || rawCurrency === "U$S" ? "USD" : "ARS";

        const rawCost = idxCosto >= 0 ? Math.max(0, parseNumber(cols[idxCosto], 0)) : 0;
        const rawSale = idxVenta >= 0 ? Math.max(0, parseNumber(cols[idxVenta], 0)) : 0;

        const precio_costo =
          moneda === "USD" ? roundPrice(rawCost * effectiveRate, 1) : rawCost;
        const precio_venta =
          moneda === "USD" ? roundPrice(rawSale * effectiveRate, 100) : rawSale;

        const data: ProductFormData = {
          sku,
          nombre,
          marca: idxMarca >= 0 ? cols[idxMarca]?.trim() || null : null,
          categoria: matchCategory(
            idxCategoria >= 0 ? cols[idxCategoria] : undefined
          ),
          estado: matchCondition(idxEstado >= 0 ? cols[idxEstado] : undefined),
          stock:
            idxStock >= 0
              ? Math.max(0, Math.round(parseNumber(cols[idxStock], 0)))
              : 0,
          stock_minimo:
            idxStockMin >= 0
              ? Math.max(0, Math.round(parseNumber(cols[idxStockMin], 2)))
              : 2,
          moneda,
          precio_costo,
          precio_venta,
          precio_costo_usd: moneda === "USD" ? rawCost : null,
          precio_venta_usd: moneda === "USD" ? rawSale : null,
          proveedor:
            idxProveedor >= 0 ? cols[idxProveedor]?.trim() || null : null,
          ubicacion:
            idxUbicacion >= 0 ? cols[idxUbicacion]?.trim() || null : null,
          notas: idxNotas >= 0 ? cols[idxNotas]?.trim() || null : null,
          imagen_url: null,
          activo: true,
        };

        parsed.push({
          line: i + 1,
          data,
          willUpdate: Boolean(sku && existingSkus.has(sku.toLowerCase())),
        });
      }

      setRows(parsed);
      setSkippedLines(skipped);
    } catch {
      setError("No se pudo leer el archivo seleccionado.");
      setRows([]);
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleConfirmImport = async () => {
    if (rows.length === 0) return;
    setImporting(true);
    setError(null);
    setResultMsg(null);
    try {
      const { created, updated } = await onImport(rows.map((r) => r.data));
      setResultMsg(
        `Importación completa: ${created} producto(s) nuevos y ${updated} actualizado(s) por SKU.`
      );
      setRows([]);
      setFileName("");
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Error durante la importación."
      );
    } finally {
      setImporting(false);
    }
  };

  const updateCount = rows.filter((r) => r.willUpdate).length;
  const createCount = rows.length - updateCount;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">
              Importar productos desde Excel / CSV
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
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {resultMsg && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{resultMsg}</span>
            </div>
          )}

          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-white">
                Subí una planilla CSV (separada por coma o punto y coma)
              </p>
              <p className="text-xs text-slate-400">
                Desde Excel guardá tu tabla como{" "}
                <strong className="text-slate-200">CSV UTF-8</strong>. Si un
                producto tiene el mismo SKU que uno existente, se actualiza
                automáticamente.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-sky-400" />
                Plantilla CSV
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                Elegir CSV
              </button>
            </div>
          </div>

          {rows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-300">
                  Archivo: <strong className="text-white">{fileName}</strong>
                </span>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 font-medium">
                    {createCount} nuevo(s)
                  </span>
                  {updateCount > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-300 font-medium">
                      {updateCount} a actualizar
                    </span>
                  )}
                  {skippedLines > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300">
                      {skippedLines} vacía(s) omitida(s)
                    </span>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-950 text-slate-400 border-b border-slate-800">
                      <th className="py-2.5 px-3">SKU</th>
                      <th className="py-2.5 px-3">Nombre</th>
                      <th className="py-2.5 px-3">Categoría</th>
                      <th className="py-2.5 px-3 text-center">Stock</th>
                      <th className="py-2.5 px-3 text-right">Venta ARS</th>
                      <th className="py-2.5 px-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 bg-slate-950/40">
                    {rows.slice(0, 20).map((row) => (
                      <tr key={row.line}>
                        <td className="py-2 px-3 font-mono text-slate-400">
                          {row.data.sku || "—"}
                        </td>
                        <td className="py-2 px-3 text-white font-medium">
                          {row.data.nombre}
                        </td>
                        <td className="py-2 px-3 text-slate-300">
                          {row.data.categoria}
                        </td>
                        <td className="py-2 px-3 text-center font-mono text-slate-200">
                          {row.data.stock}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-emerald-300">
                          {formatCurrency(row.data.precio_venta)}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                              row.willUpdate
                                ? "bg-sky-500/15 text-sky-300"
                                : "bg-emerald-500/15 text-emerald-300"
                            }`}
                          >
                            {row.willUpdate ? "Actualizar" : "Crear"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rows.length > 20 && (
                  <p className="text-[11px] text-slate-500 text-center py-2 bg-slate-950/60">
                    Mostrando primeros 20 de {rows.length} productos...
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 px-6 py-4 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm text-slate-300 hover:bg-slate-800"
          >
            Cerrar
          </button>
          <button
            type="button"
            disabled={importing || rows.length === 0}
            onClick={handleConfirmImport}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors"
          >
            {importing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            Importar {rows.length > 0 ? `${rows.length} producto(s)` : ""}
          </button>
        </div>
      </div>
    </div>
  );
}
