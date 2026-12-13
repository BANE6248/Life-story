# Life Story — project guide for Claude

Life Story is a Sims-4-style 3D life simulation for Android (owner: David Wilson; target device Samsung Galaxy S22 Ultra; the owner has **no PC** — everything is built and tested in the cloud workspace and delivered as a signed APK).

## Layout
- `game/` — **the Godot 4.7 project (current version)**. Renderer: Forward+ (Vulkan) on Android.
  - `scripts/char/` — character system: `BodyData` (MakeHuman body + morph data), `Avatar` (builds a dressed, morphed, animated sim), `ProxyAsset` (runtime fitting of clothes/hair to any body shape), `CharAssets` (catalog + materials).
  - `shaders/` — `skin.gdshader` (tone, makeup layers, pore detail, SSS, hide-under-clothes mask), `hair.gdshader`, `cloth.gdshader` (HSV recolor swatches).
  - `assets/chars/` — `body_<adult|child|baby>.glb` (skeleton + body with ~76 morph targets: gender/age/body/face sliders/expressions), `.fit` + `.json` runtime data, skin/eye/brow/lash textures, makeup mask.
  - `assets/anims/` — ~80 retargeted mocap clips (`.tres` Animations, bone tracks `Skeleton3D:<bone>`; pelvis positions are for a reference pelvis height of 0.825 m — `Skeleton3D.motion_scale` adapts them per sim).
  - `assets/wear/` — clothes/hair/shoes/accessories converted from MakeHuman community packs (+ `catalog.json`). Not committed yet (too large); regenerate with the pipeline.
  - `assets/props/`, `assets/tex/`, `assets/hdr/` — Poly Haven CC0 furniture models, PBR textures, HDR skies.
  - `tests/` — screenshot harness (`viewer.gd`, `shot.sh`, `sheet.sh`, `avatar_test.gd`).
- `tools/pipeline/` — Python asset pipeline (numpy/scipy/pillow): `mh.py` (MakeHuman targets/macros/rig), `build_body.py`, `build_face.py`, `proxy.py`/`build_proxies.py`/`convert_packs.sh`, `retarget.py`/`build_anims.py` (CMU BVH → rig), `glb.py` (glTF writer). `fetch_sources.sh` downloads the sources (paths assume `/home/claude/ext`, outputs go to `/home/claude/ls` — adjust `OUT` constants if the project lives elsewhere).
- `tools/setup.sh` — installs Godot 4.7 + Android templates, Android build-tools, lavapipe/Xvfb, Python deps, a signing key. `tools/export_apk.sh` — imports and exports `build/LifeStory.apk`.
- `legacy/web/` — the previous Three.js version (complete gameplay: needs, jobs, relationships, pets, clubs, aging, build/buy, CAS, saves). **Its `src/*.js` is the spec for the gameplay port.** `legacy/android-wrapper/` is its WebView APK wrapper.

