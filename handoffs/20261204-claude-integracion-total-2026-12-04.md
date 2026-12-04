# Handoff — Integración total de Pereira 2050 (2026-12-04)

Esta candidata reúne todos los sectores que tienen una entrega verificable. Está en `pending-user-visual-review`: el usuario aprueba la versión. No se hizo push ni merge a `main`.

## Abrir esta versión

```powershell
cd "C:\Users\Usuario Admin\Documents\Pereira2050"
.\p2050.cmd open -Ref claude/integracion-total-2026-12-04
```

`open` construye en un worktree limpio y comprueba `pereira-build-revision` antes de servir. El encabezado de la aplicación muestra el commit.

## Qué entró

| Entrega | Commit de integración | Método |
|---|---|---|
| Pinares–Álamos–UTP (385f3f2) | `385f3f2` | fast-forward sobre 656c11d |
| San José–Pereira Plaza–Movich–Circunvalar (3e8a0a0) | `64a2aed` | merge con 5 conflictos resueltos |
| Cierre de San José (E2E, capturas base, handoff) | `cc9c1c3` | portado del worktree original sin confirmar |
| Terminal de Transportes, microentrega A | `1f53c1a` | portado del worktree original sin confirmar |

Las 11 entregas anteriores siguen en el manifiesto (`docs/consolidation-manifest.json`). Ancestros verificados con `git merge-base --is-ancestor`: 967b573, 656c11d, 385f3f2, 3e8a0a0, 654a723 y bbe3529.

## Conflictos resueltos

- Suplementos del proyecto: `loadWorld` y `parseProject` los aplican en cadena, Pinares–Álamos → relleno de La Rebeca → San José.
- `ModelBuilding`: la Torre OKO y los edificios de la UTP conservan su piso en ladera; los demás modelos aplican el hundimiento de San José.
- `zones.ts`: registra las zonas de San José y Terminal junto a las de Pinares y UTP.
- Pruebas de persistencia: esperan los dos sectores aplicados (`pinares-alamos`, `san-jose-pereira-plaza-v1`).

## Pendiente

- Corredor Terminal: las manzanas de Calle 17, Ciudad Victoria y San Luis–Gaviotas (T3–T5 de `odd/tasks/pereira-2050-corredor-terminal.md`).
- Parque Olaya – Avenida 30 de Agosto: no existe entrega.
- Medición dedicada de San José: Equilibrada midió menos FPS que Alta.

## Worktrees originales

`Pereira 3D-worktrees\pereira-2050-san-jose` y `Pereira 3D-worktrees\corredor-terminal` no se modificaron. Sus cambios sin confirmar siguen allí.

Evidencias, pruebas y rendimiento: `docs/evidence/G1/INTEGRACION-TOTAL-2026-12-04/README.md`.
