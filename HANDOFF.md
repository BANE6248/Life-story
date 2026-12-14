# Life Story — Handoff for Claude Code

Read this first, then `CLAUDE.md` (architecture, conventions, testing). Owner: David Wilson. He has **no PC**: everything is built and tested in the cloud workspace, and the deliverable is a signed Android APK for his Samsung Galaxy S22 Ultra. Long text goes to him as plain `.txt` (easy to copy on a phone).

## Goal
Build a Sims-4-style 3D life sim for Android in **Godot 4.7** with the best graphics we can get and full gameplay. Customization should lean toward women, with lots of hair and clothes. Gameplay covers needs, jobs, relationships, pets, clubs, gyms, weight and muscle changes, build/buy, and travel. Activities should have **mini-games**.

## Repo map (short)
- `game/`: the Godot project. The main scene is `scenes/game.tscn` → `scripts/game/game.gd`.
  - `scripts/core/`: autoloads `D` (data), `G` (state/save), `Lots`, `Sim`, `Acts`, `Life`, `Sfx`. This is the gameplay port of `legacy/web/src/*.js`.
  - `scripts/char/`: `Avatar`, `BodyData`, `ProxyAsset`, `CharAssets`, `Looks` (MakeHuman characters).
  - `scripts/world/`: `LotWorld` (world.gd), `ObjBuilder`, `SimView`, `PetView`.
  - `scripts/ui/`: `UIK` (theme), `Hud`, `Phone`, `CasScreen`, `BuyBuild`, `TitleScreen`, `Portraits`, `MiniGame`.
- `tools/setup.sh`: installs Godot 4.7, the export templates, the Android SDK bits, lavapipe/Xvfb and the Python deps.
- `tools/export_apk.sh`: exports `build/LifeStory.apk`.
- `tools/pipeline/`: the asset pipeline: bodies, faces, wearables, animation retargeting, and `pack_models.py` (Poly Haven → gltfpack).
- `legacy/web/`: the old Three.js version. Its `src/*.js` is the gameplay spec.

## Environment bootstrap (fresh container)
Use the personal cloud environment **life-story** (it allows `files2.makehumancommunity.org`, where the clothing packs live; the Default environment blocks it).
1. `bash tools/setup.sh` (Godot 4.7, Android templates/build-tools, lavapipe/Xvfb, Python deps, keystore `~/lifestory.jks`). **Never commit keystores or passwords.**
2. Pipeline paths: `mkdir -p /home/claude && ln -sfn $PWD/game /home/claude/ls && ln -sfn $PWD/tools/pipeline /home/claude/pipe` (from the repo root).
3. **Wearables are NOT in git** (`game/assets/wear/`, ~760 MB). Regenerate (~45 min, mostly the 3.1 GB download):
   - `bash tools/pipeline/fetch_sources.sh`
   - `cd /home/claude/pipe && python3 build_proxies.py && bash convert_packs.sh` → catalog of 519 items
   - from the repo root: `PYTHONPATH=tools/pipeline python3 tools/pipeline/apk_curate.py` (texture import settings + export exclusions). `game/data/wardrobe.json` (430 items) is committed; `curate_wear.py` regenerates it.
4. `godot --headless --path game --import` once after asset changes.
5. Smoke test: `game/tests/gshot.sh g1.png quick wait=6` prints `SAVED …`; look at the PNG.

## Building the APK
- `bash tools/export_apk.sh <versionCode> <versionName>` → `build/LifeStory.apk`. It fails if body data (`.fit`) or any wardrobe mesh (`.prx`) is missing from the APK.
- **The game reads `.fit`/`.prx` itself**, so `export_presets.cfg` needs `include_filter="*.fit,*.prx"` (missing = crash on New Game, which shipped in alpha 0.1).
- Before sending, test the packaged build like the phone runs it: `godot --headless --path game --export-pack "Android" /tmp/a.pck`, then from an empty folder `xvfb-run -a godot --main-pack /tmp/a.pck -- out=/tmp/x.png wait=4 'press=New Game|Done|OK|Furnished' step=5`.
- The upload limit for sending files to David is **400 MiB**. Alpha 0.1.3 is 350 MiB (clothing textures WebP q0.65, props/floors/chars WebP).
- The signing key lives only in this container (`~/lifestory.jks`). A new container makes a new key, and David must uninstall before installing a build signed with a different key.
- Released: 0.1-alpha (versionCode 1, crashed on New Game), 0.1.1-alpha (versionCode 2), 0.1.2-alpha (versionCode 3, 2026-12-14, unplayable: menu lag), 0.1.3-alpha (versionCode 4, 2026-12-14, performance), 0.1.4-alpha (versionCode 5, 2026-12-14, loading bars, readable UI, hair).

