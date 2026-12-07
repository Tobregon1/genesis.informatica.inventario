# Génesis Informática — Sistema de Gestión de Inventario

Software web de control de inventario, precios, márgenes y movimientos de stock diseñado para **Génesis Informática** ([@_genesis.informatica](https://instagram.com/_genesis.informatica)).

## Stack Tecnológico
- **Next.js 14 (App Router) + TypeScript**
- **Tailwind CSS + Lucide Icons**
- **Supabase** (Base de datos PostgreSQL + Autenticación + Row Level Security)

## Funcionalidades incluidas
- Login privado solo con **nombre de usuario y contraseña** (sin pedir correo electrónico) respaldado por Supabase Auth.
- Creación y eliminación de usuarios directamente desde el panel (**Usuarios**), con creación guiada del primer usuario administrador.
- Alta, edición y eliminación de productos (SKU, marca, categoría, estado Nuevo/Usado/Reacondicionado, costo, precio de venta, margen automático, proveedor, ubicación y notas).
- Movimientos rápidos de stock (**Entrada**, **Salida/Venta** y **Ajuste exacto**) con registro automático en el historial.
- Dashboard con métricas en tiempo real (productos, unidades, capital en costo, valor de venta y alertas de stock bajo).
- Búsqueda instantánea y filtros por categoría, estado y nivel de stock.
- Exportación del inventario filtrado a **CSV** (compatible con Excel).

---

## Guía de instalación paso a paso

### 1. Crear el proyecto en Supabase
1. Ingresá a [supabase.com](https://supabase.com) y creá un nuevo proyecto.
2. En el menú izquierdo, andá a **SQL Editor → New query**.
3. Copiá y pegá todo el contenido de `supabase/schema.sql` y hacé clic en **Run**.
4. *(Opcional)* Si querés cargar productos de prueba, ejecutá también `supabase/seed.sql`.

### 2. Configurar variables de entorno
1. En Supabase, andá a **Project Settings → API Keys**.
2. Copiá el **Project URL**, tu **Publishable key** (o `anon` key) y tu **Secret key** (o `service_role` key).
3. En la carpeta del proyecto, creá un archivo `.env.local` (basado en `.env.example`):

```env
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-publishable-o-anon-key
SUPABASE_SECRET_KEY=tu-secret-key
```

### 3. Ejecutar localmente y crear tu primer usuario
```bash
npm install
npm run dev
```
1. Abrí [http://localhost:3000](http://localhost:3000) en tu navegador.
2. Si todavía no hay usuarios en Supabase, la pantalla inicial te va a pedir crear tu **primer usuario administrador** solo con nombre de usuario y contraseña.
3. Una vez adentro, podés crear o eliminar más usuarios desde el botón **Usuarios** en la barra superior (siempre solo con nombre de usuario y contraseña).

### 4. Subir a producción (Vercel)
1. Subí esta carpeta a un repositorio en GitHub.
2. Importá el repositorio en [vercel.com](https://vercel.com).
3. En **Environment Variables**, agregá `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SECRET_KEY`.
4. Hacé clic en **Deploy** y listo: ya lo tenés online desde el celular o la PC.
