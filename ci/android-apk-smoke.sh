#!/usr/bin/env bash
# Ordinary, non-privileged Android sample; never builds or authorizes a root manager.
set -euo pipefail
umask 077
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
test -n "$sdk"
tools="$sdk/build-tools/36.0.0"
android="$sdk/platforms/android-36/android.jar"
test -f "$android"
for tool in aapt aapt2 d8 zipalign apksigner; do
  test -x "$tools/$tool"
done
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
output=/tmp/rootlab-apk-smoke-artifacts
mkdir -p "$tmp/classes" "$tmp/dex" "$output"
cat > "$tmp/AndroidManifest.xml" <<'XML'
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="org.rootlab.smoketest" android:versionCode="1" android:versionName="1.0">
  <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="36"/>
  <application android:label="Android Build Test" android:allowBackup="false" android:debuggable="false">
    <activity android:name=".MainActivity" android:exported="true">
      <intent-filter>
        <action android:name="android.intent.action.MAIN"/>
        <category android:name="android.intent.category.LAUNCHER"/>
      </intent-filter>
    </activity>
  </application>
</manifest>
XML
cat > "$tmp/MainActivity.java" <<'JAVA'
package org.rootlab.smoketest;
import android.app.Activity;
import android.os.Bundle;
import android.widget.TextView;
public final class MainActivity extends Activity {
  @Override public void onCreate(Bundle state) {
    super.onCreate(state);
    TextView view = new TextView(this);
    view.setText("Android build pipeline test");
    setContentView(view);
  }
}
JAVA
echo "Compiling ordinary Android activity"
javac -source 8 -target 8 -classpath "$android" -d "$tmp/classes" "$tmp/MainActivity.java"
"$tools/d8" --lib "$android" --min-api 26 --output "$tmp/dex" "$tmp/classes/org/rootlab/smoketest/MainActivity.class"
"$tools/aapt2" link -I "$android" --manifest "$tmp/AndroidManifest.xml" -o "$tmp/unsigned.apk"
python3 - "$tmp/unsigned.apk" "$tmp/dex/classes.dex" <<'PY'
import sys, zipfile
with zipfile.ZipFile(sys.argv[1], "a", compression=zipfile.ZIP_DEFLATED) as apk:
    apk.write(sys.argv[2], "classes.dex")
PY
"$tools/zipalign" -f 4 "$tmp/unsigned.apk" "$tmp/aligned.apk"
echo "Signing with a disposable test key"
export APK_TEST_PASS="$(python3 -c 'import secrets; print(secrets.token_hex(32))')"
keytool -genkeypair -alias smoke -keyalg RSA -keysize 2048 -validity 1 -storetype PKCS12 -dname "CN=Disposable Android Build Test" -keystore "$tmp/test.p12" -storepass:env APK_TEST_PASS -keypass:env APK_TEST_PASS >/dev/null 2>&1
"$tools/apksigner" sign --ks "$tmp/test.p12" --ks-key-alias smoke --ks-pass env:APK_TEST_PASS --key-pass env:APK_TEST_PASS --out "$output/android-build-test.apk" "$tmp/aligned.apk"
unset APK_TEST_PASS
"$tools/apksigner" verify --verbose --print-certs "$output/android-build-test.apk" | tee "$output/signature-report.txt"
"$tools/zipalign" -c 4 "$output/android-build-test.apk"
"$tools/aapt" dump badging "$output/android-build-test.apk" > "$output/package-report.txt"
grep -F "package: name='org.rootlab.smoketest'" "$output/package-report.txt"
# A literal manifest label may be absent from aapt's localized badging summary.
# Verify the actual compiled manifest rather than requiring a summary entry.
"$tools/aapt" dump xmltree "$output/android-build-test.apk" AndroidManifest.xml > "$output/manifest-report.txt"
if ! grep -E 'android:label(\(0x[0-9a-fA-F]+\))?="Android Build Test"' "$output/manifest-report.txt"; then
  echo "ERROR: Expected application label not found in compiled manifest." >&2
  cat "$output/manifest-report.txt" >&2
  exit 1
fi
echo "Application label verified in compiled manifest."
(cd "$output" && sha256sum android-build-test.apk > SHA256SUMS)
echo "Ordinary APK compiled, signed and verified. No device installation, manager build or engine test was performed."
