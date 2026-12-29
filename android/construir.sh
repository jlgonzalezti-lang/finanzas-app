#!/usr/bin/env bash
# Uso: construir.sh <llave.p12> <archivo-con-clave> <numero-de-version> <salida.apk>
set -euo pipefail
LLAVE=$(realpath "$1"); CLAVE=$(realpath "$2"); V=$3; SALIDA=$(realpath -m "$4")
cd "$(dirname "$0")"
H=$(ls -d "$ANDROID_HOME"/build-tools/*[0-9] | sort -V | tail -1)
JAR=$(ls "$ANDROID_HOME"/platforms/android-3[4-6]/android.jar | sort -V | tail -1)
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; mkdir "$T"/{gen,cls,dex}
"$H/aapt2" compile --dir res -o "$T/res.zip"
"$H/aapt2" link -I "$JAR" --manifest AndroidManifest.xml --java "$T/gen" --min-sdk-version 26 --target-sdk-version 34 --version-code "$V" --version-name "1.$V" -o "$T/a.apk" "$T/res.zip"
javac -Xlint:-options -source 11 -target 11 -encoding UTF-8 -classpath "$JAR" -d "$T/cls" $(find src "$T/gen" -name '*.java')
"$H/d8" --release --min-api 26 --lib "$JAR" --output "$T/dex" $(find "$T/cls" -name '*.class')
(cd "$T/dex" && zip -q ../a.apk classes.dex)
"$H/zipalign" -f 4 "$T/a.apk" "$T/b.apk"
"$H/apksigner" sign --ks "$LLAVE" --ks-type PKCS12 --ks-pass "file:$CLAVE" --out "$SALIDA" "$T/b.apk"
"$H/apksigner" verify "$SALIDA" && "$H/aapt2" dump badging "$SALIDA" | head -3
