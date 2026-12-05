# Manager SDK

Root Lab is a local-first workspace for KernelSU, KernelSU Next and KowSU project preparation. It uses React, Tailwind, existing DaisyUI styles, shared shadcn-style Radix primitives, Sonner, Lucide and React Bits AnimatedContent. The fork catalog and build capability checks are centralized in `src/forks.mjs`. KowSU supports manifests and upstream release browsing; custom native compilation is deliberately disabled until its adapter is validated. Existing KernelSU and Next adapters still require native and device verification.

## Run

Node 22.12+ recommended.

```sh
npm install
npm run dev
npm test
npm run build
```

Features: validated project manifests, keyboard-accessible framework selector, panel-local terminal scrolling, official upstream APK release lookup, and local SHA-256/ZIP header inspection. The terminal accepts workspace commands, not arbitrary shell execution. The `releases` command opens the upstream release browser.

## Limitations

The local build worker is implemented but has not yet been validated against a complete upstream native build. Device integration is not automated. Published upstream APKs are not customized builds. A checksum is not a signature or root verification. A manager can manage a compatible installed engine only with supported authorization; APK installation alone cannot provide root. No credentials are required by this frontend. Do not publish client signing keys or claim runtime success without physical device testing.

## Local build worker

Run the Vite development server on an x86_64 Linux machine with JDK 21, Git, Python 3 (with json-with-comments installed), Rust, Android SDK/build-tools and the upstream-required NDK. For Next, install Docker, clang and the reviewed cross tool. Set ANDROID_HOME and ANDROID_NDK_HOME. Optional upstream forking needs authenticated gh CLI. Do not expose this loopback development server to the public internet. The workspace on macOS remains usable for configuration and inspection, but native builds are disabled there. Client signing keys are stored under ~/.manager-sdk/keys with restricted permissions; back them up securely. Only use trusted reviewed source revisions. The worker signs the finished APK locally, verifies its signature and metadata, and exposes a download only on success. Jobs are session-local; output remains on disk. The deterministic failure analyzer suggests fixes; it does not use AI or modify arbitrary code. Device acceptance remains manual: see docs/device-acceptance.md. No LKM delivery or root concealment is provided.

## Private cloud mode

Use `npm run start:cloud` after configuring the dedicated Linux worker and building the frontend. See [deployment guide](docs/cloud-deployment.md). The server persists job history and does not depend on your browser or Mac. Cloud mode uses reviewed source revisions and local workspaces instead of GitHub forks. Native APK builds and device verification remain unvalidated.

## Google Cloud workspace preview

See [Google Cloud deployment](docs/google-cloud.md) for the private Cloud Run UI and Cloud Build container verification pipeline. This does not enable the Android build worker or produce an APK. The existing dedicated Linux worker remains a separate deployment option.

## Card-free hosted workspace

See [Render + Supabase setup](docs/card-free-cloud.md). Private owner access and persistent project manifests are implemented; CircleCI verifies the web application. Android builds are not connected to this deployment.

## Automatic source selection

Manager Studio has no source version selector. Manifest export and project saves resolve the latest stable upstream release automatically. Local and dedicated cloud build APIs resolve that release themselves and require its exact commit to be present in `MANAGER_SDK_REVIEWED_COMMITS`. They never substitute an older release or automatically approve a new one. Exact source commits remain in manifests and build reports for reproducibility. Existing adapter and device-authorization limitations still apply.

Manager Studio suggests a non-upstream Android application ID from the project name, while retaining manually edited IDs and existing adapter constraints. Six original preset icons are rendered to 256px PNGs in the browser; the first is selected by default, and a custom PNG can replace it. These are branding features only. Neither a suggested application ID nor an APK signature proves kernel authorization. The engine verification panel keeps device checks separate from artifact checks.

### Build worker diagnostics

Run `npm run worker:check` on a dedicated Linux worker to see per-framework prerequisites. The status endpoint and Studio display these checks. Missing tools, unsupported adapters, and missing reviewed releases fail closed. A passing preflight is not proof of a successful APK or engine authorization. The free hosted Render UI does not provision a native runner.

Render can optionally connect to an existing dedicated HTTPS worker using server-side environment variables documented in docs/card-free-cloud.md. This connection does not provision a worker, enable KowSU compilation, or alter engine authorization.
