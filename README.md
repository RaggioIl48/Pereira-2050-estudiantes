# Pereira 2050

Pereira 2050 es una ciudad 3D editable de Pereira (Colombia), hecha con datos abiertos, que se usa en el aula. Se puede recorrer a pie o en carro, mirar desde el aire, editar edificios, vías y árboles, y guardar propuestas de ciudad.

> Es una aproximación, no cartografía oficial. Las alturas sin dato son estimaciones y la aplicación las marca así.

## Empezar en 3 pasos

1. Instala **Node.js 20 o más reciente** y **Git**. [INSTALACION.md](INSTALACION.md) explica cómo.
2. En una terminal, dentro de esta carpeta:

   ```bash
   npm ci
   npm run dev
   ```

3. Abre la dirección que muestra la terminal (normalmente `http://localhost:5173`). La ciudad tarda entre 30 segundos y 2 minutos en cargar la primera vez.

Para proponer cambios, lee [CONTRIBUTING.md](CONTRIBUTING.md).

## Qué se puede hacer

| Quiero… | Dónde |
|---|---|
| Ir a un sector | Panel izquierdo, **Ir a un lugar** |
| Cambiar de cámara | Barra superior: **Orbital**, **Cenital**, **Peatonal**, **Conducir** (Shift+1 a Shift+4) |
| Editar la ciudad | **Editar mi propuesta** |
| Guardar o compartir una propuesta | **Guardar propuesta** y **Entregar: descargar archivo** |

Guía completa para el aula: [docs/GUIA-DEL-USUARIO.md](docs/GUIA-DEL-USUARIO.md) y [docs/EDITOR_EDUCATIVO_2050.md](docs/EDITOR_EDUCATIVO_2050.md).

## Sectores incluidos

Plaza de Bolívar y viaducto, Ciudad Victoria, Gobernación, Circunvalar, La Rebeca y Comfamiliar, Parque Arboleda, Parque de la Libertad, Parque El Lago, Pinares–Álamos–UTP, San José–Pereira Plaza y la Terminal de Transportes. El detalle de cada entrega está en [docs/consolidation-manifest.json](docs/consolidation-manifest.json).

Siguen pendientes Parque Olaya y los tramos de Calle 17 y Ciudad Victoria del corredor de la Terminal.

## Cómo está hecho

React 18, TypeScript, Vite y Three.js (con @react-three/fiber), más Zustand y Zod. Las pruebas usan Vitest y Playwright. La ciudad se carga desde datos editables: cada edificio y cada vía tienen un identificador estable, y la geometría se genera a partir de esos datos.

| Carpeta | Contenido |
|---|---|
| `src/` | Código de la aplicación: dominio, escena 3D, interfaz y persistencia |
| `public/data/` | Datos de la ciudad: OpenStreetMap y relieve |
| `public/models/` | Modelos GLB que usa la aplicación |
| `art/` | Fuentes de Blender y scripts que generan esos modelos |
| `tests/` | Pruebas unitarias (`tests/unit`), de integración y de navegador (`tests/e2e`) |
| `scripts/` | Construcción de datos, mediciones y herramientas del equipo docente |
| `docs/` | Documentación, decisiones y evidencias en texto |

Algunas carpetas (`handoffs/`, `odd/`, `prompts/`, `reviews/`, `docs/roadmap/`, `scripts/workspace/`) son el registro del equipo que desarrolló el proyecto. No hace falta usarlas para trabajar; [docs/README_EQUIPO_AGENTES.md](docs/README_EQUIPO_AGENTES.md) las explica.

## Datos y créditos

- Geometría: © colaboradores de OpenStreetMap, con licencia [ODbL](https://www.openstreetmap.org/copyright).
- Relieve: Mapzen Terrain Tiles (incluye SRTM y otras fuentes).
- Huellas de construcción en La Rebeca: AMCO, Construcción 2026, a través del portal geográfico de Pereira.
- Texturas: [Poly Haven](https://polyhaven.com), CC0. Ver [public/textures/LICENSES.md](public/textures/LICENSES.md).
- Modelos y texturas de `art/`: creados para este proyecto.

La aplicación muestra estos créditos en la parte inferior de la pantalla y no se conecta a internet mientras funciona.

## Licencia

Pendiente: el responsable del proyecto elegirá la licencia antes de publicarlo. Mientras tanto, todos los derechos quedan reservados al autor.
