# San José – Pereira Plaza – Movich – Circunvalar: handoff

Fecha: 2026-12-03. Especificación y bitácora: `odd/tasks/san-jose-circunvalar.md`.

## Antes de usar esto

- **El Edificio Invico ya no existe.** Fue dañado por el sismo del 10-ago-2026 y demolido por implosión el 29-nov-2026. Está reconstruido porque el pedido lo incluye, como estado anterior al sismo. Quitarlo es demolerlo en el editor o borrar su ficha en `sanJoseSpecs.ts`.
  Fuentes: [portafolio.co](https://www.portafolio.co/economia/regiones/implosion-del-edificio-invico-en-pereira-asi-fue-el-adios-a-un-icono-de-mas-de-50-anos-507343), [eltiempo.com](https://www.eltiempo.com/colombia/asi-cayo-el-edificio-invico-de-pereira-primer-gran-infraestructura-implosionada-tras-el-terremoto-del-10-de-agosto-3605336), [infobae.com](https://www.infobae.com/colombia/2026/11/29/edificio-invico-en-pereira-ya-fue-demolido-asi-fue-la-implosion-que-pone-fin-al-dolor-del-terremoto-del-10-agosto/).
- Es una aproximación sobre datos abiertos, no un levantamiento. Alturas, pisos, colores y posición de letreros son estimaciones.

## Rama

- Rama `claude/pereira-2050-san-jose-circunvalar`, creada desde `bbe3529` (punta de `codex/pereira-2050-gran-consolidacion`).
- Repositorio: bare `.worktrees/integracion-circunvalar-final-repo` (no el checkout principal).
- Worktree: `Pereira 3D-worktrees/pereira-2050-san-jose`.
- Sin merge ni push.

| Commit | Contenido |
|--------|-----------|
| `c6edee1` | Iglesia San José orientada al este con su frente neogótico |
| `4a42797` | Pereira Plaza (edificio editable nuevo) y Hotel Movich |
| `3e8a0a0` | McDonald's y fachadas de contexto, con Invico |
| (cierre) | E2E del sector, comparativas y este handoff |

## Área intervenida

x 255…530, z 518…748 (metros del mundo); aproximadamente lat 4,8076…4,8097, lon -75,6923…-75,6899. La Rebeca–Comfamiliar, Olaya Herrera y Avenida 30 de Agosto no se tocaron.

## Edificios

### Con modelo Blender

| Edificio | OSM way | Fuente Blender (`art/zones/san-jose/`) | GLB (`public/models/zones/san-jose/`) | Triángulos | KB |
|----------|---------|----------------|-----|-----------:|---:|
| Iglesia San José | 806202994 | `build_iglesia.py` | `iglesia-san-jose.glb` | 10 052 | 663 |
| Hotel Movich | 128799666 | `build_movich.py` | `movich-pereira.glb` | 8 798 | 604 |
| Pereira Plaza | 128799665 | `build_pereira_plaza.py` | `pereira-plaza.glb` | 6 614 | 460 |
| Esquina McDonald's | 652498901 | `build_mcdonalds.py` | `esquina-mcdonalds.glb` | 2 403 | 160 |

Los `.blend` están en `art/zones/san-jose/blend/`. Regenerar:

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --python-exit-code 1 --python art/zones/san-jose/build_san_jose_kit.py
```

Pereira Plaza no estaba en el dataset: entra como suplemento (`src/domain/world/sanJose.data.json`, © OpenStreetMap contributors, ODbL).

### Fachadas de contexto (`FacadeSpec`, `src/domain/world/sanJoseSpecs.ts`)

| Grupo | OSM ways |
|-------|----------|
| Invico (estado anterior al sismo) y anexo | 547107825, 1569582525 |
| Costado norte de Circunvalar | 652498900, 652498902, 652498903, 652498904, 652498906, 652498907 |
| Costado sur de Circunvalar | 1569582524, 1569582523, 1569582522, 547108475, 547108474 |
| Entorno de la iglesia, el hotel y la Calle 15 | 806202892, 1569764239, 1569662275, 1569662280 |

Siguen siendo edificios editables y demolibles.

## Fotografía real, base y escena nueva

Las fotografías no se copian al repositorio por derechos de autor; se enlazan.

| Referencia | Enlace |
|------------|--------|
| Iglesia San José | [Reseña con fotos](https://pereiraysustemploshistoricos.blogspot.com/2009/11/iglesia-san-jose-nuestra-senora-del.html) |
| Calle y entorno | [Mapillary 362768745164532 (2015)](https://www.mapillary.com/app/?pKey=362768745164532) |
| Huella de Pereira Plaza | [OSM way 128799665](https://www.openstreetmap.org/way/128799665) |
| Invico | Notas de prensa enlazadas arriba |

Comparativas base / nueva (misma cámara, compilación de producción): `docs/evidence/san-jose/`.

## Rendimiento

PENDIENTE de medir.

## Pruebas

PENDIENTE de completar.

## Limitaciones

- La altura registrada en los datos no cambió (iglesia 3 m, Invico y McDonald's 9 m). La altura que se ve viene del modelo o de `visualHeightM`; el editor sigue mostrando el dato original.
- Los cuatro edificios con GLB quedan como emblemáticos: el modo estudiante no los demuele y el editor de diseño no los rediseña. El modo avanzado sí puede borrarlos.
- Las colisiones salen de la huella OSM. Lo que el modelo dibuja fuera de ella (tótem, palmas y poste de McDonald's, gradas y marquesinas) no es sólido.
- Pereira Plaza aparece también en proyectos guardados antes de este cambio; si se borra, no vuelve. El formato de persistencia v3 no cambió.
- La zona activa mobiliario de calle, que agrega vehículos estacionados y peatones.
- Dos pruebas existentes (`pinaresAlamos.test.ts`, `proposalFile.test.ts`) cambiaron su lista esperada de sectores aplicados.
- El modelo anterior de la iglesia sigue en el repositorio, sin uso.
- Sin interiores ni fachadas ocultas.

## Cambios en archivos compartidos

`zones.ts` (registro de la zona y `baseDropM`), `cathedralModel.ts` y `ModelBuildingsLayer.tsx` (zócalo en terreno inclinado), `pinaresAlamos.ts` (se extrajo `attachSupplement`), `loadWorld.ts` y `serialize.ts` (aplican el suplemento).
