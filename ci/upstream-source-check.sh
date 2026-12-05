#!/usr/bin/env bash
# Compile the unmodified upstream Android source only. No APK packaging,
# kernel changes, native daemon packaging, signing credentials or device access.
set -euo pipefail
umask 077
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
env -i HOME="$tmp/home" PATH="$PATH" JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-21-openjdk-amd64}" ANDROID_HOME="$sdk" ANDROID_SDK_ROOT="$sdk" GRADLE_USER_HOME="$tmp/gradle" LANG=C.UTF-8 CI=true bash ./gradlew --no-daemon --max-workers=2 --console=plain :app:compileReleaseKotlin :app:compileReleaseJavaWithJavac
echo "Upstream Android source compilation passed. No manager APK, engine authorization or device operation was tested."
