# Evidencia visual — Biblioteca de Elementos Urbanos Reutilizables (`URBAN-ELEMENTS-1`)

**Rama:** `gemini/urban-elements` (worktree `.worktrees/gemini-urban-elements`, base `892f9cb`)  
**Motor de render:** Blender `5.2.2 LTS` (`BLENDER_EEVEE`, `1280 × 720`, iluminación diurna calibrada + escala métrica en suelo)  
**Nota de entorno:** Servidor Blender MCP no conectado en esta sesión; las capturas se produjeron de forma determinista mediante `art/urban-elements/studio_render.py`.

## Índice de capturas

| Archivo | Contenido | Propósito QA |
|---|---|---|
| [`lineup-general-escala.png`](./lineup-general-escala.png) | Los 23 activos dispuestos por filas a escala métrica real | Proporción comparada entre árboles, luminarias, paraderos, semáforos, señales, mobiliario y elementos comerciales |
| [`pkg-01-paraderos.png`](./pkg-01-paraderos.png) | `paradero-barrial-poste`, `paradero-avenida-cubierto` | Legibilidad de placas/mapas sin marcas, vidrio translúcido `GlassRail`, banca y bahía accesible |
| [`pkg-02-semaforos-senales.png`](./pkg-02-semaforos-senales.png) | 3 semáforos + 3 señales viales colombianas | Proporciones de postes, ménsula volada `-X` >5 m de gálibo y viseras |
| [`pkg-02-senales-detalle.png`](./pkg-02-senales-detalle.png) | Primer plano de semáforo peatonal, `PARE`, preventiva cruce y límite `30` | Verificación sin espejado ni inversión de UVs y pictogramas nítidos |
| [`pkg-03-arboles-pereira.png`](./pkg-03-arboles-pereira.png) | `arbol-guayacan-amarillo`, `arbol-guayacan-rosado`, `arbol-urbano-alcorque` | Silueta orgánica de copas pereiranas, gálibo peatonal `>= 2.4 m` y alcorque rasante |
| [`pkg-04-luminarias.png`](./pkg-04-luminarias.png) | `luminaria-residencial-brazo`, `luminaria-avenida-simple`, `luminaria-avenida-doble` | Alturas escalonadas (7.5 / 9.5 / 10.5 m), brazos curvos y ópticas LED |
| [`pkg-05-mobiliario-publico.png`](./pkg-05-mobiliario-publico.png) | Punto ecológico (3 canecas), cicloparqueadero, jardinera compacta, baranda, hidrante | Código de colores Res. 2184, arcos galvanizados y mobiliario no duplicado |
| [`pkg-06-elementos-comerciales.png`](./pkg-06-elementos-comerciales.png) | Vitrina modular, caja de luz, aviso bandera doble cara y acceso con toldo sobre muro de prueba | Acople plano a fachada `min.z = 0.000 m`, legibilidad sin marcas comerciales y transparencia de vitrina |
