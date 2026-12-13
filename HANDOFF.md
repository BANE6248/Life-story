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
1. Run `bash tools/setup.sh`. If the Android keystore is missing, generate a new one. **Never commit keystores or passwords.** `export_apk.sh` writes credentials to `game/.godot/export_credentials.cfg`, which is git-ignored.
2. **Wearables are NOT in git.** `game/assets/wear/` is 690 MB and git-ignored. Regenerate it:
   - `tools/pipeline/fetch_sources.sh`: the paths inside assume `/home/claude/ext`, and outputs go to `/home/claude/ls`. Either symlink `/home/claude/ls` → `game/` or edit the `OUT` constants.
   - `tools/pipeline/convert_packs.sh` (uses `packs_list.txt`), then `build_proxies.py`, then `curate_wear.py` (writes `game/data/wardrobe.json`, 372 curated items).
3. Run `godot --headless --path game --import` once after asset changes.
4. Run a smoke test: `game/tests/gshot.sh g1.png quick wait=6`. It should print `SAVED …`. Then look at the PNG.

## Testing / screenshots (no GPU; lavapipe software Vulkan)
`game/tests/gshot.sh out.png quick wait=6 [focus=5] [sel=1] [hour=20] [dump] [ui=cas|casnew|phone|map|menu|buy|build|pie|objpie|mini:<kind>] [zoom=face] [tab=makeup]`
- Each run takes about 2.5 minutes. Output goes to `game/tests/` (PNGs are git-ignored).
- `dump` prints `SIM`/`DBG` lines: outfits, proxies, positions, animation clips.
- To render characters in isolation, use `tests/shot.sh` with `scene=res://tests/avatar_test.gd`. The parameters are documented in that file.
- To parse-check a single script: `godot --headless --path game --check-only -s res://path.gd`. Errors saying an autoload identifier is missing are false positives in this mode.

## What works (verified by screenshot)
- Quick start: a household of two moves into a starter home. The lot has PBR floors and walls, cutaway walls, Poly Haven furniture and plants, and time-of-day HDRI skies.
- Sims are dressed MakeHuman avatars with mocap animation. They walk, path-find and act autonomously.
- The live HUD renders correctly: household portraits, clock/speed/funds, sim panel tabs, mode buttons, camera buttons and the rose theme.
- CAS renders its studio, avatar and editor tabs (body, face, skin, hair, makeup, outfits, persona).

## Written but NOT yet screen-tested
- Title screen, then New Game → CAS (new) → household name → choose lot.
- Buy mode (thumbnails, ghost placement, drag, rotate, recolor, sell) and build mode (room, wall, floor, paint, door, window, delete, hammer).
- Phone tabs, map/travel, menu (save/load/settings/cheats), careers, clubs, rewards, services, dates.
- All 18 mini-games in `minigame.gd`. Test each one with `ui=mini:<kind>`. The kinds are: cook, fish, garden, workout, rhythm, dance, paint, repair, quiz, arcade, mix, darts, pool, chess, cards, hoops, shift, date.
- Prompt flow: when the selected sim starts a step tagged `mini`, a pink "Play …" button appears (`Hud.tick`). The score feeds `MiniGame.apply_result`.

## Priority bugs / next steps
1. **Avatar facing (high).** In CAS and in the portraits, a camera at +Z sees the *back* of the head. Find out whether the retargeted clips (`idle`, `walk`) or the body itself faces −Z. Fix it in `tools/pipeline/retarget.py` (the `face`/yaw handling around lines 112–115) or rotate the avatar root by 180°. Then re-check walking direction in the world (`SimView` uses `rotation.y = s.face`, and `face = atan2(dx, dy)`). The portrait camera (`Portraits._render`) and the CAS camera both depend on this.
2. Screen-test every item in the "NOT yet screen-tested" list and fix what's broken. Watch out for lambdas that capture freed nodes. Use `Portraits.deliver(target)`-style APIs instead.
3. Visual quality:
   - Hair looks plastic (`shaders/hair.gdshader`).
   - The makeup masks are weak (`build_face.py`).
   - The eye texture is reddish.
   - The grass is tinted (`world.gd _build_ground`).
   - The neighbour facades are basic.
4. Child and baby bodies are built (`assets/chars/body_child|baby.*`) but untested. `Avatar.group_for_age` picks them.
5. Pets are procedural placeholders (`pet_view.gd`).
6. Performance for mobile:
   - Walls create one `MeshInstance3D` per box, so merge them per lot.
   - Cap active `SimView` rebuilds.
   - Check `LotWorld.set_quality` (Low/Med/High in the menu).
7. APK:
   - Curate and downsize the wearables (textures down to 512–1K, drop the rarely used ones).
   - Run `tools/export_apk.sh [versionCode] [versionName]`.
   - Deliver `build/LifeStory.apk` to David.
8. Update this file and `CLAUDE.md`, and commit/push to `BANE6248/Life-story` (branch `main`) after each milestone.

## Gotchas learned
- Don't name classes after Godot built-ins. `World3D` broke the build, so it was renamed `LotWorld`.
- Use `set_anchors_and_offsets_preset(FULL_RECT)`. A plain `set_anchors_preset` on a zero-size control keeps it at zero size. For HUD elements pinned to an edge, use `UIK.pin()`.
- A `SubViewport` needs an initial `size`. A zero-size viewport with SSAO or glow spams mipmap and uniform errors.
- Themes don't propagate through a `CanvasLayer`. Set `theme` on the UI root `Control`.
- GDScript `:=` can't infer types from Variant/Dictionary values. Use explicit types.
- Avoid one-line `if A: if B: x` followed by `elif`. The `elif` binds to the inner `if`.
- Poly Haven API calls need a User-Agent header.
- Shell network access is allowlisted. GitHub and the package registries work.
