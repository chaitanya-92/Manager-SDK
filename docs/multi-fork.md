# Multi-fork integration

The catalog in src/forks.mjs owns trusted upstream URLs, branch metadata and custom-build capability. Release browsing, project manifests and frontend navigation use it. The worker independently rejects unavailable adapters before invoking build tools.

| Fork | Manifest | Upstream release lookup | Custom build adapter | Physical device verification |
| --- | --- | --- | --- | --- |
| KernelSU | Yes | Yes | Existing, unvalidated | Not performed |
| KernelSU Next | Yes | Yes | Existing, unvalidated | Not performed |
| KowSU | Yes | Yes | Disabled pending validation | Not performed |

Before enabling another native adapter, review the pinned upstream release, license, build workflow and SDK/NDK requirements. Use an isolated Linux build environment, validate artifact metadata and signing, and test on authorized compatible devices without weakening manager authorization. Never mark root verified based on compilation or signing alone.

The Render service hosts the authenticated workspace. CircleCI now validates the ordinary sample APK and pinned KernelSU Android source and intermediate Gradle packaging. Pipeline 27 passed 60 Gradle tasks; this was not the full upstream release build. The workspace polls active diagnostics and links directly to the corresponding provider pipeline and workflow. The full native manager worker, fork-specific adapters, production signing and device acceptance remain separate milestones. See docs/cloud-deployment.md for the dedicated worker design. No cloud credentials or signing keys belong in the repository.

The UI uses a shared AppShell, Radix-based button/dialog components, Sonner and the existing React Bits AnimatedContent. Existing DaisyUI components are retained during incremental migration.
