-- ============================================================================
-- GÉNESIS INFORMÁTICA - Migración v2 (USD, Ventas, Fotos y Auditoría)
-- Ejecutar este script completo en: Supabase Dashboard -> SQL Editor -> New Query
-- Es seguro ejecutarlo sobre una base ya existente (idempotente).
-- ============================================================================

-- 1. Función de updated_at y configuración general (cotización USD y margen por defecto)
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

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

DROP TRIGGER IF EXISTS trigger_configuracion_updated_at ON public.configuracion;
CREATE TRIGGER trigger_configuracion_updated_at
  BEFORE UPDATE ON public.configuracion
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 2. Columnas de soporte USD en productos
ALTER TABLE public.productos
  ADD COLUMN IF NOT EXISTS moneda TEXT NOT NULL DEFAULT 'ARS',
  ADD COLUMN IF NOT EXISTS precio_costo_usd NUMERIC(12, 2),
  ADD COLUMN IF NOT EXISTS precio_venta_usd NUMERIC(12, 2);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'productos_moneda_check'
  ) THEN
    ALTER TABLE public.productos
      ADD CONSTRAINT productos_moneda_check CHECK (moneda IN ('ARS', 'USD'));
  END IF;
END $$;

-- 3. Auditoría de usuario en movimientos de stock
ALTER TABLE public.movimientos_stock
  ADD COLUMN IF NOT EXISTS usuario TEXT;

-- 4. Tabla de ventas y ganancias reales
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

CREATE INDEX IF NOT EXISTS idx_ventas_created_at ON public.ventas(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ventas_producto_id ON public.ventas(producto_id);
CREATE INDEX IF NOT EXISTS idx_ventas_medio_pago ON public.ventas(medio_pago);

-- 5. RLS y permisos explícitos
ALTER TABLE public.configuracion ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ventas ENABLE ROW LEVEL SECURITY;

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

GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.productos TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.movimientos_stock TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.configuracion TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ventas TO authenticated, service_role;

-- 6. Bucket de Storage para fotos de productos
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
