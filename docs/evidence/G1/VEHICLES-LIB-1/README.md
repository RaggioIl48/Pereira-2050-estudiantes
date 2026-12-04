# Evidencia visual — Biblioteca de Vehículos Urbanos de Pereira 2050 (`VEHICLES-LIB-1`)

**Rama:** `gemini/vehicle-library` (base `a409869`)  
**Motor de captura:** Blender `5.2.2 LTS` (`BLENDER_EEVEE`, `48` muestras TAA, `AgX - Medium High Contrast`, `1280 × 720` px)  
**Convención espacial:** Y-up al exportar glTF (`+Z` frente, `+Y` arriba, `+X` costado izquierdo/conductor, `-X` costado derecho/andén), contacto de llantas en `Y = 0.0000 m`.

## 1. Comparativas de conjunto y articulación

| Captura | Propósito | Archivo |
|---|---|---|
| Comparativa métrica de escala | Contrasta los 4 vehículos lado a lado sobre grilla de `1 m` mirando hacia `+Z` | `lineup-4-vehiculos-escala.png` |
| Demostración de animación de ejes | Aplica giro de dirección (`+22°` en `steer_fl`/`steer_fr` y `+24°` en `steer_front`) y rodadura de ruedas (`+45°` en `+X`) en copia de escena | `animacion-ruedas-giro.png` |

## 2. Vistas individuales por vehículo

| Vehículo | 3/4 Frontal (`+Z` / `-X`) | 3/4 Trasera (`-Z` / `+X`) | Perfil costado andén (`-X`) |
|---|---|---|---|
| **Taxi amarillo urbano** | `taxi-urbano-34-frontal.png` | `taxi-urbano-34-trasera.png` | `taxi-urbano-perfil.png` |
| **Buseta de transporte público** | `buseta-urbana-34-frontal.png` | `buseta-urbana-34-trasera.png` | `buseta-urbana-perfil.png` |
| **Automóvil compacto particular** | `compacto-urbano-34-frontal.png` | `compacto-urbano-34-trasera.png` | `compacto-urbano-perfil.png` |
| **Motocicleta urbana** | `motocicleta-urbana-34-frontal.png` | `motocicleta-urbana-34-trasera.png` | `motocicleta-urbana-perfil.png` |

## 3. Verificación visual realizada

Durante la revisión de las capturas se validó y corrigió:
1. Inclinación real de parabrisas y lunetas en `taxi-urbano` y `compacto-urbano`, junto con arcos de rueda semicirculares sin recortes cuadrados.
2. Visibilidad sobresaliente de faros, parrillas, stops, placas genéricas y cabezote `TAXI`.
3. Rines de aleación de 5 y 6 radios con cavidad oscura rehundida, y rueda doble trasera comercial en `buseta-urbana` (`-X` con puertas plegables de abordaje y rutero LED ámbar).
4. En `motocicleta-urbana`: franja de tanque rojo carmesí, motor refrigerado por aire, parrilla tubular trasera, exosto cromado en costado derecho (`-X`) y horquilla delantera articulada en `steer_front`.
