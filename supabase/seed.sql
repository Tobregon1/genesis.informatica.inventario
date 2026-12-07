-- ============================================================================
-- DATOS DE EJEMPLO (Opcional) - Génesis Informática
-- Podés ejecutar esto después de schema.sql para probar el sistema con datos reales
-- ============================================================================

INSERT INTO public.productos (sku, nombre, marca, categoria, estado, stock, stock_minimo, precio_costo, precio_venta, proveedor, ubicacion, notas)
VALUES
  ('SSD-KING-480', 'SSD Kingston A400 480GB SATA', 'Kingston', 'Almacenamiento', 'Nuevo', 8, 3, 38000, 56000, 'Distribuidora Tech', 'Estante A1', 'Garantía 12 meses'),
  ('SSD-NVME-1TB', 'SSD NVMe M.2 1TB Gen4', 'WD', 'Almacenamiento', 'Nuevo', 4, 2, 72000, 105000, 'Distribuidora Tech', 'Estante A1', 'Ideal upgrades notebooks y PC'),
  ('RAM-DDR4-8G', 'Memoria RAM 8GB DDR4 3200MHz', 'Crucial', 'Memorias RAM', 'Nuevo', 6, 3, 21000, 34000, 'Mayorista PC', 'Estante A2', 'Desktop DIMM'),
  ('RAM-SODIMM-8G', 'Memoria RAM Notebook 8GB DDR4 3200MHz', 'Kingston', 'Memorias RAM', 'Nuevo', 2, 2, 22500, 36000, 'Mayorista PC', 'Estante A2', 'SODIMM para notebooks'),
  ('INS-PASTA-MX4', 'Pasta Térmica Arctic MX-4 4g', 'Arctic', 'Insumos y Repuestos', 'Nuevo', 5, 2, 9500, 16500, 'Importadora Sur', 'Cajón Taller', 'Uso en mantenimiento y venta'),
  ('PER-MOUSE-G203', 'Mouse Gamer G203 Lightsync Negro', 'Logitech', 'Periféricos', 'Nuevo', 3, 2, 29000, 45000, 'Distribuidora Tech', 'Vitrina 1', 'RGB cableado'),
  ('GPU-RTX3060-12', 'Placa de Video RTX 3060 12GB', 'MSI', 'Placas de Video', 'Usado', 1, 1, 240000, 330000, 'Toma en parte de pago', 'Vitrina 2', 'Testeada con FurMark, excelente estado')
ON CONFLICT (sku) DO NOTHING;
