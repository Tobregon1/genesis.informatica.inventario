-- ============================================================================
-- GÉNESIS INFORMÁTICA - Migración v3 (Catálogo, Taller/Reparaciones y Gastos)
-- Ejecutar este script en: Supabase Dashboard -> SQL Editor -> New Query
-- Es seguro ejecutarlo sobre una base ya existente (idempotente).
-- ============================================================================

-- 1. Asegurar función handle_updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 2. Configuración de catálogo público y WhatsApp en configuracion
ALTER TABLE public.configuracion
  ADD COLUMN IF NOT EXISTS whatsapp_numero TEXT,
  ADD COLUMN IF NOT EXISTS catalogo_publico BOOLEAN NOT NULL DEFAULT TRUE;

-- 3. Tabla de Órdenes de Servicio Técnico / Reparaciones
CREATE TABLE IF NOT EXISTS public.ordenes_reparacion (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero SERIAL,
  cliente TEXT NOT NULL,
  telefono TEXT,
  equipo TEXT NOT NULL,
  falla TEXT NOT NULL,
  diagnostico TEXT,
  estado TEXT NOT NULL DEFAULT 'Ingresado'
    CHECK (estado IN ('Ingresado', 'En revisión', 'Esperando repuesto', 'Listo', 'Entregado', 'Cancelado')),
  mano_obra NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (mano_obra >= 0),
  repuestos_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_repuestos NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total_repuestos >= 0),
  total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  senia NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (senia >= 0),
  medio_pago TEXT NOT NULL DEFAULT 'Efectivo'
    CHECK (medio_pago IN ('Efectivo', 'Transferencia', 'Tarjeta Débito', 'Tarjeta Crédito', 'USD / Dólar', 'Otro')),
  pagado BOOLEAN NOT NULL DEFAULT FALSE,
  usuario TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ordenes_estado ON public.ordenes_reparacion(estado);
CREATE INDEX IF NOT EXISTS idx_ordenes_created_at ON public.ordenes_reparacion(created_at DESC);

DROP TRIGGER IF EXISTS trigger_ordenes_reparacion_updated_at ON public.ordenes_reparacion;
CREATE TRIGGER trigger_ordenes_reparacion_updated_at
  BEFORE UPDATE ON public.ordenes_reparacion
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 4. Tabla de Gastos del Negocio (Caja / Rentabilidad neta)
CREATE TABLE IF NOT EXISTS public.gastos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  concepto TEXT NOT NULL,
  categoria TEXT NOT NULL DEFAULT 'Operativo'
    CHECK (categoria IN ('Mercadería', 'Envíos', 'Alquiler / Servicios', 'Insumos / Taller', 'Publicidad', 'Impuestos', 'Sueldos / Retiros', 'Operativo', 'Otros')),
  monto NUMERIC(12, 2) NOT NULL CHECK (monto > 0),
  medio_pago TEXT NOT NULL DEFAULT 'Efectivo'
    CHECK (medio_pago IN ('Efectivo', 'Transferencia', 'Tarjeta Débito', 'Tarjeta Crédito', 'USD / Dólar', 'Otro')),
  proveedor TEXT,
  notas TEXT,
  usuario TEXT,
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gastos_fecha ON public.gastos(fecha DESC);
CREATE INDEX IF NOT EXISTS idx_gastos_categoria ON public.gastos(categoria);

-- 5. RLS y permisos explícitos
ALTER TABLE public.ordenes_reparacion ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gastos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Usuarios autenticados gestionan reparaciones" ON public.ordenes_reparacion;
CREATE POLICY "Usuarios autenticados gestionan reparaciones"
  ON public.ordenes_reparacion
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Usuarios autenticados gestionan gastos" ON public.gastos;
CREATE POLICY "Usuarios autenticados gestionan gastos"
  ON public.gastos
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ordenes_reparacion TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.gastos TO authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
