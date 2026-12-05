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

Diagnostic artifact access: the hosted workspace can list retained sample APK and packaging reports for successful recent project pipelines through the CircleCI API. Links are provider-hosted and may require CircleCI authentication. The server does not expose its API token or accept arbitrary artifact destinations. No new build is triggered by listing files. This does not deliver custom manager APKs or establish engine authorization. The complete upstream release workflow has additional native component and kernel-module dependencies not handled by the existing adapter. Do not treat the intermediate Gradle artifact as a complete release.

## Upstream compatibility review (2026-12-05)

KernelSU v3.3.1 and KernelSU Next v3.4.2 have standard stable published APK assets with SHA-256 metadata. The configured KOWX712/KernelSU repository exists, but its release list was empty and latest-release API returned 404. Do not substitute another repository or an unofficial APK. The release browser reports unavailable stable releases, excludes alternate spoofed APKs, exposes published SHA-256, and compares local file hashes without claiming signature trust. The existing native adapters are explicitly labeled unverified; a complete upstream native build and authorized device acceptance are still pending.
