export type ProductCondition = "Nuevo" | "Usado" | "Reacondicionado";

export interface Product {
  id: string;
  sku: string | null;
  nombre: string;
  marca: string | null;
  categoria: string;
  estado: ProductCondition;
  stock: number;
  stock_minimo: number;
  precio_costo: number;
  precio_venta: number;
  proveedor: string | null;
  ubicacion: string | null;
  notas: string | null;
  imagen_url: string | null;
  activo: boolean;
  created_at: string;
  updated_at: string;
}

export type ProductFormData = Omit<Product, "id" | "created_at" | "updated_at">;

export type MovementType = "entrada" | "salida" | "ajuste";

export interface StockMovement {
  id: string;
  producto_id: string;
  tipo: MovementType;
  cantidad: number;
  stock_anterior: number;
  stock_nuevo: number;
  motivo: string | null;
  created_at: string;
  productos?: {
    nombre: string;
    sku: string | null;
  } | null;
}

export const CATEGORIES = [
  "Almacenamiento",
  "Memorias RAM",
  "Procesadores",
  "Motherboards",
  "Placas de Video",
  "Fuentes y Gabinetes",
  "Notebooks y PCs",
  "Monitores",
  "Periféricos",
  "Redes y Conectividad",
  "Insumos y Repuestos",
  "Otros",
] as const;

export const CONDITIONS: ProductCondition[] = ["Nuevo", "Usado", "Reacondicionado"];