## Testing / screenshots (no GPU; lavapipe software Vulkan)
`game/tests/gshot.sh out.png quick wait=6 [focus=5] [sel=1] [hour=20] [dump] [stats] [ui=cas|casnew|phone|map|menu|buy|build|pie|objpie|mini:<kind>] [zoom=face] [tab=makeup] [press="New Game|Done|OK"] [cam=yaw,pitch,dist]`
- About 2.5 minutes per run; run at most 2 in parallel or raise `TMO=700`, or they time out.
- `press=` taps visible buttons whose label contains each text, in order (end-to-end flows). `stats` prints draw calls/objects/nodes.
- `tests/shot.sh` (test viewer scene) renders characters in isolation with `scene=res://tests/avatar_test.gd`.
- More test args: `fam=ya,m:adult,child,baby` (household ages; `m:` = male), `job=business`, `speed=3`, `pwait=90` (keep looking for a `press=` button up to N s), `dbgsim=1`, `look=x,y,dist` (camera on a tile), `bb="room:14,11,18,14;door:14,13.5;place:bed_single@16,12,0;move:tv@6,10,2;sell:chair_arm;hammer:statue;reach"` (buy/build through the UI code; `reach` lists unreachable objects).
- Headless checks (seconds, no rendering): `godot --headless --path game -s tests/reach_check.gd` (every object slot on every generated lot reachable), `tests/outfit_check.gd` (random outfits age-appropriate and covered), `tests/lot_map.gd -- <lot index>` (ASCII lot map).
- `tests/shot.sh` looks can use `"_cat":"swim","_seed":3` to render a random outfit of a category through the game's outfit rules.
- Parse-check one script: `godot --headless --path game --check-only -s res://path.gd` (missing-autoload errors are false positives).

## Done (2026-12-13, alpha 0.1.1)
- Avatar facing fixed (new idles + `build_anims.face_forward`); clips centred on the sim's spot.
- Title, phone, buy/build bar, map labels, all 18 mini-games, new-game flow fixed and screen-tested.
- Wardrobe recovered to 430 items; hair, eye and ground shaders; walls merged (~30% fewer draw calls).
- Crash on New Game: `.fit`/`.prx` missing from the APK (`include_filter`); export now verifies contents.

## Done (2026-12-14, alpha 0.1.2, verified by screenshot or headless check)
- **Nobody ever went to work**: career days were JSON floats and `Array.has(1)` never matches `1.0`. Normalised in `data.gd`.
- **Mini-game Play prompt never showed for orders**: a player's order waited behind the sim's autonomous action. Direct orders now cancel autonomous ones (`Sim.queue_act`).
- **Makeup barely showed / streaked**: the mask's alpha (liner) channel made Godot's alpha-border fix and lossy WebP overwrite the lip/shadow/blush channels. Imported lossless without the fix; eyeshadow and winged liner redrawn from the eye openings.
- **Outfits by age, app-store safe**: kids never get adult-tagged items (lingerie, bikinis, heels, minis, crop tops, piercings, stockings); pyjamas for sleep; bikinis always paired; anything bare gets a sport set or tee+shorts; 4 explicit items removed; CAS lists filter by age.
- Babies get a crib (indoors next to a bed) on move-in and birth.
- 90 of 1527 object slots were unreachable (e.g. a dining chair boxed in by the trash can): objects can now be used from any free neighbouring tile.
- Buy/build screen-tested (room, wall, floor, door, window, place, move, rotate, sell, hammer); selling/moving an object in use cancels the action.
- Phone tabs (contacts, career/job list, household, shop, clubs, rewards, services) screen-tested.
- Graphics setting applied on load (was only applied when toggled); FSR 1 upscale on Low/Medium; SimView look checks throttled.
- `bool(dict)` errors in aspiration checks fixed (`G.truthy`). "Repair" only on broken objects.

## Done (2026-12-14, alpha 0.1.3: performance)
- David reported 0.1.2 as unplayable: huge lag and "complete frame loss" from the main menu on.
- Title screen is a static painterly image (`assets/ui/title_bg.jpg`) with `viewport.disable_3d` and a 30 fps cap; `_go()` restores both. Regenerate: `cd game && RES=2316x1080 TMO=900 tests/gshot.sh tbg_f.png bgshot yaw=25 pitch=33 dist=13.5 shift=4.6 wait=10`, then `python3 tools/pipeline/title_bg.py game/tests/tbg_f.png` (Kuwahara paint + pastel grade).
- Android uses the Mobile renderer (`rendering_method.mobile`); verified with `GARGS="--rendering-method mobile"` (no shader errors, full New Game flow from the unzipped APK).
- `tools/pipeline/slim_props.py` (gltfpack `-si`): props simplified to triangle budgets (trees 16k, foliage/small 4k, furniture 7k). Starter lot is 285k tris/frame, down from 526k. Originals are in git history (before a12f2d3).
- `mesh_lod_threshold` per quality; glow only on High on mobile; off-screen sims skip animation (`VisibleOnScreenNotifier3D` in SimView); sun/sky updated once per game minute; small objects cast no shadows.
- Test hook `tris` prints triangles per object (largest first).

