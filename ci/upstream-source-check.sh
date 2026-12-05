#!/usr/bin/env bash
# Validate upstream Android compilation or Gradle packaging.
# No kernel changes, native daemon repacking, production signing, or device access.
set -euo pipefail
umask 077
mode="${1:-source}"
case "$mode" in
  source) tasks=(:app:compileReleaseKotlin :app:compileReleaseJavaWithJavac);;
  packaging) tasks=(:app:assembleRelease);;
  *) echo "Unsupported validation mode" >&2; exit 2;;
esac
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
test -n "$sdk"
test -x "$sdk/cmdline-tools/latest/bin/sdkmanager"
test -f "$sdk/platforms/android-37.0/android.jar"
test -x "$sdk/build-tools/37.0.0/aapt2"
java -version
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/home" "$tmp/gradle"
# The specific upstream release inspected before adding this check.
revision=0c0fdb960178fa12d80d6cbcfdcb6ad8be6a865d
git clone --branch v3.3.1 --single-branch --depth 1 https://github.com/tiann/KernelSU.git "$tmp/upstream"
test "$(git -C "$tmp/upstream" rev-parse HEAD)" = "$revision"
echo "Pinned upstream source: $revision"
cd "$tmp/upstream/manager"
# Use the repository's declared Gradle wrapper, not the global Gradle installation.
# Do not pass application identity overrides or project credentials.
env -i HOME="$tmp/home" PATH="$PATH" JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-21-openjdk-amd64}" ANDROID_HOME="$sdk" ANDROID_SDK_ROOT="$sdk" GRADLE_USER_HOME="$tmp/gradle" LANG=C.UTF-8 CI=true bash ./gradlew --no-daemon --max-workers=2 --console=plain "${tasks[@]}"
if [ "$mode" = source ]; then
  echo "Upstream Android source compilation passed. No manager APK, engine authorization or device operation was tested."
else
  report=/tmp/rootlab-upstream-packaging-report
  mkdir -p "$report"
  mapfile -t apks < <(find app/build/outputs/apk/release -type f -name '*.apk')
  test "${#apks[@]}" -eq 1
  apk="${apks[0]}"
  test -s "$apk"
  "$sdk/build-tools/37.0.0/aapt" dump badging "$apk" > "$report/package-report.txt"
  grep -F "package: name='me.weishu.kernelsu'" "$report/package-report.txt"
  {
    printf 'Source commit: %s\n' "$revision"
    printf 'Gradle packaging: passed\n'
    printf 'APK bytes: %s\n' "$(stat -c%s "$apk")"
    printf 'Scope: upstream Gradle intermediate only; no daemon repacking, production signing or engine verification.\n'
  } | tee "$report/result.txt"
  # Publish diagnostic text only. The temporary APK is discarded.
fi
