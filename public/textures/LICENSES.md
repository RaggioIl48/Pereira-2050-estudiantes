# Textures: provenance and licence

All files in this folder come from Poly Haven and are released under CC0 1.0 Universal
(https://polyhaven.com/license). Attribution is not required.

They were downloaded on 2026-11-12 by `experiments/unity-catedral-urp/pipeline/fetch_polyhaven.ps1`
(2K sources, size and MD5 checked against the Poly Haven API) and resized for the web by
`art/textures/prepare_textures.ps1`: colour and normal maps to 1024 px, ARM maps to 512 px.
`sky_1k.hdr` is the 1K file of the same HDRI, also checked against the API checksum.

| Folder or file | Poly Haven asset | Use |
|---|---|---|
| red_brick_03 | https://polyhaven.com/a/red_brick_03 | Cathedral brick, planters |
| plastered_wall_04 | https://polyhaven.com/a/plastered_wall_04 | Plastered facades |
| concrete_wall_008 | https://polyhaven.com/a/concrete_wall_008 | Concrete, stone trim, curbs, flat roofs |
| roof_tiles_14 | https://polyhaven.com/a/roof_tiles_14 | Clay tile roofs |
| patterned_paving_02 | https://polyhaven.com/a/patterned_paving_02 | Plaza paving |
| cobblestone_floor_08 | https://polyhaven.com/a/cobblestone_floor_08 | Sidewalks |
| asphalt_02 | https://polyhaven.com/a/asphalt_02 | Carriageways |
| sky_1k.hdr | https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky | Sky and image-based lighting |

Each texture folder holds `diff.jpg` (sRGB colour), `normal.jpg` (OpenGL normal map) and
`arm.jpg` (ambient occlusion R, roughness G, metalness B).
