import { Product } from "@/types/inventory";

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

export function formatUsd(value: number): string {
  return `U$S ${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value || 0)}`;
}

export function roundPrice(value: number, step: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  if (!step || step <= 1) return Math.round(value);
  return Math.round(value / step) * step;
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function calcMarginPercent(cost: number, sale: number): number {
  if (!cost || cost <= 0) return 0;
  return Math.round(((sale - cost) / cost) * 100);
}

export function buildProductShareText(product: Product): string {
  const lines: string[] = [];
  lines.push(`🖥️ *${product.nombre}*`);

  const meta: string[] = [];
  if (product.marca) meta.push(`Marca: ${product.marca}`);
  meta.push(`Estado: ${product.estado}`);
  lines.push(`🏷️ ${meta.join(" | ")}`);

  const priceLine =
    product.moneda === "USD" && product.precio_venta_usd
      ? `💰 Precio: *${formatCurrency(Number(product.precio_venta))}* (${formatUsd(
          Number(product.precio_venta_usd)
        )})`
      : `💰 Precio: *${formatCurrency(Number(product.precio_venta))}*`;
  lines.push(priceLine);

  lines.push(
    product.stock > 0
      ? `✅ Stock disponible`
      : `⏳ Consultar disponibilidad / a pedido`
  );

  if (product.notas?.trim()) {
    lines.push(`📝 ${product.notas.trim()}`);
  }

  lines.push(`📍 Génesis Informática (@_genesis.informatica)`);
  return lines.join("\n");
}
