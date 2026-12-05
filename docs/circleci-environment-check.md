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
