#!/bin/bash
set -e
BT=/home/claude/sdk/android-15
AJ=/home/claude/sdk/android-35/android.jar
cd /home/claude/apk
rm -rf out && mkdir -p out/gen out/classes out/dex
$BT/aapt2 compile --dir res -o out/res.zip
$BT/aapt2 link -o out/base.apk -I $AJ --manifest AndroidManifest.xml out/res.zip -A assets --java out/gen --min-sdk-version 24 --target-sdk-version 35 --version-code ${VC:-1} --version-name ${VN:-1.0}
javac -nowarn -source 11 -target 11 -cp $AJ -d out/classes $(find src out/gen -name '*.java') 2>&1 | grep -v 'warning' || true
$BT/d8 --min-api 24 --lib $AJ --output out/dex $(find out/classes -name '*.class')
cp out/base.apk out/unsigned.apk
(cd out/dex && zip -q ../unsigned.apk classes.dex)
$BT/zipalign -f -p 4 out/unsigned.apk out/aligned.apk
[ -f key.jks ] || keytool -genkeypair -keystore key.jks -alias lifesim -keyalg RSA -keysize 2048 -validity 10000 -storepass lifesim123 -keypass lifesim123 -dname "CN=David Wilson, O=Life Story" >/dev/null 2>&1
$BT/apksigner sign --ks key.jks --ks-pass pass:lifesim123 --key-pass pass:lifesim123 --out out/LifeStory.apk out/aligned.apk
$BT/apksigner verify --verbose out/LifeStory.apk | head -4
ls -la out/LifeStory.apk
