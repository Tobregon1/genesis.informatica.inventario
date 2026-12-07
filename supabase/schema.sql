-- ============================================================================
-- GÉNESIS INFORMÁTICA - Esquema de Base de Datos de Inventario (Supabase)
-- Ejecutar este script completo en: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Tabla principal de productos
CREATE TABLE IF NOT EXISTS public.productos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku TEXT UNIQUE,
  nombre TEXT NOT NULL,
  marca TEXT,
  categoria TEXT NOT NULL DEFAULT 'Otros',
  estado TEXT NOT NULL DEFAULT 'Nuevo' CHECK (estado IN ('Nuevo', 'Usado', 'Reacondicionado')),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  stock_minimo INTEGER NOT NULL DEFAULT 2 CHECK (stock_minimo >= 0),
  precio_costo NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (precio_costo >= 0),
  precio_venta NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (precio_venta >= 0),
  proveedor TEXT,
  ubicacion TEXT,
  notas TEXT,
  imagen_url TEXT,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabla de historial de movimientos de stock (entradas, salidas, ajustes)
CREATE TABLE IF NOT EXISTS public.movimientos_stock (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  producto_id UUID NOT NULL REFERENCES public.productos(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('entrada', 'salida', 'ajuste')),
  cantidad INTEGER NOT NULL,
  stock_anterior INTEGER NOT NULL,
  stock_nuevo INTEGER NOT NULL,
  motivo TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Índices para búsquedas rápidas
CREATE INDEX IF NOT EXISTS idx_productos_categoria ON public.productos(categoria);
CREATE INDEX IF NOT EXISTS idx_productos_nombre ON public.productos(nombre);
CREATE INDEX IF NOT EXISTS idx_movimientos_producto_id ON public.movimientos_stock(producto_id);
CREATE INDEX IF NOT EXISTS idx_movimientos_created_at ON public.movimientos_stock(created_at DESC);

-- 4. Trigger automático para actualizar updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_productos_updated_at ON public.productos;
CREATE TRIGGER trigger_productos_updated_at
  BEFORE UPDATE ON public.productos
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 5. Seguridad a nivel de fila (Row Level Security - RLS)
ALTER TABLE public.productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movimientos_stock ENABLE ROW LEVEL SECURITY;

-- Solo usuarios autenticados (tu cuenta de administrador en Supabase Auth) pueden leer y modificar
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

-- 6. Permisos explícitos de tabla para usuarios autenticados y service_role
GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.productos TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.movimientos_stock TO authenticated, service_role;
