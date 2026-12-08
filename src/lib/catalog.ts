import { getSupabaseAdminClient } from "@/lib/supabaseAdmin";
import { PublicCatalogProduct } from "@/types/inventory";

export async function loadPublicCatalogData(): Promise<{
  configured: boolean;
  enabled: boolean;
  whatsappNumber: string | null;
  products: PublicCatalogProduct[];
}> {
  const adminClient = getSupabaseAdminClient();
  if (!adminClient) {
    return {
      configured: false,
      enabled: false,
      whatsappNumber: null,
      products: [],
    };
  }

  let enabled = true;
  let whatsappNumber: string | null = null;

  const { data: cfg } = await adminClient
    .from("configuracion")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (cfg) {
    if (typeof cfg.catalogo_publico === "boolean") {
      enabled = cfg.catalogo_publico;
    }
    if (typeof cfg.whatsapp_numero === "string" && cfg.whatsapp_numero.trim()) {
      whatsappNumber = cfg.whatsapp_numero.trim();
    }
  }

  if (!enabled) {
    return {
      configured: true,
      enabled: false,
      whatsappNumber,
      products: [],
    };
  }

  const publicColumns =
    "id, sku, nombre, marca, categoria, estado, stock, moneda, precio_venta, precio_venta_usd, notas, imagen_url";

  let { data, error } = await adminClient
    .from("productos")
    .select(publicColumns)
    .eq("activo", true)
    .gt("stock", 0)
    .order("categoria", { ascending: true })
    .order("nombre", { ascending: true });

  if (error) {
    const fallback = await adminClient
      .from("productos")
      .select(
        "id, sku, nombre, marca, categoria, estado, stock, precio_venta, notas, imagen_url"
      )
      .eq("activo", true)
      .gt("stock", 0)
      .order("categoria", { ascending: true })
      .order("nombre", { ascending: true });
    data = fallback.data as typeof data;
    error = fallback.error;
  }

  const products = (!error && Array.isArray(data)
    ? data
    : []) as PublicCatalogProduct[];

  return {
    configured: true,
    enabled: true,
    whatsappNumber,
    products,
  };
}
