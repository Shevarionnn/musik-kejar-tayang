# Living Worlds — Locked Engine Catalog (`_locked_v1`)

> **READ-ONLY GOLDEN MASTER** — Snapshot locked on 2026-12-02 covering all 12 approved visual engines (`4 Original + 8 Three.js 3D`).
> To modify or experiment, edit files in `living-worlds/` (working copy) — never unlock `_locked_v1/`.

## 1. 12 Locked Visual Engines (`baseWorld`)

| # | Engine ID | Tech Stack | Visual Theme | Default `hudMode` | Verified Output / Preview |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `meadow_wind` | Three.js `Sky.js`, 35k instanced grass + wind/backscatter shader, fireflies, `EffectComposer` + `UnrealBloomPass` | Rolling golden hills → twilight → starry firefly meadow | `pomodoro` | `exports/CH-A/v1_meadow_wind.mp4` |
| 2 | `ocean_clouds` | Custom GLSL volumetric sunset-to-moonlit clouds, ocean specular reflection, jittered starfield | Endless sunset clouds drifting over glowing sea | `breathing` | `exports/CH-B/v1_ocean_clouds.mp4` |
| 3 | `rain_glass_city` | Custom GLSL parallax glass raindrops/trails + refracted city bokeh, lightning, traffic streaks | Cozy rain-streaked window looking over night city | `window` | `exports/CH-C/v1_rain_glass.mp4` |
| 4 | `aurora_lake` | Custom GLSL northern lights aurora curtains + alpine silhouettes & mirror lake | Northern lights dancing over still alpine lake | `reading` | `exports/CH-D/v1_aurora_lake.mp4` |
| 5 | `misty_forest` | Three.js `Sky`, `Water`, `ImprovedNoise`, 2,100 instanced 3-tier pines, volumetric sunbeams, mist | Mountain pine valley, winding river & sunbeams | `pomodoro` | `exports/previews/preview_1_misty_forest.png` |
| 6 | `canyon_dusk` | Three.js `Sky`, `Water`, `ImprovedNoise` terraced mesas, sedimentary strata, 320 buttes | Red-rock canyon cliffs & golden dusk river | `pomodoro` | `exports/previews/preview_2_canyon_dusk.png` |
| 7 | `desert_cosmos` | Three.js `ImprovedNoise` ridged sand dunes, normal-mapped ripples, custom Milky Way & moon dome | Sahara twilight dunes under diagonal Milky Way | `breathing` | `exports/previews/preview_3_desert_cosmos.png` |
| 8 | `nebula_drift` | Three.js 6,500 deep stars, 84 translucent 3D nebula sprites, ringed banded gas giant | Volumetric deep-space nebula corridor & exoplanet | `breathing` | `exports/previews/preview_4_nebula_drift.png` |
| 9 | `neon_transit` | Three.js `Water`, 380 emissive skyscrapers, neon crown strips, bridge traffic, 1,600 line rain | Cyberpunk rainy harbor skyline & moving bridge lights | `window` | `exports/previews/preview_5_neon_transit.png` |
| 10 | `snow_cabin` | Three.js `Sky`, `Water`, `ImprovedNoise` alpine peaks, glowing timber cabin + chimney smoke, 1,300 snowy pines | Warm lakeside timber cabin, snowstorm & mountain peaks | `window` | `exports/previews/preview_6_snow_cabin.png` |
| 11 | `deep_caustics` | Three.js custom Voronoi seabed caustics, Snell's window surface, god-rays, tapered swaying kelp, reef, fish | Underwater coral sanctuary with sunlight shafts | `reading` | `exports/previews/preview_7_deep_caustics.png` |
| 12 | `sakura_lantern` | Three.js `Water`, vermilion Torii gate, forked sakura trees with blossom clusters, 82 lanterns, oval petals | Moonlit Kyoto shrine pond & floating/sky lanterns | `reading` | `exports/previews/preview_8_sakura_lantern.png` |

## 2. How to Reuse These Engines for New Channels / Projects

### A. Quick Parameter Variation (No Code Edit — `worlds.json` only)
Add any new preset entry to `living-worlds/worlds.json`:
- `baseWorld`: pick any of the 12 engine IDs above.
- `hudMode`: `'pomodoro' | 'breathing' | 'window' | 'reading'`.
- `cameraArc`: `'cinematic_4act' | 'reverse_arc' | 'aerial_sweep' | 'intimate_drift'`.
- `colorShift`: numeric tint offset (e.g. `-0.3 .. +0.3`).
- `title`, `subtitle`, `barLabel`, `tagLabel`, `quoteOffset`: per-video HUD text & card offset.

### B. Fast Preview & GPU Render Commands
- **Snapshot previews (`1280×720` PNG):**
  `node living-worlds/snapshot.mjs`
- **Single full 60m WebCodecs GPU render (`1280×720 @ 24fps`):**
  `node living-worlds/render.mjs --world=<worldId> --out=<path.mp4> --fps=24 --dur=3600`
- **Mux custom audio track onto rendered video (stream copy video):**
  `ffmpeg -i <video.mp4> -i <audio.mp3> -map 0:v -map 1:a -c:v copy -c:a aac -shortest -movflags +faststart <final.mp4>`

### C. Required Companion Assets (Must Exist in Workspace Root)
- `V04-cozy-room/node_modules/three/` (`three@0.183.2` + `examples/jsm/`)
- `V02-night-street/node_modules/playwright/` (`playwright`)
