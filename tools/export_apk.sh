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
