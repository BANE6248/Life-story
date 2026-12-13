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
- The upload limit for sending files to David is **400 MiB**. Alpha 0.1.1 is 379 MiB (clothing textures WebP q0.65, props/floors/chars WebP).
- The signing key lives only in this container (`~/lifestory.jks`). A new container makes a new key, and David must uninstall before installing a build signed with a different key.
- Released: 0.1-alpha (versionCode 1, crashed on New Game), 0.1.1-alpha (versionCode 2).

## Testing / screenshots (no GPU; lavapipe software Vulkan)
`game/tests/gshot.sh out.png quick wait=6 [focus=5] [sel=1] [hour=20] [dump] [stats] [ui=cas|casnew|phone|map|menu|buy|build|pie|objpie|mini:<kind>] [zoom=face] [tab=makeup] [press="New Game|Done|OK"] [cam=yaw,pitch,dist]`
- About 2.5 minutes per run; run at most 2 in parallel or raise `TMO=700`, or they time out.
- `press=` taps visible buttons whose label contains each text, in order (end-to-end flows). `stats` prints draw calls/objects/nodes.
- `tests/shot.sh` (test viewer scene) renders characters in isolation with `scene=res://tests/avatar_test.gd`.
- Parse-check one script: `godot --headless --path game --check-only -s res://path.gd` (missing-autoload errors are false positives).

## Done this session (2026-12-13, verified by screenshot)
- Avatar facing: the old idle ("wait for bus") turned the body ±90°. New idles (CMU 137_28/137_23); `build_anims.face_forward` centres body and head yaw for standing clips; loop/cycle/hold clips centred on the sim's spot (21 were offset, up to 3.7 m).
- Screen-tested and fixed: title (heading cut off), phone (tabs wrapped), buy/build bar (overlapped camera buttons), map labels, all 18 mini-games (first-frame draw error), new-game flow end to end.
- Wardrobe 372 → 430 (25 items recovered from PNGs with bad CRCs, plus jewellery/gloves).
- Hair shader (natural anisotropic sheen, darker roots), eye textures (white sclera, warm brown), ground shader (green, two-scale, lush/dry variation).
- Walls merged per wall line and material: ~30% fewer draw calls.

## Next steps
1. Feedback from David on 0.1.1 (performance on the phone, crashes, touch sizes).
2. Performance: furniture is now most draw calls (~470 on the starter lot); cap `SimView` rebuilds; check `LotWorld.set_quality`.
3. Not screen-tested yet: buy placement/drag/rotate/sell, build tools, save/load, careers/clubs/rewards/services/dates, the pink "Play" mini-game prompt, child/baby bodies, pets (placeholders).
4. Visual: makeup masks weak (`build_face.py`), neighbour facades basic.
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