## Handoff notes (2026-12-13, moving to Claude Code)
**Current state and next steps: see `HANDOFF.md` (updated after alpha 0.1.1).** The list below is the original handoff.
Done since last commit: full Godot game layer is written and runs (`scenes/game.tscn` is now the main scene):
- `scripts/world/` — `world.gd` (class **LotWorld**; renamed from World3D, which clashes with Godot's built-in), `obj_builder.gd` (Poly Haven models fitted to footprints + rounded-box hero models for fridge/counters/plumbing/beds/lamps/TVs/cars/trees), `sim_view.gd`, `pet_view.gd`.
- `scripts/game/` — `game.gd` (main loop, picking, modes, test hook `_auto_shot`), `cam_rig.gd` (touch orbit/pan/pinch/twist camera).
- `scripts/ui/` — `uik.gd` (rose theme + helpers; `UIK.pin()` for edge-anchored HUD), `hud.gd` (live HUD, pie menus, modals, toasts, sim panel tabs), `phone.gd` (phone/map/travel/menu/saves/jobs/clubs/rewards/services/dates), `cas.gd` (Create-a-Sim in its own SubViewport studio), `buy_build.gd`, `title_screen.gd`, `portraits.gd` (off-screen portraits/object thumbnails), `minigame.gd` (18 mini-games; score → `_miniBonus/_skillMul/_rateMul/_shiftMul/_shiftPerf`).
- `scripts/core/sfx.gd` (synth UI sounds, autoload `Sfx`). Outfit changes now happen on arrival (`pendingOutfit` in sim.gd).
- 100 Poly Haven models packed with gltfpack into `assets/props/<name>/<name>.glb` (`tools/pipeline/pack_models.py`), registered via `tools/port/add_variants.py`. Child + baby bodies built (`body_child/baby.*`). Fonts: Nunito, Playfair Display, Noto Color Emoji.
- Screenshot the real game: `game/tests/gshot.sh out.png quick wait=6 [focus=5] [sel=1] [ui=cas|casnew|phone|map|menu|buy|build|mini:cook|pie|objpie] [zoom=face tab=makeup] [hour=20] [dump]` (~2.5 min under lavapipe).

Known issues / next steps:
1. **Avatar facing**: in CAS and portraits the camera at +Z sees the back of the head — verify whether retargeted clips (idle/walk) or the body faces -Z; fix in retarget (`face`/yaw) or rotate avatar 180°. Portrait camera in `portraits.gd` depends on this.
2. Hair materials look plastic; makeup masks weak (build_face.py); eye texture reddish.
3. Not yet tested on screen: title screen, buy/build flow, phone/map, mini-games, new-game CAS → choose lot.
4. Wearables (`assets/wear`, 690 MB, git-ignored) must be curated/downsized before APK export; then `tools/export_apk.sh` (keystore at /home/claude/apk/key.jks in the old workspace — not in git; generate a new one with tools/setup.sh if missing).
5. Performance pass for mobile (walls are one MeshInstance per box; merge), graphics settings via `LotWorld.set_quality`.

## Status / roadmap
1. Done: Godot toolchain + APK export; realistic MakeHuman-based characters (morphs, runtime clothing fit, makeup, skin tones, expressions); mocap animation library; 455 converted wearables.
2. Next: port gameplay from `legacy/web/src` (data, lot/build grid + A* pathing, needs/sim engine, interactions, life/careers/relationships/pets/clubs, save/load) to GDScript; world rendering (lots, walls/floors, props, day/night HDRI sky); touch UI (HUD, pie menus, CAS, buy/build, phone, map).
3. **Mini-games for activities** (owner request): cooking, fishing, gardening, workout/dance rhythm, piano/guitar note lanes, painting, repairs, homework quiz, video games, dates, job shifts. Score feeds skill/money/mood.
4. Curate wearables (APK size), graphics settings (Forward+ / Mobile renderer fallback), performance pass, deliver APK.
5. **Expansion (owner's design, after core gameplay works): see `docs/expansion_plan.md`.** 8 neighbourhoods, terrain/water/flora/fauna/seasons, branching careers and ways to work, shopping/bills/cars/memberships, relationship and family stages, a random-event system with choices. Follow its build order.

## Testing (no GPU)
Software Vulkan (lavapipe) renders real Forward+ frames: `cd game && tests/shot.sh out.png scene=res://tests/avatar_test.gd looks='[...]' outfits='[...]' cam=x,y,z look=x,y,z`. Check screenshots by viewing them. First run after asset changes: `godot --headless --path game --import`.

## Conventions
- Characters face +Z; +X is the character's left (MakeHuman/CMU convention). Bones have identity rest rotations.
- Never commit keystores or passwords; `export_apk.sh` writes credentials to `game/.godot/export_credentials.cfg` (git-ignored).
- Owner preference: deliver finished builds as an APK file; long text as plain `.txt` for easy copying on a phone.
