import { FluxInstance } from "../k8s/fluxcd/controlplane/fluxinstance-v1";
import { ResourceSet } from "../k8s/fluxcd/controlplane/resourceset-v1";
import { ResourceSetInputProvider } from "../k8s/fluxcd/controlplane/resourcesetinputprovider-v1";
import { HelmRelease } from "../k8s/fluxcd/helm/helmrelease-v2";
import { Kustomization } from "../k8s/fluxcd/kustomize/kustomization-v1";
import { ArtifactGenerator } from "../k8s/fluxcd/source/artifactgenerator-v1beta1";
import { Bucket } from "../k8s/fluxcd/source/bucket-v1";
import { ExternalArtifact } from "../k8s/fluxcd/source/externalartifact-v1";
import { GitRepository } from "../k8s/fluxcd/source/gitrepository-v1";
import { HelmChart } from "../k8s/fluxcd/source/helmchart-v1";
import { HelmRepository } from "../k8s/fluxcd/source/helmrepository-v1";
import { OCIRepository } from "../k8s/fluxcd/source/ocirepository-v1";
import { getStatusName } from "./overview-status";

import type { Renderer } from "@freelensapp/extensions";

import type { ResourceMapKind, ResourceMapKindRef, ResourceMapRelated, ResourceMapStatus } from "./resource-map";

type KubeObject = Renderer.K8sApi.KubeObject;

const refTo = ({ kind, crd }: { kind: string; crd: { apiVersions: readonly string[] } }): ResourceMapKindRef => ({
  kind,
  apiVersion: crd.apiVersions[0],
});

const sources = [GitRepository, OCIRepository, HelmRepository, Bucket];
const artifacts = [HelmChart, ExternalArtifact];
// A reference to a source names its kind, and can leave out its group.
const sourceRefs = new Map([...sources, ...artifacts].map((model) => [model.kind as string, refTo(model)]));

const workloads: ResourceMapKindRef[] = [
  { kind: "Deployment", apiVersion: "apps/v1" },
  { kind: "StatefulSet", apiVersion: "apps/v1" },
  { kind: "DaemonSet", apiVersion: "apps/v1" },
  { kind: "CronJob", apiVersion: "batch/v1" },
];

/**
 * They are drawn by the names that the others use: the map never loads them. A lane before a Kustomization or a
 * HelmRelease has those that configure it, and the last one those that its workloads use.
 */
const configs: ResourceMapKindRef[] = [
  { kind: "ConfigMap", apiVersion: "v1" },
  { kind: "Secret", apiVersion: "v1" },
];

/**
 * The prefix of the labels, `<prefix>/name` and `<prefix>/namespace`, that each controller sets on every object it
 * applies. They tell the same as the inventory of the one that applies, which can have hundreds of entries.
 */
const appliers = [
  { prefix: "kustomize.toolkit.fluxcd.io", ref: refTo(Kustomization) },
  { prefix: "helm.toolkit.fluxcd.io", ref: refTo(HelmRelease) },
  { prefix: "resourceset.fluxcd.controlplane.io", ref: refTo(ResourceSet) },
  { prefix: "fluxcd.controlplane.io", ref: refTo(FluxInstance) },
];

const relateToApplier = ({ metadata: { labels } }: KubeObject): ResourceMapRelated[] =>
  appliers.flatMap(({ prefix, ref }) => {
    const name = labels?.[`${prefix}/name`];

    return name
      ? [{ ref: { ...ref, name, namespace: labels[`${prefix}/namespace`] }, label: "applies", direction: "from" }]
      : [];
  });

const relateToSource = (
  object: KubeObject,
  source: { kind: string; name: string; namespace?: string } | undefined,
): ResourceMapRelated[] => {
  const ref = source && sourceRefs.get(source.kind);

  return ref
    ? [
        {
          ref: { ...ref, name: source.name, namespace: source.namespace || object.getNs() },
          label: "is the source of",
          direction: "from",
        },
      ]
    : [];
};

const relateToDependencies = (
  object: KubeObject,
  kind: ResourceMapKindRef,
  dependencies: readonly { name: string; namespace?: string }[] = [],
): ResourceMapRelated[] =>
  dependencies.map(({ name, namespace }) => ({
    ref: { ...kind, name, namespace: namespace || object.getNs() },
    label: "is needed by",
    direction: "from",
  }));

/** The ConfigMaps and the Secrets that values or variables come from, which are in the namespace of the object. */
const relateToConfigs = (
  object: KubeObject,
  references: readonly { kind: string; name: string }[] = [],
): ResourceMapRelated[] =>
  references.map(({ kind, name }) => ({
    ref: { kind, apiVersion: "v1", name, namespace: object.getNs() },
    label: "configures",
    direction: "from",
  }));

/** The HelmChart that the controller made from `spec.chart`, or its source as long as there is none. */
const relateToChart = (release: HelmRelease): ResourceMapRelated[] => {
  const { chartRef, chart } = release.spec;

  if (chartRef) return relateToSource(release, chartRef);

  const [namespace, name] = release.status?.helmChart?.split("/") ?? [];

  return relateToSource(release, name ? { kind: HelmChart.kind, name, namespace } : chart?.spec.sourceRef);
};

