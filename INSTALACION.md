# Instalación

Funciona en Windows, macOS y Linux. Se necesita un navegador moderno (Chrome, Edge o Firefox) con WebGL2 y un equipo con al menos 8 GB de RAM.

## 1. Instalar las herramientas

| Herramienta | Versión | Comprobar |
|---|---|---|
| [Node.js](https://nodejs.org) (incluye npm) | 20 o más reciente | `node -v` |
| [Git](https://git-scm.com) | cualquiera reciente | `git --version` |
| [Blender](https://www.blender.org) (opcional) | 4.x o más reciente | solo para editar los modelos de `art/` |

## 2. Obtener el proyecto

Si tu docente te dio el enlace del repositorio, primero haz tu copia (*fork*) en GitHub. Después clónala:

```bash
git clone https://github.com/<tu-usuario>/<repositorio>.git
cd <repositorio>
```

La descarga pesa unos 90 MB y ocupa unos 180 MB en disco, más unos 270 MB de dependencias tras `npm ci`.

## 3. Instalar las dependencias y abrir la ciudad

```bash
npm ci
npm run dev
```

Abre la dirección que aparece en la terminal, normalmente `http://localhost:5173`. Si ese puerto está ocupado, usa otro: `npm run dev -- --port 5180`.

La ciudad tarda entre 30 segundos y 2 minutos en cargar la primera vez, según el equipo; con `npm run build` y `npm run preview` carga más rápido. Para detener el servidor, presiona `Ctrl+C` en la terminal.

## 4. Comprobar que todo funciona

```bash
npm run typecheck   # tipos de TypeScript
npm run lint        # estilo de código
npm test            # pruebas unitarias (2 a 4 minutos)
```

Las pruebas de navegador son opcionales y más lentas:

```bash
npx playwright install chromium
npm run test:e2e -- tests/e2e/t1-building-edit.spec.ts
```

Algunas pruebas de `tests/unit/workspace` usan herramientas de Windows; en otros sistemas aparecen como omitidas.

## 5. Versión de producción (opcional)

```bash
npm run build
npm run preview
```

## Problemas frecuentes

| Síntoma | Solución |
|---|---|
| `npm ci` falla con un error de versión | Actualiza Node.js a la versión 20 o más reciente. |
| La página se queda en blanco | Comprueba que tu navegador tiene WebGL2 activo y la aceleración por hardware encendida. |
| La ciudad va lenta | En el panel de la aplicación, baja la calidad a **Equilibrada** o **Baja**. |
| `Port 5173 is in use` | `npm run dev -- --port 5180` |
