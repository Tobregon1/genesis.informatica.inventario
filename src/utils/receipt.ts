import { CartItem, PaymentMethod, RepairOrder } from "@/types/inventory";
import { formatCurrency, formatDateTime } from "@/utils/format";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizePhoneForWhatsApp(raw?: string | null): string {
  if (!raw) return "";
  return raw.replace(/\D/g, "");
}

export function buildWhatsAppUrl(text: string, phone?: string | null): string {
  const digits = sanitizePhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(text);
  return digits
    ? `https://wa.me/${digits}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export interface PrintableReceiptData {
  type: "PRESUPUESTO" | "COMPROBANTE DE VENTA";
  items: Array<{
    nombre: string;
    sku?: string | null;
    cantidad: number;
    precio_unitario: number;
  }>;
  subtotal: number;
  adjustmentPercent: number;
  adjustmentAmount: number;
  total: number;
  medioPago: PaymentMethod;
  cliente?: string;
  notas?: string;
  vendedor?: string;
  dateIso?: string;
}

export function buildCartWhatsAppText(data: PrintableReceiptData): string {
  const lines: string[] = [];
  lines.push(
    data.type === "PRESUPUESTO"
      ? `📋 *PRESUPUESTO — Génesis Informática*`
      : `🧾 *COMPROBANTE — Génesis Informática*`
  );
  if (data.cliente?.trim()) {
    lines.push(`👤 Cliente: ${data.cliente.trim()}`);
  }
  lines.push(`📅 Fecha: ${formatDateTime(data.dateIso || new Date().toISOString())}`);
  lines.push("");

  for (const item of data.items) {
    const lineTotal = item.cantidad * item.precio_unitario;
    lines.push(
      `• ${item.cantidad}x *${item.nombre}* — ${formatCurrency(lineTotal)}`
    );
  }

  lines.push("");
  if (data.adjustmentPercent !== 0) {
    const label = data.adjustmentPercent < 0 ? "Descuento" : "Recargo";
    lines.push(`Subtotal: ${formatCurrency(data.subtotal)}`);
    lines.push(
      `${label} (${data.adjustmentPercent > 0 ? "+" : ""}${
        data.adjustmentPercent
      }%): ${formatCurrency(data.adjustmentAmount)}`
    );
  }
  lines.push(`💰 *TOTAL: ${formatCurrency(data.total)}*`);
  lines.push(`💳 Medio de pago: ${data.medioPago}`);
  if (data.notas?.trim()) {
    lines.push(`📝 ${data.notas.trim()}`);
  }
  lines.push("");
  lines.push(`📍 Génesis Informática (@_genesis.informatica)`);
  return lines.join("\n");
}

export function printCartReceipt(data: PrintableReceiptData): void {
  const win = window.open("", "_blank", "width=820,height=900");
  if (!win) return;

  const origin = window.location.origin;
  const dateLabel = formatDateTime(data.dateIso || new Date().toISOString());

  const rowsHtml = data.items
    .map(
      (item) => `
      <tr>
        <td>
          <strong>${escapeHtml(item.nombre)}</strong>
          ${
            item.sku
              ? `<div style="font-size:11px;color:#64748b;font-family:monospace;">${escapeHtml(
                  item.sku
                )}</div>`
              : ""
          }
        </td>
        <td style="text-align:center;">${item.cantidad}</td>
        <td style="text-align:right;font-family:monospace;">${escapeHtml(
          formatCurrency(item.precio_unitario)
        )}</td>
        <td style="text-align:right;font-family:monospace;font-weight:600;">${escapeHtml(
          formatCurrency(item.cantidad * item.precio_unitario)
        )}</td>
      </tr>`
    )
    .join("");

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(data.type)} - Génesis Informática</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 0; padding: 28px; color: #0f172a; background: #fff; }
    .sheet { max-width: 740px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; }
    .header { background: #020617; color: #fff; padding: 22px 26px; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .header img { height: 52px; width: auto; object-fit: contain; }
    .badge { text-align: right; }
    .badge .doc-type { font-size: 13px; font-weight: 700; letter-spacing: 0.08em; color: #38bdf8; }
    .badge .date { font-size: 12px; color: #94a3b8; margin-top: 4px; }
    .body { padding: 24px 26px; }
    .meta { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; margin-bottom: 20px; padding: 12px 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #475569; border-bottom: 2px solid #cbd5e1; padding: 10px 8px; }
    td { padding: 11px 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    .totals { margin-top: 18px; margin-left: auto; max-width: 300px; font-size: 13px; }
    .totals .row { display: flex; justify-content: space-between; padding: 5px 0; color: #475569; }
    .totals .grand { display: flex; justify-content: space-between; padding: 10px 0 4px; margin-top: 6px; border-top: 2px solid #0f172a; font-size: 18px; font-weight: 800; color: #0f172a; }
    .notes { margin-top: 20px; padding: 12px 14px; background: #f8fafc; border-left: 3px solid #0ea5e9; font-size: 12px; color: #334155; }
    .footer { padding: 14px 26px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
    @media print { body { padding: 0; } .sheet { border: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <img src="${origin}/logo-horizontal.jpg" alt="Génesis Informática" />
      <div class="badge">
        <div class="doc-type">${escapeHtml(data.type)}</div>
        <div class="date">${escapeHtml(dateLabel)}</div>
      </div>
    </div>
    <div class="body">
      <div class="meta">
        <div><strong>Cliente:</strong> ${escapeHtml(
          data.cliente?.trim() || "Consumidor Final"
        )}</div>
        <div><strong>Medio de pago:</strong> ${escapeHtml(data.medioPago)}</div>
        ${
          data.vendedor
            ? `<div><strong>Atendido por:</strong> ${escapeHtml(
                data.vendedor
              )}</div>`
            : ""
        }
      </div>
      <table>
        <thead>
          <tr>
            <th>Producto</th>
            <th style="text-align:center;">Cant.</th>
            <th style="text-align:right;">P. Unitario</th>
            <th style="text-align:right;">Subtotal</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="totals">
        ${
          data.adjustmentPercent !== 0
            ? `<div class="row"><span>Subtotal</span><span style="font-family:monospace;">${escapeHtml(
                formatCurrency(data.subtotal)
              )}</span></div>
               <div class="row"><span>${
                 data.adjustmentPercent < 0 ? "Descuento" : "Recargo"
               } (${data.adjustmentPercent > 0 ? "+" : ""}${
                data.adjustmentPercent
              }%)</span><span style="font-family:monospace;">${escapeHtml(
                formatCurrency(data.adjustmentAmount)
              )}</span></div>`
            : ""
        }
        <div class="grand">
          <span>TOTAL</span>
          <span style="font-family:monospace;">${escapeHtml(
            formatCurrency(data.total)
          )}</span>
        </div>
      </div>
      ${
        data.notas?.trim()
          ? `<div class="notes"><strong>Observaciones:</strong> ${escapeHtml(
              data.notas.trim()
            )}</div>`
          : ""
      }
    </div>
    <div class="footer">
      <span>Génesis Informática · @_genesis.informatica</span>
      <span>Documento no válido como factura fiscal</span>
    </div>
  </div>
  <script>window.onload = function () { setTimeout(function () { window.print(); }, 250); };</script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}

export function buildRepairWhatsAppText(order: RepairOrder): string {
  const saldo = Math.max(0, Number(order.total) - Number(order.senia));
  const lines: string[] = [];

  if (order.estado === "Listo") {
    lines.push(
      `✅ ¡Hola ${order.cliente}! Te avisamos desde *Génesis Informática* que tu equipo ya está *LISTO* para retirar.`
    );
  } else if (order.estado === "Entregado") {
    lines.push(
      `🙌 ¡Gracias ${order.cliente}! Te dejamos el resumen de tu servicio técnico en *Génesis Informática*.`
    );
  } else {
    lines.push(
      `🔧 Hola ${order.cliente}, te actualizamos el estado de tu equipo en *Génesis Informática*.`
    );
  }

  lines.push("");
  lines.push(`🔢 Orden: *#${order.numero}*`);
  lines.push(`💻 Equipo: *${order.equipo}*`);
  lines.push(`📌 Estado: *${order.estado}*`);
  if (order.diagnostico?.trim()) {
    lines.push(`🛠️ Trabajo: ${order.diagnostico.trim()}`);
  }
  if (Number(order.total) > 0) {
    lines.push(`💰 Total: *${formatCurrency(Number(order.total))}*`);
    if (Number(order.senia) > 0) {
      lines.push(`💵 Seña abonada: ${formatCurrency(Number(order.senia))}`);
      lines.push(`📌 Saldo restante: *${formatCurrency(saldo)}*`);
    }
  }
  lines.push("");
  lines.push(`📍 Génesis Informática (@_genesis.informatica)`);
  return lines.join("\n");
}

