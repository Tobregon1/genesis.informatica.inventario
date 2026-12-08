export type ProductCondition = "Nuevo" | "Usado" | "Reacondicionado";
export type ProductCurrency = "ARS" | "USD";
export type UserRole = "admin" | "vendedor";

export type PaymentMethod =
  | "Efectivo"
  | "Transferencia"
  | "Tarjeta Débito"
  | "Tarjeta Crédito"
  | "USD / Dólar"
  | "Otro";

export const PAYMENT_METHODS: PaymentMethod[] = [
  "Efectivo",
  "Transferencia",
  "Tarjeta Débito",
  "Tarjeta Crédito",
  "USD / Dólar",
  "Otro",
];

export interface Product {
  id: string;
  sku: string | null;
  nombre: string;
  marca: string | null;
  categoria: string;
  estado: ProductCondition;
  stock: number;
  stock_minimo: number;
  moneda?: ProductCurrency | null;
  precio_costo: number;
  precio_venta: number;
  precio_costo_usd?: number | null;
  precio_venta_usd?: number | null;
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
  usuario?: string | null;
  created_at: string;
  productos?: {
    nombre: string;
    sku: string | null;
  } | null;
}

export interface StoreConfig {
  id: number;
  cotizacion_usd: number;
  margen_default: number;
  whatsapp_numero?: string | null;
  catalogo_publico?: boolean;
  updated_by?: string | null;
  updated_at?: string;
}

export interface Sale {
  id: string;
  producto_id: string | null;
  producto_nombre: string;
  producto_sku: string | null;
  cantidad: number;
  precio_costo_unitario: number;
  precio_venta_unitario: number;
  total_venta: number;
  ganancia_neta: number;
  medio_pago: PaymentMethod;
  cliente: string | null;
  notas: string | null;
  usuario: string | null;
  created_at: string;
}

export interface SaleInput {
  product: Product;
  cantidad: number;
  precio_venta_unitario: number;
  medio_pago: PaymentMethod;
  cliente: string;
  notas: string;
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

export const CONDITIONS: ProductCondition[] = [
  "Nuevo",
  "Usado",
  "Reacondicionado",
];

export interface DollarQuote {
  compra: number | null;
  venta: number | null;
  fechaActualizacion: string | null;
}

export interface LiveDollarRates {
  oficial: DollarQuote | null;
  blue: DollarQuote | null;
  fetchedAt: string;
  source: "dolarapi" | "bluelytics";
}

export interface CartItem {
  product: Product;
  cantidad: number;
  precio_unitario: number;
}

export interface PublicCatalogProduct {
  id: string;
  sku: string | null;
  nombre: string;
  marca: string | null;
  categoria: string;
  estado: ProductCondition;
  stock: number;
  moneda?: ProductCurrency | null;
  precio_venta: number;
  precio_venta_usd?: number | null;
  notas: string | null;
  imagen_url: string | null;
}

export type RepairStatus =
  | "Ingresado"
  | "En revisión"
  | "Esperando repuesto"
  | "Listo"
  | "Entregado"
  | "Cancelado";

export const REPAIR_STATUSES: RepairStatus[] = [
  "Ingresado",
  "En revisión",
  "Esperando repuesto",
  "Listo",
  "Entregado",
  "Cancelado",
];

export interface RepairPart {
  producto_id: string | null;
  nombre: string;
  sku: string | null;
  cantidad: number;
  precio_costo: number;
  precio_venta: number;
}

export interface RepairOrder {
  id: string;
  numero: number;
  cliente: string;
  telefono: string | null;
  equipo: string;
  falla: string;
  diagnostico: string | null;
  estado: RepairStatus;
  mano_obra: number;
  repuestos_json: RepairPart[];
  total_repuestos: number;
  total: number;
  senia: number;
  medio_pago: PaymentMethod;
  pagado: boolean;
  usuario: string | null;
  created_at: string;
  updated_at: string;
}

export type ExpenseCategory =
  | "Mercadería"
  | "Envíos"
  | "Alquiler / Servicios"
  | "Insumos / Taller"
  | "Publicidad"
  | "Impuestos"
  | "Sueldos / Retiros"
  | "Operativo"
  | "Otros";

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "Mercadería",
  "Envíos",
  "Alquiler / Servicios",
  "Insumos / Taller",
  "Publicidad",
  "Impuestos",
  "Sueldos / Retiros",
  "Operativo",
  "Otros",
];

export interface Expense {
  id: string;
  concepto: string;
  categoria: ExpenseCategory;
  monto: number;
  medio_pago: PaymentMethod;
  proveedor: string | null;
  notas: string | null;
  usuario: string | null;
  fecha: string;
  created_at: string;
}
