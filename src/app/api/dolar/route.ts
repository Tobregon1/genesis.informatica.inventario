import { NextResponse } from "next/server";
import { DollarQuote, LiveDollarRates } from "@/types/inventory";

export const dynamic = "force-dynamic";

interface DolarApiItem {
  casa?: string;
  compra?: number | null;
  venta?: number | null;
  fechaActualizacion?: string | null;
}

interface BluelyticsResponse {
  oficial?: { value_buy?: number; value_sell?: number };
  blue?: { value_buy?: number; value_sell?: number };
  last_update?: string;
}

function toQuote(item: DolarApiItem | undefined): DollarQuote | null {
  if (!item) return null;
  return {
    compra: typeof item.compra === "number" ? item.compra : null,
    venta: typeof item.venta === "number" ? item.venta : null,
    fechaActualizacion: item.fechaActualizacion ?? null,
  };
}

async function fetchFromDolarApi(): Promise<LiveDollarRates> {
  const res = await fetch("https://dolarapi.com/v1/dolares", {
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
    headers: { Accept: "application/json" },
  });

  if (!res.ok) {
    throw new Error(`DolarApi respondió ${res.status}`);
  }

  const list = (await res.json()) as DolarApiItem[];
  if (!Array.isArray(list)) {
    throw new Error("Respuesta inesperada de DolarApi");
  }

  const oficial = toQuote(
    list.find((item) => item.casa?.toLowerCase() === "oficial")
  );
  const blue = toQuote(
    list.find((item) => item.casa?.toLowerCase() === "blue")
  );

  if (!oficial && !blue) {
    throw new Error("No se encontraron cotizaciones oficial/blue");
  }

  return {
    oficial,
    blue,
    fetchedAt: new Date().toISOString(),
    source: "dolarapi",
  };
}

async function fetchFromBluelytics(): Promise<LiveDollarRates> {
  const res = await fetch("https://api.bluelytics.com.ar/v2/latest", {
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
    headers: { Accept: "application/json" },
  });

  if (!res.ok) {
    throw new Error(`Bluelytics respondió ${res.status}`);
  }

  const data = (await res.json()) as BluelyticsResponse;
  const lastUpdate = data.last_update ?? null;

  return {
    oficial: data.oficial
      ? {
          compra:
            typeof data.oficial.value_buy === "number"
              ? data.oficial.value_buy
              : null,
          venta:
            typeof data.oficial.value_sell === "number"
              ? data.oficial.value_sell
              : null,
          fechaActualizacion: lastUpdate,
        }
      : null,
    blue: data.blue
      ? {
          compra:
            typeof data.blue.value_buy === "number"
              ? data.blue.value_buy
              : null,
          venta:
            typeof data.blue.value_sell === "number"
              ? data.blue.value_sell
              : null,
          fechaActualizacion: lastUpdate,
        }
      : null,
    fetchedAt: new Date().toISOString(),
    source: "bluelytics",
  };
}

export async function GET() {
  try {
    const rates = await fetchFromDolarApi();
    return NextResponse.json(rates, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch {
    try {
      const fallback = await fetchFromBluelytics();
      return NextResponse.json(fallback, {
        headers: { "Cache-Control": "no-store, max-age=0" },
      });
    } catch {
      return NextResponse.json(
        { error: "No se pudo consultar la cotización del dólar en este momento." },
        { status: 502 }
      );
    }
  }
}
