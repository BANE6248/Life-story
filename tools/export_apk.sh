#!/bin/bash
# Import assets and export a signed release APK: tools/export_apk.sh [versionCode] [versionName]
set -e
cd "$(dirname "$0")/../game"
KS=${KEYSTORE:-$HOME/lifestory.jks}; P=${KS_PASS:-lifesim123}
mkdir -p .godot
cat > .godot/export_credentials.cfg <<EOT
[preset.0.options]

keystore/debug="$KS"
keystore/debug_user="lifesim"
keystore/debug_password="$P"
keystore/release="$KS"
keystore/release_user="lifesim"
keystore/release_password="$P"
EOT
sed -i "s/^version\/code=.*/version\/code=${1:-1}/; s/^version\/name=.*/version\/name=\"${2:-1.0}\"/" export_presets.cfg
timeout 1800 godot --headless --path . --import >/dev/null 2>&1 || true
mkdir -p ../build
timeout 1800 godot --headless --path . --export-release "Android" ../build/LifeStory.apk
ls -la ../build/LifeStory.apk
# The game reads .fit (body data) and .prx (clothing/hair meshes) itself, so Godot only packs them
# because of include_filter. Fail loudly if anything the game needs is missing from the APK.
python3 - <<'PY'
import json, zipfile, glob, os, sys
z = set(zipfile.ZipFile('../build/LifeStory.apk').namelist())
cat = json.load(open('assets/wear/catalog.json')); ward = json.load(open('data/wardrobe.json'))
need = ['assets/' + p for p in glob.glob('assets/chars/*.fit')]
need += ['assets/' + cat[k]['path'].replace('res://', '') for k in ward if k in cat]
need += ['assets/assets/wear/catalog.json', 'assets/data/wardrobe.json', 'assets/data/legacy_data.json']
missing = [n for n in need if n not in z]
print(f'APK content check: {len(need) - len(missing)}/{len(need)} required files present')
if missing: print('MISSING:', missing[:10]); sys.exit(1)
PY
