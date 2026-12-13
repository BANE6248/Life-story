#!/bin/bash
# One-time toolchain setup for a Linux cloud workspace (no GPU needed).
# Installs: Godot 4.7 + Android export templates, Android build-tools/platform (for signing),
# lavapipe software Vulkan + Xvfb (for screenshot tests), Python deps for the asset pipeline.
set -e
GV=4.7-stable
T=${TOOLS:-$HOME/tools}; mkdir -p $T && cd $T
if [ ! -x $T/godot ]; then
  curl -sL -o g.zip https://github.com/godotengine/godot/releases/download/$GV/Godot_v${GV}_linux.x86_64.zip && unzip -o -q g.zip && mv Godot_v${GV}_linux.x86_64 godot && rm g.zip
fi
ln -sf $T/godot /usr/local/bin/godot
TD=$HOME/.local/share/godot/export_templates/${GV/-/.}
if [ ! -f $TD/android_release.apk ]; then
  mkdir -p $TD && curl -sL -o tpl.tpz https://github.com/godotengine/godot/releases/download/$GV/Godot_v${GV}_export_templates.tpz
  unzip -o -q -j tpl.tpz templates/android_debug.apk templates/android_release.apk templates/version.txt -d $TD && rm tpl.tpz
fi
SDK=$T/android-sdk
if [ ! -d $SDK/build-tools/35.0.0 ]; then
  mkdir -p $SDK/build-tools $SDK/platforms $SDK/platform-tools
  curl -sL -o bt.zip https://dl.google.com/android/repository/build-tools_r35_linux.zip && unzip -q bt.zip && mv android-15 $SDK/build-tools/35.0.0 && rm bt.zip
  curl -sL -o pl.zip https://dl.google.com/android/repository/platform-35_r01.zip && unzip -q pl.zip && mv android-35 $SDK/platforms/android-35 && rm pl.zip
  printf '#!/bin/sh\necho "Android Debug Bridge version 1.0.41"\n' > $SDK/platform-tools/adb && chmod +x $SDK/platform-tools/adb
fi
command -v vulkaninfo >/dev/null || (apt-get update -q && DEBIAN_FRONTEND=noninteractive apt-get install -y -q mesa-vulkan-drivers libvulkan1 vulkan-tools xvfb)
pip install --break-system-packages -q numpy scipy pillow
# signing key (kept out of git)
KS=${KEYSTORE:-$HOME/lifestory.jks}
[ -f $KS ] || keytool -genkeypair -keystore $KS -alias lifesim -keyalg RSA -keysize 2048 -validity 10000 -storepass ${KS_PASS:-lifesim123} -keypass ${KS_PASS:-lifesim123} -dname "CN=Life Story" >/dev/null 2>&1
JH=$(dirname $(dirname $(readlink -f $(which javac))))
mkdir -p $HOME/.config/godot
cat > $HOME/.config/godot/editor_settings-4.7.tres <<EOT
[gd_resource type="EditorSettings" format=3]

[resource]
export/android/android_sdk_path = "$SDK"
export/android/java_sdk_path = "$JH"
export/android/debug_keystore = "$KS"
export/android/debug_keystore_user = "lifesim"
export/android/debug_keystore_pass = "${KS_PASS:-lifesim123}"
EOT
echo "Setup done. Godot: $(godot --version)"
