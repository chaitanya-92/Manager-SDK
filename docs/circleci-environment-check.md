# Optional CircleCI Android environment diagnostics

This is an opt-in environment inventory, not a native build worker or an APK generation job.

- Standard x86 Docker medium resource class.
- Uses CircleCI's stock Android convenience image.
- No source checkout, upstream scripts, signing secrets, or artifact publication.
- Normal pushes continue to run the existing workspace verification workflow only.
- To run one diagnostic, open the Manager-SDK project in CircleCI, select Pipelines > Trigger Pipeline, select main, set the Boolean pipeline parameter android-environment-check to true, and submit. Inspect the resulting android-environment-diagnostics workflow.
- Confirm the free credit balance before triggering. Do not upgrade the plan or purchase credits for this check.

A successful result proves the standard Android SDK tools were present in this container only. It does not connect Render to a persistent worker, establish native adapter compatibility, or verify a manager or root engine. Any device acceptance testing must use the upstream-supported authorization model on an owned or explicitly authorized device.

## NDK smoke test

Pipeline 13 confirmed the stock Android image and JDK/SDK tools, but its NDK directory contained no listed versions. The opt-in diagnostic now installs Android NDK r29 (29.0.14206865) if missing and compiles a trivial C object for Android ARM64. It also reports Rust, Cargo, Python and Git availability. No upstream source is executed, no credentials are added, and no APK is built. NDK installation uses the image's existing SDK licenses; if the SDK requests license acceptance, inspect the error and accept the official terms explicitly before retrying. The NDK installation has an eight-minute timeout. This version is an environment test baseline, not a claim that every fork or release requires it. Normal pushes continue to use the web verification job only.

## Ordinary Android APK smoke test

Pipeline 15 confirmed the NDK r29 compiler. The next opt-in workflow builds a simple non-privileged Android activity using the installed API 36 SDK, Java compiler, D8, AAPT2, zipalign and apksigner. Select main and set only the Boolean parameter `android-apk-smoke-test` to true. The test uploads a small APK, signature and package reports, and checksum to CircleCI Artifacts. The signing key is disposable and is deleted at the end of the job; do not use it for production apps. No manager sources, engine authorization, device root, or persistent signing is tested. Normal pushes still run workspace verification. The test uses Docker medium and the compilation step is bounded to five minutes; executor startup and artifact upload are additional. Do not buy credits or upgrade the plan for this test.

## Triggering the ordinary APK test from Render

Pipeline 20 succeeded and published the APK and verification reports. The authenticated hosted workspace can now submit the same fixed test from Cloud build diagnostics > Build test APK, using the existing CircleCI connection. The API accepts no custom branch or build inputs. Check the current free credit allowance before confirming. Refresh pipelines to inspect provider-reported status and open CircleCI to obtain the artifacts. The button does not enable manager builds or validate engine authorization. No persistent worker or production signing is introduced by this change.

## Upstream Android source validation

The sample APK pipeline succeeded and Root Lab can submit the sample workflow. The next opt-in check is `upstream-source-check`, using the official KernelSU v3.3.1 source pinned to commit 0c0fdb960178fa12d80d6cbcfdcb6ad8be6a865d. The inspected upstream Gradle configuration specifies JDK 21, compile SDK 37.0, build tools 37.0.0, NDK r29 and Gradle wrapper 9.7.1. The job checks the installed SDK and compiles the unmodified Android Kotlin/Java sources using the wrapper. It does not package or publish a manager APK, build privileged userspace components, alter engine authorization, or pass signing credentials. This is an intentionally pinned source validation rather than a dynamic release build. The isolated Gradle invocation uses a minimal environment. Do not add secrets to this diagnostic job. Select main with only upstream-source-check=true. Docker large and a 15-minute script timeout bound the test; check remaining free credits before starting, and do not upgrade or purchase credits. A passing result is not a full manager build or compatibility certification.

## Upstream Gradle packaging validation

Pipeline 25 passed the pinned Kotlin/Java compilation check (18 tasks, 3m 15s). The next optional check runs the same unmodified source's Gradle assembleRelease task and validates the generated intermediate package metadata. It publishes text reports only and removes the intermediate APK with the temporary directory. It does not run upstream daemon repacking, kernel builds, identity overrides, production signing or device operations. It does not establish manager compatibility. Trigger from Root Lab > Cloud build diagnostics > Check upstream packaging, or select only upstream-packaging-check=true on main in CircleCI. Check available free credits first; the Large executor and 15-minute script timeout are unchanged from the source check. Normal pushes still run web verification only. No production credentials should be passed to this diagnostic.