const healths = {
  Ready: "ok",
  "Not Ready": "error",
  "In progress": "warning",
  Suspended: "unknown",
  Unknown: "unknown",
} as const satisfies Record<ReturnType<typeof getStatusName>, ResourceMapStatus["health"]>;

const statusOf = (object: Parameters<typeof getStatusName>[0]): ResourceMapStatus => {
  const status = getStatusName(object);

  return { health: healths[status], status };
};

/** What the color does not tell apart: a suspended object and one without a status are both gray. */
const shortStatuses: Partial<Record<ReturnType<typeof getStatusName>, string>> = { Suspended: "II", Unknown: "?" };

const shortStatusOf = (object: Parameters<typeof getStatusName>[0]) => shortStatuses[getStatusName(object)];

/** `main@a1b2c3d` of `refs/heads/main@sha1:a1b2c3d…`. A digest alone says nothing to a reader. */
const shortRevision = (revision: string | undefined) => {
  const [name, digest] = revision?.replace(/^refs\/(heads|tags)\//, "").split("@") ?? [];

  if (!name || /^sha\d+:/.test(name)) return undefined;

  return digest ? `${name}@${digest.replace(/^\w+:/, "").slice(0, 7)}` : name;
};

const revisionOf = ({ status }: { status?: { artifact?: { revision?: string }; lastAppliedRevision?: string } }) =>
  shortRevision(status?.lastAppliedRevision ?? status?.artifact?.revision);

/** Where the capitals of a kind are not enough: both HelmRelease and HelmRepository would be `HR`. */
const shortNames: Partial<Record<string, string>> = {
  [GitRepository.kind]: "GIT",
  [HelmRepository.kind]: "HELM",
  [Bucket.kind]: "BKT",
  [Kustomization.kind]: "KS",
};

const describedKinds: ResourceMapKind[] = [
  ...[...sources, FluxInstance, ResourceSetInputProvider].map((model) => ({ ...refTo(model), statusOf })),
  {
    ...refTo(ArtifactGenerator),
    statusOf,
    relate: (generator: ArtifactGenerator) => [
      ...generator.spec.sources.flatMap((source) => relateToSource(generator, source)),
      ...(generator.status?.inventory ?? []).flatMap(({ kind = "ExternalArtifact", name, namespace }) =>
        kind === "ExternalArtifact"
          ? [{ ref: { ...refTo(ExternalArtifact), name, namespace: namespace || generator.getNs() }, label: "makes" }]
          : [],
      ),
    ],
  },
  {
    ...refTo(ResourceSet),
    statusOf,
    relate: (resourceSet: ResourceSet) => [
      ...relateToApplier(resourceSet),
      ...(resourceSet.spec.inputsFrom ?? []).flatMap(({ name }): ResourceMapRelated[] =>
        name
          ? [
              {
                ref: { ...refTo(ResourceSetInputProvider), name, namespace: resourceSet.getNs() },
                label: "gives inputs to",
                direction: "from",
              },
            ]
          : [],
      ),
    ],
  },
  { ...refTo(ExternalArtifact), statusOf },
  {
    ...refTo(HelmChart),
    statusOf,
    relate: (chart: HelmChart) => relateToSource(chart, chart.spec.sourceRef),
  },
  {
    ...refTo(Kustomization),
    statusOf,
    relate: (kustomization: Kustomization) => [
      ...relateToApplier(kustomization),
      ...relateToSource(kustomization, kustomization.spec.sourceRef),
      ...relateToDependencies(kustomization, refTo(Kustomization), kustomization.spec.dependsOn),
      ...relateToConfigs(kustomization, kustomization.spec.postBuild?.substituteFrom),
    ],
  },
  {
    ...refTo(HelmRelease),
    statusOf,
    relate: (release: HelmRelease) => [
      ...relateToApplier(release),
      ...relateToChart(release),
      ...relateToDependencies(release, refTo(HelmRelease), release.spec.dependsOn),
      ...relateToConfigs(release, release.spec.valuesFrom),
    ],
  },
  ...workloads.map((workload) => ({ ...workload, onlyConnected: true, relate: relateToApplier })),
  ...configs.map((config) => ({ ...config, onlyConnected: true })),
];

/**
 * The kinds of the map: from the sources over what applies them to the workloads and their configuration. The sources do not show what applies
 * them, although a Kustomization often does: each would point back at the beginning of the map.
 */
export const resourceMapKinds: ResourceMapKind[] = describedKinds.map((entry) => ({
  ...entry,
  shortName: shortNames[entry.kind],
  // The workloads are not of Flux.
  ...(entry.statusOf && {
    shortStatusOf,
    detailOf: entry.kind === HelmRelease.kind ? HelmRelease.getChartVersion : revisionOf,
  }),
}));

export const resourceMapLanes = [
  { title: "Sources", kinds: [...[...sources, FluxInstance, ResourceSetInputProvider].map(refTo), ...configs] },
  { kinds: [ArtifactGenerator, ResourceSet].map(refTo) },
  { kinds: [refTo(ExternalArtifact)] },
  { title: "Kustomizations, charts", kinds: [...[Kustomization, HelmChart].map(refTo), ...configs] },
  { kinds: [refTo(HelmRelease)] },
  { title: "Workloads", kinds: workloads },
  { title: "Config", kinds: configs },
];
