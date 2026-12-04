# Place a Blender building in Pereira 3D

You can import a building as an editable exterior model. Its geometry and materials travel inside the local project, including JSON exports and browser autosave. No account, upload or remote asset server is used.

## Export and place

1. In Blender, select the building. Set its dimensions in metres and apply the intended transforms.
2. Choose **File → Export → glTF 2.0** and the **glTF Binary (.glb)** format. Export the selected objects with their materials and embedded textures. Disable Draco/Meshopt/KTX2 compression. Keep the file below **10 MB**; simplify geometry and textures when needed.
3. In Pereira 3D, open the toolbox, expand **Archivo**, and choose **Añadir edificio de Blender (.glb)**.
4. The app places the model in a free location near the selected building or last visited place, selects it, and centres the view there. With no selection/place, it searches near the centre.
5. In **Propiedades**, adjust X/Z, rotation, width, depth and height. You can also drag it, duplicate it, demolish it, undo and redo.
6. Use **Exportar** for a portable project backup. The normal **Importar** button restores that JSON project; the GLB button adds a building without replacing the city.

## What is supported

| Topic | Current behaviour |
|---|---|
| Geometry and colour | The active GLB scene is shown with its own materials and textures. |
| Placement | The source bounding box is centred horizontally and its bottom is placed on the ground. Exported object origins can be offset. |
| Scale | Dimensions are read from the model, fitted within the editor's 1–200 m range and remain editable. Very thin axes are expanded to the 1 m minimum. |
| Duplication and save | Buildings reference one embedded resource; duplicating a building does not duplicate its GLB in the catalog. |
| Walking | Collision uses the building's rectangular footprint. Doors and openings in the model are visual; there is no interior navigation yet. |
| Files | GLB 2.0 with embedded resources, up to 10 MB per model. Separate `.blend`, `.gltf`, `.bin` or texture files and external URLs are not loaded. |

Imported models are separate scene objects, so complex models or many imports can reduce frame rate. Use simple geometry and modest texture sizes. The normal city still uses merged geometry; facade windows, entrances and bands are painted in its material rather than added as thousands of meshes.

## Walkable plazas and roads

Every area classified as `plaza` is levelled, including parks stored with that type. Adjacent plaza components share a level, and the terrain blends back over 60 m outside a grid-cell border. The median boundary height is an estimate used for playability. This is not an official geographic correction, and the original `terrain.bin` is unchanged.

The visible terrain, ordinary roads, building bases and walking all use the resulting height surface. Bridge ridge removal happens before plaza levelling; downhill-water corrections remain afterwards. Areas far from plazas retain their prior terrain.

Roads now have contrasting edges and dashed central markings on motor roads wide enough to receive them. Markings follow road-node edits and bridge decks. They are schematic decoration, not surveyed lane or junction geometry.
