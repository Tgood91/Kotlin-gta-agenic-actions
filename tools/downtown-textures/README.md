# Downtown materials

Builds the WebP materials in `src/assets/downtown` from the PBR maps in `maps/`.

- `npm install && node build.mjs` rebuilds the game materials.
- `node build.mjs <folder>` first refreshes `maps/` from new PNGs named `brick-albedo.png`, `brick-normal-gl.png` and so on.

Brick, pavers, asphalt, slate, canvas and denim dress the streets; denim, canvas, leather, carbon and steel dress the street vehicles. Each surface has albedo, normal (OpenGL and DirectX), height, roughness and ambient occlusion. The game uses all but the DirectX normal, which is there for Unreal. Height is rebuilt from the OpenGL normal map and darkens mortar, cracks and weave.

The photos come from `src/assets/images`; the maps were made with Rengi Forge.
