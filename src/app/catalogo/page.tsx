import type { Metadata } from "next";
import { loadPublicCatalogData } from "@/lib/catalog";
import PublicCatalog from "@/components/PublicCatalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Catálogo | Génesis Informática",
  description:
    "Catálogo actualizado de hardware, almacenamiento, memorias RAM, placas de video y periféricos de Génesis Informática (@_genesis.informatica).",
};

export default async function CatalogoPage() {
  const data = await loadPublicCatalogData();

  return (
    <PublicCatalog
      configured={data.configured}
      enabled={data.enabled}
      whatsappNumber={data.whatsappNumber}
      products={data.products}
    />
  );
}