export function printRepairOrder(order: RepairOrder): void {
  const win = window.open("", "_blank", "width=820,height=900");
  if (!win) return;

  const origin = window.location.origin;
  const saldo = Math.max(0, Number(order.total) - Number(order.senia));
  const parts = Array.isArray(order.repuestos_json) ? order.repuestos_json : [];

  const partsHtml =
    parts.length > 0
      ? parts
          .map(
            (p) => `<tr>
          <td>${escapeHtml(p.nombre)}</td>
          <td style="text-align:center;">${p.cantidad}</td>
          <td style="text-align:right;font-family:monospace;">${escapeHtml(
            formatCurrency(p.precio_venta)
          )}</td>
          <td style="text-align:right;font-family:monospace;">${escapeHtml(
            formatCurrency(p.cantidad * p.precio_venta)
          )}</td>
        </tr>`
          )
          .join("")
      : "";

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Orden #${order.numero} - Génesis Informática</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 0; padding: 28px; color: #0f172a; }
    .sheet { max-width: 740px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; }
    .header { background: #020617; color: #fff; padding: 20px 26px; display: flex; align-items: center; justify-content: space-between; }
    .header img { height: 48px; }
    .body { padding: 24px 26px; font-size: 13px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; margin-bottom: 18px; }
    .box { padding: 12px 14px; border: 1px solid #e2e8f0; border-radius: 10px; margin-bottom: 14px; }
    .box h4 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; color: #475569; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 14px; }
    th { text-align: left; font-size: 11px; text-transform: uppercase; color: #475569; border-bottom: 2px solid #cbd5e1; padding: 8px; }
    td { padding: 9px 8px; border-bottom: 1px solid #e2e8f0; }
    .totals { margin-left: auto; max-width: 280px; }
    .totals .row { display: flex; justify-content: space-between; padding: 4px 0; color: #475569; }
    .totals .grand { display: flex; justify-content: space-between; padding: 10px 0 4px; margin-top: 6px; border-top: 2px solid #0f172a; font-size: 17px; font-weight: 800; }
    .footer { padding: 14px 26px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
    @media print { body { padding: 0; } .sheet { border: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <img src="${origin}/logo-horizontal.jpg" alt="Génesis Informática" />
      <div style="text-align:right;">
        <div style="font-size:13px;font-weight:700;color:#38bdf8;">ORDEN DE SERVICIO #${order.numero}</div>
        <div style="font-size:12px;color:#94a3b8;margin-top:4px;">${escapeHtml(
          formatDateTime(order.created_at)
        )}</div>
      </div>
    </div>
    <div class="body">
      <div class="grid">
        <div><strong>Cliente:</strong> ${escapeHtml(order.cliente)}</div>
        <div><strong>Teléfono:</strong> ${escapeHtml(order.telefono || "—")}</div>
        <div><strong>Equipo:</strong> ${escapeHtml(order.equipo)}</div>
        <div><strong>Estado:</strong> ${escapeHtml(order.estado)}</div>
      </div>
      <div class="box">
        <h4>Falla / Trabajo solicitado</h4>
        <div>${escapeHtml(order.falla)}</div>
      </div>
      ${
        order.diagnostico?.trim()
          ? `<div class="box"><h4>Diagnóstico / Trabajo realizado</h4><div>${escapeHtml(
              order.diagnostico.trim()
            )}</div></div>`
          : ""
      }
      ${
        partsHtml
          ? `<table><thead><tr><th>Repuesto</th><th style="text-align:center;">Cant.</th><th style="text-align:right;">Unit.</th><th style="text-align:right;">Subtotal</th></tr></thead><tbody>${partsHtml}</tbody></table>`
          : ""
      }
      <div class="totals">
        <div class="row"><span>Mano de obra</span><span style="font-family:monospace;">${escapeHtml(
          formatCurrency(Number(order.mano_obra))
        )}</span></div>
        ${
          Number(order.total_repuestos) > 0
            ? `<div class="row"><span>Repuestos</span><span style="font-family:monospace;">${escapeHtml(
                formatCurrency(Number(order.total_repuestos))
              )}</span></div>`
            : ""
        }
        <div class="grand"><span>TOTAL</span><span style="font-family:monospace;">${escapeHtml(
          formatCurrency(Number(order.total))
        )}</span></div>
        ${
          Number(order.senia) > 0
            ? `<div class="row"><span>Seña abonada</span><span style="font-family:monospace;">- ${escapeHtml(
                formatCurrency(Number(order.senia))
              )}</span></div>
               <div class="row" style="font-weight:700;color:#0f172a;"><span>Saldo restante</span><span style="font-family:monospace;">${escapeHtml(
                 formatCurrency(saldo)
               )}</span></div>`
            : ""
        }
      </div>
    </div>
    <div class="footer">
      <span>Génesis Informática · @_genesis.informatica</span>
      <span>Estado de pago: ${order.pagado ? "PAGADO" : "PENDIENTE"}</span>
    </div>
  </div>
  <script>window.onload = function () { setTimeout(function () { window.print(); }, 250); };</script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}

export function computeCartTotals(items: CartItem[], adjustmentPercent: number) {
  const subtotal = items.reduce(
    (acc, item) => acc + item.cantidad * item.precio_unitario,
    0
  );
  const adjustmentAmount = Math.round((subtotal * adjustmentPercent) / 100);
  const total = Math.max(0, subtotal + adjustmentAmount);
  const totalCost = items.reduce(
    (acc, item) => acc + item.cantidad * (Number(item.product.precio_costo) || 0),
    0
  );
  const netProfit = total - totalCost;
  return { subtotal, adjustmentAmount, total, totalCost, netProfit };
}
