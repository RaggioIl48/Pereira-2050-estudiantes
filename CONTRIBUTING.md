# Cómo contribuir

Cada cambio se hace en una **rama** propia y llega al proyecto por medio de un **pull request** (PR). El docente lo revisa antes de incorporarlo. Nadie trabaja directamente sobre `main`.

## El flujo en 6 pasos

1. **Haz tu copia (*fork*)** del repositorio en GitHub y clónala ([INSTALACION.md](INSTALACION.md)).
2. **Enlaza el repositorio original** como `upstream`. Se hace una sola vez:

   ```bash
   git remote add upstream https://github.com/<docente>/<repositorio>.git
   ```

3. **Crea una rama** desde un `main` actualizado:

   ```bash
   git switch main
   git pull upstream main
   git switch -c <tipo>/<tu-nombre>-<tema>
   ```

   Por ejemplo: `feat/laura-parque-olaya` o `fix/juan-arbol-flotante`.

4. **Trabaja y guarda tus cambios** en commits pequeños, cada uno con un mensaje que diga qué cambia:

   ```bash
   git add <archivos>
   git commit -m "feat(olaya): add the park footprint and its trees"
   ```

5. **Comprueba** que todo sigue funcionando:

   ```bash
   npm run typecheck
   npm run lint
   npm test
   ```

6. **Sube tu rama y abre el PR:**

   ```bash
   git push -u origin <tu-rama>
   ```

   En GitHub, pulsa **Compare & pull request** y completa la plantilla.

## Reglas del proyecto

- **Un tema por PR.** Un sector, una corrección o una mejora. Los PR pequeños se revisan antes.
- **Los datos son la fuente.** Edificios y vías son datos con un identificador estable; la geometría 3D se genera a partir de ellos. No dibujes a mano una malla que reemplace un dato.
- **Nada de precisión inventada.** Lo estimado se marca como estimado y cada dato nuevo dice de dónde viene.
- **Agrega pruebas** con el comportamiento nuevo, en `tests/unit` o en `tests/e2e`.
- **Modelos 3D:** guarda la fuente `.blend` y su script en `art/`, y el `.glb` exportado en `public/models/`. Cada GLB debe pesar menos de 10 MB, con las texturas incrustadas y sin compresión Draco.
- **Archivos grandes:** GitHub rechaza archivos de más de 100 MB. Si uno pasa de 20 MB, consúltalo antes con el docente.
- **Imágenes y fotografías:** usa solo material propio o con licencia libre (CC0, CC-BY), y escribe la fuente y la licencia en el PR. No subas fotos copiadas de internet ni datos personales.
- **Capturas de pantalla:** las pruebas guardan capturas en `docs/evidence`. Esas imágenes no se suben al repositorio; adjúntalas al PR si sirven para la revisión.
- **Nunca** subas contraseñas, claves de API ni archivos `.env`.

## Mensajes de commit

Formato: `tipo(alcance): descripción`, en inglés y en presente.

| Tipo | Uso |
|---|---|
| `feat` | algo nuevo: un sector, un edificio o una herramienta |
| `fix` | corrección de un error |
| `docs` | solo documentación |
| `test` | solo pruebas |
| `refactor` | reorganizar código sin cambiar su comportamiento |

## Mantener tu rama al día

```bash
git switch main
git pull upstream main
git switch <tu-rama>
git merge main
```

Si aparecen conflictos, resuélvelos, vuelve a correr las pruebas y haz un commit. Si no sabes cómo resolverlos, pide ayuda en el PR.

## Revisión

El docente revisa cada PR y puede pedir cambios. Respóndelos con nuevos commits en la misma rama: el PR se actualiza solo. El docente es quien integra los PR aprobados en `main`.
