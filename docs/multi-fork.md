# Multi-fork integration

The catalog in src/forks.mjs owns trusted upstream URLs, branch metadata and custom-build capability. Release browsing, project manifests and frontend navigation use it. The worker independently rejects unavailable adapters before invoking build tools.

| Fork | Manifest | Upstream release lookup | Custom build adapter | Physical device verification |
| --- | --- | --- | --- | --- |
| KernelSU | Yes | Yes | Existing, unvalidated | Not performed |
| KernelSU Next | Yes | Yes | Existing, unvalidated | Not performed |
| KowSU | Yes | Yes | Disabled pending validation | Not performed |

Before enabling another native adapter, review the pinned upstream release, license, build workflow and SDK/NDK requirements. Use an isolated Linux build environment, validate artifact metadata and signing, and test on authorized compatible devices without weakening manager authorization. Never mark root verified based on compilation or signing alone.

The Render service still hosts the authenticated web workspace; CircleCI currently verifies web code, not native APKs. See docs/cloud-deployment.md for the separate dedicated build worker deployment. No cloud credentials or signing keys belong in the repository.

The UI uses a shared AppShell, Radix-based button/dialog components, Sonner and the existing React Bits AnimatedContent. Existing DaisyUI components are retained during incremental migration.
