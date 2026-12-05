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

## KowSU reference branding

The upstream build at 17e851f110297141fba4813b47ee5f129d5c199f completed all 22 jobs: https://github.com/KOWX712/KernelSU/actions/runs/47329034161. The new opt-in CircleCI branding check compiles a Gradle intermediate at this pinned revision using only the upstream app-name property. It verifies the name and unchanged upstream package, retains text reports only, and discards the intermediate. It does not validate custom logos, production signing, final native packaging, engine authorization, or root status. The reference source is not a stable release; the regular latest-release selection policy is unchanged. No additional cloud resources are needed, but the opt-in job consumes credits.

Pipeline 35 passed 63 Gradle tasks in 6m14s and verified the reference name and original application ID. The next revision extends the same opt-in job to the default launcher PNG: patch only the application and default launcher icon references, leave alternate icons and package unchanged, and verify the compiled PNG resource presence and dimensions. The fixture is not a user-uploaded logo, and the resource check is not a device-rendered screenshot. Only text reports are published. No production signing, native release assembly or engine authorization is added.

Pipeline 39 passed all 63 Gradle tasks in 5m20s and verified the name and default launcher PNG resource. The next opt-in revision checks a distinct fixed test application ID (org.rootlab.brandingtest) through the upstream Gradle property, and verifies the existing intermediate signature. It does not change the engine, grant privileges, establish production signing or deliver an APK. Only diagnostic reports are retained. Package identity is not evidence of engine trust.
