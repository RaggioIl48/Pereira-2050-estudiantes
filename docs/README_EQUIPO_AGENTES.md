# Pereira 3D

## Proyecto único · entrada actual

Abrir `/` después de `npm run dev`. Centro, barrios, Matecaña, edición vial y prototipos de vehículos pertenecen a esta misma ciudad y al mismo guardado. No hay que abrir otro proyecto ni usar enlaces especiales para ver las mejoras.

En **Herramientas → Vistas → Vehículos de prueba** se muestran u ocultan los tres modelos de Antigravity dentro de la ciudad. Son prototipos estacionarios, todavía sin tráfico ni rutas de Megabús. Las fachadas e iluminación de su entrega ya están activas por defecto.

Estado y turno: [handoffs/STATE.md](handoffs/STATE.md). Reglas de la ciudad única y respaldos: [docs/UNIFIED_PEREIRA.md](docs/UNIFIED_PEREIRA.md). Los directorios de pruebas, evidencias y encargos forman parte de este repositorio; no son juegos ni versiones independientes.

## Objetivo
Prototipo editable en 3D de Pereira, con el centro, barrios ampliados, Plaza de Bolívar, viaducto y Matecaña, sobre datos abiertos. Permite editar edificios y vías, ver la ciudad en 3D o desde arriba y caminar por ella. Es una aproximación, no cartografía oficial. Estado y plan: `docs/roadmap/G1-prototipo-pereira.md`.

Datos: © OpenStreetMap contributors (ODbL); relieve: Mapzen Terrain Tiles. Se regeneran con `npm run data:build`; la aplicación no se conecta a internet.

## Roles
1. Claude Code — arquitecto, implementador del núcleo (datos, modelo, render, cámaras, recorrido) y revisor.
2. Google Antigravity — implementador de interfaz (paneles, formularios) y pruebas E2E.
3. OpenCode — auditor en solo lectura.
4. Usuario — coordinador y aprobador.

Un solo agente trabaja a la vez, por lotes. Reglas y reparto: `AGENTS.md` y `docs/roadmap/PROTOCOLO-AGENTES.md`. Hoja de ruta: `docs/roadmap/G1-prototipo-pereira.md`.

## Importante: carpeta compartida
Los agentes no comparten conversación: el repositorio y Git son el canal. Cada agente abre este repositorio como proyecto y lee los documentos por su ruta, empezando por `handoffs/STATE.md`. No hace falta adjuntar archivos.

## Stack
React 18 + TypeScript + Vite + Three.js + @react-three/fiber + @react-three/drei + Zustand + Zod.
Pruebas con Vitest, Testing Library y Playwright.

## Cómo ejecutar

### Requisitos previos
- Node.js v18+ (probado en v24)
- npm v9+

### Instalación de dependencias
```bash
npm install
```

### Servidor de desarrollo
```bash
npm run dev
```
Abre en tu navegador `http://localhost:5173`.

### Verificación de tipos y linting
```bash
npm run typecheck
npm run lint
```

### Ejecución de pruebas unitarias y de integración
```bash
npm test
```

### Ejecución de pruebas End-to-End (Playwright)
```bash
npm run test:e2e
```

### Construcción para producción
```bash
npm run build
npm run preview
```

## Nota sobre precisión geográfica
Esta maqueta es una representación conceptual y estilizada para propósitos de diseño y prueba del editor paramétrico urbano. No pretende ser una reproducción geodésica o cartográfica exacta de la ciudad de Pereira.
