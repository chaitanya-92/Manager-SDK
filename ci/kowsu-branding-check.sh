#!/usr/bin/env bash
# Check app name, launcher artwork and distinct test application ID on pinned source.
# No kernel changes, trust overrides, production signing, or distribution of the APK.
set -euo pipefail
umask 077
root="$(cd "$(dirname "$0")/.." && pwd)"
revision=17e851f110297141fba4813b47ee5f129d5c199f
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
test -n "$sdk"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/home" "$tmp/gradle"
git init -q "$tmp/upstream"
git -C "$tmp/upstream" remote add origin https://github.com/KOWX712/KernelSU.git
git -C "$tmp/upstream" fetch --depth=1 origin "$revision"
git -C "$tmp/upstream" checkout --detach FETCH_HEAD
test "$(git -C "$tmp/upstream" rev-parse HEAD)" = "$revision"
python3 "$root/ci/verify-branding-icon.py" --self-test
python3 "$root/worker/patch-logo.py" --self-test
python3 "$root/worker/patch-logo.py" --fixture "$tmp/reference.png"
python3 "$root/worker/patch-logo.py" "$tmp/reference.png" "$tmp/upstream"
test "$(git -C "$tmp/upstream" diff --name-only)" = 'manager/app/src/main/AndroidManifest.xml'
cd "$tmp/upstream/manager"
grep -Fx 'KSU_PACKAGE_NAME=com.kowx712.supermanager' gradle.properties
grep -Fx 'KSU_NAME=KowSU' gradle.properties
env -i HOME="$tmp/home" PATH="$PATH" JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-21-openjdk-amd64}" ANDROID_HOME="$sdk" ANDROID_SDK_ROOT="$sdk" GRADLE_USER_HOME="$tmp/gradle" LANG=C.UTF-8 CI=true bash ./gradlew --no-daemon --max-workers=2 --console=plain '-PKSU_NAME=Root Lab Reference' '-PKSU_PACKAGE_NAME=org.rootlab.brandingtest' :app:assembleRelease
mapfile -t apks < <(find app/build/outputs/apk/release -type f -name '*.apk')
test "${#apks[@]}" -eq 1
aapt="$(find "$sdk/build-tools" -mindepth 2 -maxdepth 2 -type f -name aapt | sort -V | tail -n 1)"
test -x "$aapt"
report=/tmp/rootlab-kowsu-branding-report
mkdir -p "$report"
"$aapt" dump badging "${apks[0]}" > "$report/package-report.txt"
grep -F "package: name='org.rootlab.brandingtest'" "$report/package-report.txt"
grep -Fx "application-label:'Root Lab Reference'" "$report/package-report.txt"
python3 "$root/ci/verify-branding-icon.py" "${apks[0]}" "$report/package-report.txt" "$report/icon-report.txt"
# Verify the existing intermediate signature; do not re-sign or publish the APK.
signer="$(dirname "$aapt")/apksigner"
test -x "$signer"
"$signer" verify --verbose --print-certs "${apks[0]}" > "$report/signature-report.txt"
{
 printf 'Source commit: %s\n' "$revision"
 printf 'App name: Root Lab Reference\nPackage ID: org.rootlab.brandingtest\n'
 printf 'Branding check: passed\n'
 printf 'Scope: Gradle intermediate; fixed test name, icon, distinct application ID and existing test signature verified; no engine authorization or final manager release.\n'
} | tee "$report/result.txt"
