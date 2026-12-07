-- ============================================================================
-- GÉNESIS INFORMÁTICA - Esquema Completo de Base de Datos (Supabase)
-- Ejecutar este script en: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Trigger automático para updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 2. Tabla principal de productos
CREATE TABLE IF NOT EXISTS public.productos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku TEXT UNIQUE,
  nombre TEXT NOT NULL,
  marca TEXT,
  categoria TEXT NOT NULL DEFAULT 'Otros',
  estado TEXT NOT NULL DEFAULT 'Nuevo' CHECK (estado IN ('Nuevo', 'Usado', 'Reacondicionado')),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  stock_minimo INTEGER NOT NULL DEFAULT 2 CHECK (stock_minimo >= 0),
  moneda TEXT NOT NULL DEFAULT 'ARS' CHECK (moneda IN ('ARS', 'USD')),
  precio_costo NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (precio_costo >= 0),
  precio_venta NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (precio_venta >= 0),
  precio_costo_usd NUMERIC(12, 2),
  precio_venta_usd NUMERIC(12, 2),
  proveedor TEXT,
  ubicacion TEXT,
  notas TEXT,
  imagen_url TEXT,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabla de historial de movimientos de stock (entradas, salidas, ajustes)
CREATE TABLE IF NOT EXISTS public.movimientos_stock (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  producto_id UUID NOT NULL REFERENCES public.productos(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('entrada', 'salida', 'ajuste')),
  cantidad INTEGER NOT NULL,
  stock_anterior INTEGER NOT NULL,
  stock_nuevo INTEGER NOT NULL,
  motivo TEXT,
  usuario TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Configuración general (cotización USD y margen por defecto)
CREATE TABLE IF NOT EXISTS public.configuracion (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  cotizacion_usd NUMERIC(12, 2) NOT NULL DEFAULT 1200 CHECK (cotizacion_usd > 0),
  margen_default NUMERIC(6, 2) NOT NULL DEFAULT 35 CHECK (margen_default >= 0),
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.configuracion (id, cotizacion_usd, margen_default)
VALUES (1, 1200, 35)
ON CONFLICT (id) DO NOTHING;

-- 5. Tabla de ventas y ganancias reales
CREATE TABLE IF NOT EXISTS public.ventas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  producto_id UUID REFERENCES public.productos(id) ON DELETE SET NULL,
  producto_nombre TEXT NOT NULL,
  producto_sku TEXT,
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  precio_costo_unitario NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (precio_costo_unitario >= 0),
  precio_venta_unitario NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (precio_venta_unitario >= 0),
  total_venta NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ganancia_neta NUMERIC(12, 2) NOT NULL DEFAULT 0,
  medio_pago TEXT NOT NULL DEFAULT 'Efectivo'
    CHECK (medio_pago IN ('Efectivo', 'Transferencia', 'Tarjeta Débito', 'Tarjeta Crédito', 'USD / Dólar', 'Otro')),
  cliente TEXT,
  notas TEXT,
  usuario TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Índices para búsquedas rápidas
CREATE INDEX IF NOT EXISTS idx_productos_categoria ON public.productos(categoria);
CREATE INDEX IF NOT EXISTS idx_productos_nombre ON public.productos(nombre);
CREATE INDEX IF NOT EXISTS idx_movimientos_producto_id ON public.movimientos_stock(producto_id);
CREATE INDEX IF NOT EXISTS idx_movimientos_created_at ON public.movimientos_stock(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ventas_created_at ON public.ventas(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ventas_producto_id ON public.ventas(producto_id);
CREATE INDEX IF NOT EXISTS idx_ventas_medio_pago ON public.ventas(medio_pago);

-- 7. Triggers de updated_at
DROP TRIGGER IF EXISTS trigger_productos_updated_at ON public.productos;
CREATE TRIGGER trigger_productos_updated_at
  BEFORE UPDATE ON public.productos
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_configuracion_updated_at ON public.configuracion;
CREATE TRIGGER trigger_configuracion_updated_at
  BEFORE UPDATE ON public.configuracion
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 8. Seguridad a nivel de fila (Row Level Security - RLS)
ALTER TABLE public.productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movimientos_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.configuracion ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ventas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Usuarios autenticados gestionan productos" ON public.productos;
CREATE POLICY "Usuarios autenticados gestionan productos"
  ON public.productos
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Usuarios autenticados gestionan movimientos" ON public.movimientos_stock;
CREATE POLICY "Usuarios autenticados gestionan movimientos"
  ON public.movimientos_stock
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Usuarios autenticados gestionan configuracion" ON public.configuracion;
CREATE POLICY "Usuarios autenticados gestionan configuracion"
  ON public.configuracion
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Usuarios autenticados gestionan ventas" ON public.ventas;
CREATE POLICY "Usuarios autenticados gestionan ventas"
  ON public.ventas
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 9. Permisos explícitos de tabla para usuarios autenticados y service_role
GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.productos TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.movimientos_stock TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.configuracion TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ventas TO authenticated, service_role;

-- 10. Bucket de Storage para fotos de productos
INSERT INTO storage.buckets (id, name, public)
VALUES ('productos-fotos', 'productos-fotos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Lectura publica de fotos de productos" ON storage.objects;
CREATE POLICY "Lectura publica de fotos de productos"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'productos-fotos');

DROP POLICY IF EXISTS "Usuarios autenticados suben fotos de productos" ON storage.objects;
CREATE POLICY "Usuarios autenticados suben fotos de productos"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'productos-fotos');

DROP POLICY IF EXISTS "Usuarios autenticados actualizan fotos de productos" ON storage.objects;
CREATE POLICY "Usuarios autenticados actualizan fotos de productos"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'productos-fotos');

DROP POLICY IF EXISTS "Usuarios autenticados eliminan fotos de productos" ON storage.objects;
CREATE POLICY "Usuarios autenticados eliminan fotos de productos"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'productos-fotos');
