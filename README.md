# @freelensapp/fluxcd-extension

[![Home](https://img.shields.io/badge/%F0%9F%8F%A0-freelens.app-02a7a0)](https://freelens.app)
[![GitHub](https://img.shields.io/github/stars/freelensapp/freelens-fluxcd-extension?style=flat&label=GitHub%20%E2%AD%90)](https://github.com/freelensapp/freelens-fluxcd-extension)
[![Release](https://img.shields.io/github/v/release/freelensapp/freelens-fluxcd-extension?display_name=tag&sort=semver)](https://github.com/freelensapp/freelens-fluxcd-extension/releases)
[![npm](https://img.shields.io/npm/v/@freelensapp/fluxcd-extension.svg)](https://www.npmjs.com/package/@freelensapp/fluxcd-extension)
[![Unit tests](https://github.com/freelensapp/freelens-fluxcd-extension/actions/workflows/unit-tests.yaml/badge.svg?branch=main)](https://github.com/freelensapp/freelens-fluxcd-extension/actions/workflows/unit-tests.yaml)
[![Integration tests](https://github.com/freelensapp/freelens-fluxcd-extension/actions/workflows/integration-tests.yaml/badge.svg?branch=main)](https://github.com/freelensapp/freelens-fluxcd-extension/actions/workflows/integration-tests.yaml)
[![Trunk Check](https://github.com/freelensapp/freelens-fluxcd-extension/actions/workflows/trunk-check.yaml/badge.svg?branch=main)](https://github.com/freelensapp/freelens-fluxcd-extension/actions/workflows/trunk-check.yaml)

## Overview

This extension adds support for [FluxCD](https://fluxcd.io/) to
[Freelens](https://freelens.app). FluxCD is a set of continuous and
progressive delivery solutions for Kubernetes that keep the cluster state in
sync with sources such as Git repositories, OCI artifacts, and Helm charts.
FluxCD v2.0.0 or higher is supported.

The extension provides a dashboard, cluster pages, list views, and detail
panels for the FluxCD custom resources across the `fluxcd.controlplane.io`,
`source.toolkit.fluxcd.io`, `source.extensions.fluxcd.io`,
`kustomize.toolkit.fluxcd.io`, `helm.toolkit.fluxcd.io`,
`image.toolkit.fluxcd.io`, and `notification.toolkit.fluxcd.io` API groups.
Each resource is accessible from the Freelens sidebar, with status
conditions, spec fields, and related objects displayed in the detail view.
The detail view also shows the certificates of a `certSecretRef`, and copies
revisions, digests and images with a click.
While the extension is enabled, these resources are left out of the Custom
Resources tree of the sidebar, so each is listed once, under "FluxCD".
Resource menus allow reconciling, suspending, and resuming FluxCD resources
directly from the UI. The dashboard follows the Overview style preference
(Preferences -> Personalization) and shows a card per resource kind in place
of its chart when Cards is chosen.

<picture>
  <source
    media="(prefers-color-scheme: dark)"
    srcset="https://raw.githubusercontent.com/freelensapp/freelens-fluxcd-extension/main/docs/images/dashboard-dark.png"
  >
  <source
    media="(prefers-color-scheme: light)"
    srcset="https://raw.githubusercontent.com/freelensapp/freelens-fluxcd-extension/main/docs/images/dashboard.png"
  >
  <img alt="The FluxCD Overview in the Cards style" src="docs/images/dashboard.png">
</picture>

## Requirements

- Kubernetes >= 1.24
- Freelens >= 2.2.0 (for Freelens 2.0 and 2.1, use release 6.2.0 of this
  extension, and for Freelens 1.x, a 5.x release)
- Flux >= v2.0.0, <= 2.10.x
- flux-operator >= v0.6.0 (optional, for `FluxInstance` and `FluxReport`;
  `ResourceSet` and `ResourceSetInputProvider` need v0.14.0)
- kustomize-controller >= v1.0.0
- helm-controller >= v0.35.0
- image-automation-controller >= v0.35.0
- image-reflector-controller >= v0.29.0
- notification-controller >= v1.0.0
- source-controller >= v1.0.0
- source-watcher >= v2.0.0 (optional, for `ArtifactGenerator`)

## Supported APIs

### fluxcd.controlplane.io

Resources managed by the
[flux-operator](https://github.com/controlplaneio-fluxcd/flux-operator).

| API Version | Kind                       | Short Name | Scope      | Description                                                   |
| ----------- | -------------------------- | ---------- | ---------- | ------------------------------------------------------------- |
| v1          | `FluxInstance`             |            | Namespaced | Manages the installation and configuration of a Flux instance |
| v1          | `FluxReport`               |            | Namespaced | Reports the status and health of a Flux installation          |
| v1          | `ResourceSet`              | `rset`     | Namespaced | Group of Kubernetes resources managed as a single unit        |
| v1          | `ResourceSetInputProvider` | `rsip`     | Namespaced | Provides inputs for `ResourceSet` templating                  |

### source.toolkit.fluxcd.io

Resources managed by the
[source-controller](https://github.com/fluxcd/source-controller).

| API Version | Kind               | Short Name | Scope      | Description                                                                                                                        |
| ----------- | ------------------ | ---------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| v1          | `GitRepository`    | `gitrepo`  | Namespaced | Defines a Git repository as a source                                                                                               |
| v1beta2, v1 | `OCIRepository`    | `ocirepo`  | Namespaced | Defines an OCI artifact repository as a source                                                                                     |
| v1beta2, v1 | `HelmRepository`   | `helmrepo` | Namespaced | Defines a Helm chart repository as a source                                                                                        |
| v1beta2, v1 | `HelmChart`        | `hc`       | Namespaced | Defines a Helm chart produced from a source                                                                                        |
| v1beta2, v1 | `Bucket`           |            | Namespaced | Defines an S3-compatible bucket as a source                                                                                        |
| v1          | `ExternalArtifact` | `ea`       | Namespaced | An artifact produced by a controller other than source-controller, such as the `ArtifactGenerator` of source-watcher (Flux >= 2.7) |

### source.extensions.fluxcd.io

Resources managed by the
[source-watcher](https://github.com/fluxcd/source-watcher), an optional Flux
component (Flux >= 2.7). An `ArtifactGenerator` is suspended and resumed by
its `source.extensions.fluxcd.io/reconcile` annotation.

| API Version | Kind                | Short Name | Scope      | Description                                                     |
| ----------- | ------------------- | ---------- | ---------- | --------------------------------------------------------------- |
| v1beta1     | `ArtifactGenerator` | `ag`       | Namespaced | Composes and decomposes sources into `ExternalArtifact` objects |

### kustomize.toolkit.fluxcd.io

Resources managed by the
[kustomize-controller](https://github.com/fluxcd/kustomize-controller).

| API Version | Kind            | Short Name | Scope      | Description                                         |
| ----------- | --------------- | ---------- | ---------- | --------------------------------------------------- |
| v1          | `Kustomization` | `ks`       | Namespaced | Builds and applies Kustomize overlays from a source |

### helm.toolkit.fluxcd.io

Resources managed by the
[helm-controller](https://github.com/fluxcd/helm-controller).

| API Version          | Kind          | Short Name | Scope      | Description                                      |
| -------------------- | ------------- | ---------- | ---------- | ------------------------------------------------ |
| v2beta1, v2beta2, v2 | `HelmRelease` | `hr`       | Namespaced | Manages a Helm release built from a chart source |

### image.toolkit.fluxcd.io

Resources managed by the
[image-reflector-controller](https://github.com/fluxcd/image-reflector-controller)
and
[image-automation-controller](https://github.com/fluxcd/image-automation-controller).

| API Version          | Kind                    | Short Name                 | Scope      | Description                                   |
| -------------------- | ----------------------- | -------------------------- | ---------- | --------------------------------------------- |
| v1beta2, v1          | `ImageRepository`       | `imgrepo`, `imagerepo`     | Namespaced | Scans a container image repository for tags   |
| v1beta2, v1          | `ImagePolicy`           | `imgpol`, `imagepol`       | Namespaced | Selects the latest image based on a policy    |
| v1beta1, v1beta2, v1 | `ImageUpdateAutomation` | `iua`, `imgupd`, `imgauto` | Namespaced | Automates image updates committed back to Git |

### notification.toolkit.fluxcd.io

Resources managed by the
[notification-controller](https://github.com/fluxcd/notification-controller).

| API Version          | Kind       | Short Name | Scope      | Description                                          |
| -------------------- | ---------- | ---------- | ---------- | ---------------------------------------------------- |
| v1beta2, v1beta3, v1 | `Provider` |            | Namespaced | Represents a notification or event provider          |
| v1beta2, v1beta3, v1 | `Alert`    |            | Namespaced | Configures events dispatched to a `Provider`         |
| v1                   | `Receiver` |            | Namespaced | Defines a webhook receiver to trigger reconciliation |

## Install

Open Freelens and go to Extensions (`ctrl`+`shift`+`E` or
`cmd`+`shift`+`E`). The field at the top takes a package name, the URL of a
tarball, or the path to a tarball or a directory.

### From the registry

Enter `@freelensapp/fluxcd-extension` and press Install.

Alternatively, open the following URL in the browser to install directly:

[freelens://app/extensions/install/%40freelensapp%2Ffluxcd-extension](freelens://app/extensions/install/%40freelensapp%2Ffluxcd-extension)

### From a release tarball

Each [release](https://github.com/freelensapp/freelens-fluxcd-extension/releases)
has the extension as `freelensapp-fluxcd-extension-<version>.tgz`, with its
checksum in `freelensapp-fluxcd-extension-<version>.tgz.sha256`. Use the
latest release with Freelens 2.2 or newer, release 6.2.0 with Freelens 2.0 and
2.1, and a 5.x release with Freelens 1.x.

- Enter the URL of the `.tgz` asset and press Install. Freelens downloads the
  `.tgz.sha256` next to it and checks the tarball against it.
- Or download both files into one directory and enter the path to the `.tgz`,
  or drop the `.tgz` on the Freelens window. Freelens checks it against the
  `.tgz.sha256` next to it.

### From a directory

Build the extension (see below), then enter the path to your checkout, the
directory with `package.json`, and press Install. Freelens runs the extension
from that directory, from the files in `dist/`, and lists it as unverified.
This is how you work on the extension: see
[Development loop](#development-loop).

### Migrating from `@freelensapp/extension-fluxcd`

The package was renamed from `@freelensapp/extension-fluxcd` to
`@freelensapp/fluxcd-extension` starting with v4.0.0.

If you have the old package installed, you will not receive updates and may
encounter issues with newer Flux versions (e.g., Flux 2.7+ which removed
v1beta1 APIs).

To migrate:

1. Open Freelens Extensions (`ctrl`+`shift`+`E` or `cmd`+`shift`+`E`)
2. Uninstall `@freelensapp/extension-fluxcd` (the old package)
3. Install `@freelensapp/fluxcd-extension` (the new package)

## Build from the source

You can build the extension from this repository.

### Prerequisites

Use [NVM](https://github.com/nvm-sh/nvm),
[mise-en-place](https://mise.jdx.dev/), or
[windows-nvm](https://github.com/coreybutler/nvm-windows) to install the
Node.js version in `.nvmrc`.

From the root of this repository:

```sh
nvm install
# or
mise install
# or
winget install CoreyButler.NVMforWindows
nvm install "$(cat .nvmrc)"
nvm use "$(cat .nvmrc)"
```

Install pnpm. `mise install` above already did, otherwise use any other
installer:

```sh
curl -fsSL https://get.pnpm.io/install.sh | sh -
# or
brew install pnpm
# or
winget install pnpm.pnpm
# or
npm install -g pnpm
```

Any recent pnpm works: in this repository it switches itself to the version
of `packageManager` in `package.json`.

### Build extension

```sh
pnpm install
pnpm build
```

The extension is built into `dist/`. To pack it into a tarball:

```sh
pnpm pack
```

One script to bump the prerelease version, build and pack the extension for
testing:

```sh
pnpm pack:dev
```

The tarball is placed in the current directory. Install it as described in
[From a release tarball](#from-a-release-tarball).

### Development loop

Install the extension from your checkout once, as described in
[From a directory](#from-a-directory), then run:

```sh
pnpm dev
```

It rebuilds the extension whenever a source file changes, and Freelens
reloads the extension after each rebuild, without a restart and without
packing. Stop it with `ctrl`+`C`.

Neither `pnpm build` nor `pnpm dev` type-checks; run `pnpm type:check` for
that. A change to `main` or `renderer` in `package.json` needs Freelens
restarted once.

To check the extension in Freelens with an AI agent, see "Checking the
Extension in Freelens Dev" in [AGENTS.md](AGENTS.md).

### Check the code

```sh
pnpm type:check
pnpm test:unit
pnpm lint:check
pnpm knip:check
```

and, for the formats that Biome does not cover:

```sh
pnpm trunk:check
```

### Integration tests

The integration tests drive Freelens dev, started from a
[freelensapp/freelens](https://github.com/freelensapp/freelens) checkout,
against a [kind](https://kind.sigs.k8s.io/) cluster. In the Freelens checkout:

```sh
pnpm dev
```

Freelens dev lists no cluster until a kubeconfig is added in Preferences >
Kubernetes > Kubeconfig Syncs. Add one with the kind cluster, for example:

```sh
kubectl config view --minify --flatten --context kind-kind > ~/kind-kind.kubeconfig
```

Then, with the kind cluster running, in the extension repository:

```sh
pnpm build
pnpm test:integration
```

The tests install the checkout in place, replacing any other installation of
the extension in Freelens dev. They apply the Flux and Flux Operator CRDs and
delete them afterwards, and with them every Flux object, so use a kind cluster
with nothing worth keeping, not one that runs Flux. Without Freelens dev or
the cluster the tests are skipped.

Optional variables:

- `TEST_FLUX_VERSION`: the Flux version whose CRDs and test objects the tests
  use, one of `integration/fixtures/flux-versions.yaml`, the newest by
  default. CI runs every one of them.
- `TEST_KIND_CLUSTER_NAME`: the kind cluster, `kind` by default, used
  through the context `kind-<name>`.
- `FREELENS_CDP_URL`: the CDP endpoint of Freelens dev,
  `http://127.0.0.1:9223` by default.
- `FREELENS_MAIN_LOG`: a log of the main process to check for errors, such
  as its `lens.log`. Without it only the renderer's errors are checked.

## License

Copyright (c) 2025-2026 Freelens Authors.

[MIT License](https://opensource.org/licenses/MIT)

Based on:

- <https://github.com/appvia/lens-extension-fluxcd>
- <https://github.com/okaufmann/lens-extension-fluxcd>