## Done (2026-12-14, alpha 0.1.4: loading bars, readable UI, hair)
- **UI scale**: the 1280x640 layout canvas is no longer stretched to the screen. `UIK.apply_scale` sizes it from the physical screen height (~165 units per inch, like dp; a phone landscape canvas is ~470 units tall, about 1008x470 on the S22) times the Text size pref (`UIK.UI_MUL`, stored in `user://prefs.cfg`, not in saves). Design every screen for ~1000x470. Test override: `uih=<height>`.
- **Font weights were never applied**: `variation_opentype` needs the numeric tag (`TextServer.name_to_tag("wght")`); the string key was ignored, so Nunito rendered at its ExtraLight default. Fixed in `UIK.make_theme`. Min sizes: body 18, Small 15, rich 17.
- `UIK.tile(emoji, word, cb)`: labelled square buttons (HUD mode row bottom-right, CAS tools). Camera buttons are a column under the clock. Buy/build hide the mode row and show a Done tile; the hint sits in a pill.
- Pie menu: two columns either side of the title, clamped to the screen.
- **Loading**: `LoadingScreen` (`scripts/ui/loading.gd`, `Game.I.loading`): begin/step/frame/end. `LotWorld.build_lot_async` spreads lot building over frames (objects in 25 ms batches, one SimView per step); `Game._on_lot_entered` uses it, and `_process` skips ticks while `world.building`. `Hud.open_cas` is async with a bar. Boot splash `assets/ui/boot.png`. Test: `ui=loading`; test hooks wait for loading (`_await_loaded`).
- **Hair**: wrap diffuse, low specular (Godot scales grazing env reflection by 50*F0, which caused the grey metal look), saturation boost, per-texture brightness normalisation (`CharAssets.hair_lum` → `lum_norm`), CAS ambient mostly warm (blue sky turned blonde khaki). Colour swatches moved above the style grid; `Looks.HAIR_FUN` dye colours. `shadows_disabled` on hair turned it black in the 3-light CAS studio (Mobile renderer): don't.
- Test hooks: `hairc=<hex> hairs=<style>` with `ui=cas`; `tm=filmic|aces` (CAS tonemapper).
- **Testing gotchas**: a new `class_name` needs `godot --headless --path game --import` before runs; Forward+ under lavapipe can deadlock compiling a changed shader (idle at ~6% CPU): use `GARGS="--rendering-method mobile"` (what the phone runs).

## Next steps
1. Feedback from David on 0.1.4 (text size, loading, hair).
2. Performance: sim bodies are now the biggest cost (~11k tris each plus hair/clothes, all casting shadows); consider a lower-poly body LOD for far zoom, shadow-only proxies, and merging static furniture meshes per material (~340 draw calls on the starter lot).
3. Not screen-tested yet: dates, clubs meeting, school day for children, pregnancy/birth, aging up, pets (placeholder procedural models). CC0 animated dogs exist on GitHub: Quaternius "Ultimate Animated Animals" (Husky, Shiba Inu, plus Fox, Deer, Stag, Horse, Wolf, Cow… for expansion wildlife) as glTF in `benjaminpjones/catch-the-animal` (`models/glTF/`) and `mpark070/blender-render-farm` (`studio/blender/animals/`, license file says CC0). Low-poly style; no cat found yet.
4. Visual: neighbour facades basic; teens use adult scale .96.
5. Expansion per `docs/expansion_plan.md` once core gameplay is solid.
6. Update this file and `CLAUDE.md`, commit and push to `main` after each milestone.

## Gotchas learned
- Don't name classes after Godot built-ins. `World3D` broke the build, so it was renamed `LotWorld`.
- Use `set_anchors_and_offsets_preset(FULL_RECT)`. A plain `set_anchors_preset` on a zero-size control keeps it at zero size. For HUD elements pinned to an edge, use `UIK.pin()`; it grows both ways around a centre anchor, so offsets are from the centre.
- Modal bodies need `SIZE_EXPAND_FILL` or flow containers wrap to their minimum width.
- A `SubViewport` needs an initial `size`. A zero-size viewport with SSAO or glow spams mipmap and uniform errors.
- Themes don't propagate through a `CanvasLayer`. Set `theme` on the UI root `Control`.
- GDScript `:=` can't infer types from Variant/Dictionary values. Use explicit types.
- Avoid one-line `if A: if B: x` followed by `elif`. The `elif` binds to the inner `if`.
- Textures with `detect_3d/compress_to` set flip back to VRAM (ETC2) when used in 3D; `apk_curate.py` turns it off.
- Pillow rejects PNGs with bad CRCs in metadata chunks; `proxy.py` sets `ImageFile.LOAD_TRUNCATED_IMAGES`.
- Poly Haven API calls need a User-Agent header.
- JSON numbers load as floats: `[1.0].has(1)` is false in Godot. Saves are normalised in `G._restore`; static data in `D._ready` (only specific fields, to avoid int-division surprises).
- `bool()` can't take a Dictionary/Array/String; use `G.truthy()`.
- Textures packing data in alpha need lossless import and `fix_alpha_border=false`.
- One-line `if a: var x = ...; if x: ...` followed by `else:` binds the `else` to the inner `if`.
