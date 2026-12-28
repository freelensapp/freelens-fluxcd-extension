import { describe, expect, it } from "vitest";
import { ResourceSet } from "../k8s/fluxcd/controlplane/resourceset-v1";
import { HelmRelease } from "../k8s/fluxcd/helm/helmrelease-v2";
import { Kustomization } from "../k8s/fluxcd/kustomize/kustomization-v1";
import { ArtifactGenerator } from "../k8s/fluxcd/source/artifactgenerator-v1beta1";
import { HelmChart } from "../k8s/fluxcd/source/helmchart-v1";
import { HelmRepository } from "../k8s/fluxcd/source/helmrepository-v1";
import { resourceMapKinds, resourceMapLanes } from "./resource-map-kinds";

type Model = new (data: never) => { kind: string; apiVersion: string };

const object = (Model: Model, data: { labels?: Record<string, string>; spec?: unknown; status?: unknown } = {}) => {
  const { labels, ...rest } = data;
  const { kind, crd } = Model as unknown as { kind: string; crd: { apiVersions: string[] } };

  return new Model({
    kind,
    apiVersion: crd.apiVersions[0],
    metadata: { name: "one", namespace: "apps", labels },
    spec: {},
    ...rest,
  } as never);
};

const entryOf = (kind: string) => resourceMapKinds.find((entry) => entry.kind === kind);

/** The arrows of an object, as `from -> to`, with `one` for the object itself. */
const relationsOf = (of: { kind: string }) =>
  (entryOf(of.kind)?.relate?.(of) ?? []).map(({ ref, label, direction }) => {
    const other = `${ref.kind} ${ref.namespace}/${ref.name}`;

    return direction === "from" ? `${other} ${label} one` : `one ${label} ${other}`;
  });

describe("the kinds of the resource map", () => {
  it("has a column for each of them", () => {
    const inLanes = resourceMapLanes.flatMap(({ kinds }) => kinds.map(({ kind }) => kind));

    expect([...new Set(inLanes)].sort()).toEqual(resourceMapKinds.map(({ kind }) => kind).sort());
  });

  it("tells the sources and the releases apart by their short names", () => {
    const shortNames = resourceMapKinds.flatMap(({ shortName }) => shortName ?? []);

    expect(shortNames.sort()).toEqual(["BKT", "GIT", "HELM", "KS"]);
  });

  it("shows the revision or the version of an object, without what a reader cannot use", () => {
    const detailOf = (of: { kind: string }) => entryOf(of.kind)?.detailOf?.(of);
    const applied = (lastAppliedRevision?: string) => object(Kustomization, { status: { lastAppliedRevision } });

    expect(detailOf(applied("refs/heads/main@sha1:0123456789abcdef"))).toBe("main@0123456");
    expect(detailOf(applied("6.5.0@sha256:0123456789abcdef"))).toBe("6.5.0@0123456");
    expect(detailOf(applied("sha256:0123456789abcdef"))).toBeUndefined();
    expect(detailOf(applied())).toBeUndefined();
    expect(detailOf(object(HelmChart, { status: { artifact: { revision: "6.5.0" } } }))).toBe("6.5.0");
    expect(detailOf(object(HelmRelease, { status: { history: [{ chartVersion: "2.0.0" }] } }))).toBe("2.0.0");
    expect(entryOf("Deployment")?.detailOf).toBeUndefined();
  });

  it("marks on a bead what its color does not tell apart", () => {
    const shortStatusOf = (spec: object, status?: object) =>
      entryOf(Kustomization.kind)?.shortStatusOf?.(object(Kustomization, { spec, status }));

    expect(shortStatusOf({ suspend: true })).toBe("II");
    expect(shortStatusOf({})).toBe("?");
    expect(shortStatusOf({}, { conditions: [{ type: "Ready", status: "False" }] })).toBeUndefined();
  });

  it("connects a Kustomization with its source, what it waits for and what applies it", () => {
    const kustomization = object(Kustomization, {
      labels: { "kustomize.toolkit.fluxcd.io/name": "root", "kustomize.toolkit.fluxcd.io/namespace": "flux-system" },
      spec: {
        sourceRef: { kind: "GitRepository", name: "repo", namespace: "flux-system" },
        dependsOn: [{ name: "infra" }],
        postBuild: { substituteFrom: [{ kind: "ConfigMap", name: "vars" }] },
      },
    });

    expect(relationsOf(kustomization)).toEqual([
      "Kustomization flux-system/root applies one",
      "GitRepository flux-system/repo is the source of one",
      "Kustomization apps/infra is needed by one",
      "ConfigMap apps/vars configures one",
    ]);
  });

  it("connects a HelmRelease with its chart, or with the source as long as there is no chart", () => {
    const spec = { chart: { spec: { chart: "web", sourceRef: { kind: "HelmRepository", name: "charts" } } } };

    expect(relationsOf(object(HelmRelease, { spec }))).toEqual(["HelmRepository apps/charts is the source of one"]);
    expect(relationsOf(object(HelmRelease, { spec, status: { helmChart: "flux-system/apps-one" } }))).toEqual([
      "HelmChart flux-system/apps-one is the source of one",
    ]);
    expect(relationsOf(object(HelmRelease, { spec: { chartRef: { kind: "OCIRepository", name: "web" } } }))).toEqual([
      "OCIRepository apps/web is the source of one",
    ]);
  });

  it("connects a HelmRelease with what its values come from", () => {
    const spec = { valuesFrom: [{ kind: "Secret", name: "values" }] };

    expect(relationsOf(object(HelmRelease, { spec }))).toEqual(["Secret apps/values configures one"]);
  });

  it("connects the artifacts of an ArtifactGenerator, and not its namespaces", () => {
    const generator = object(ArtifactGenerator, {
      spec: { sources: [{ alias: "repo", kind: "GitRepository", name: "repo" }] },
      status: { inventory: [{ name: "app" }, { kind: "Namespace", name: "team" }] },
    });

    expect(relationsOf(generator)).toEqual([
      "GitRepository apps/repo is the source of one",
      "one makes ExternalArtifact apps/app",
    ]);
  });

  it("connects a ResourceSet with the providers it names, and not with a selector", () => {
    const resourceSet = object(ResourceSet, { spec: { inputsFrom: [{ name: "pulls" }, { selector: {} }] } });

    expect(relationsOf(resourceSet)).toEqual(["ResourceSetInputProvider apps/pulls gives inputs to one"]);
  });

  it("connects a workload with what applies it, and has none for one that Flux does not know", () => {
    const deployment = (labels?: Record<string, string>) => ({ kind: "Deployment", metadata: { name: "one", labels } });

    expect(
      relationsOf(
        deployment({ "helm.toolkit.fluxcd.io/name": "web", "helm.toolkit.fluxcd.io/namespace": "flux-system" }),
      ),
    ).toEqual(["HelmRelease flux-system/web applies one"]);
    expect(relationsOf(deployment())).toEqual([]);
  });

  it("shows the status of the Overview", () => {
    const statusOf = (of: { kind: string }) => entryOf(of.kind)?.statusOf?.(of);
    const ready = (status: string) => ({ conditions: [{ type: "Ready", status }] });

    expect(statusOf(object(HelmChart, { status: ready("True") }))).toEqual({ health: "ok", status: "Ready" });
    expect(statusOf(object(HelmChart, { status: ready("False") }))).toEqual({ health: "error", status: "Not Ready" });
    expect(statusOf(object(HelmChart, { status: ready("Unknown") }))).toMatchObject({ health: "warning" });
    expect(statusOf(object(HelmChart, { spec: { suspend: true }, status: ready("False") }))).toEqual({
      health: "unknown",
      status: "Suspended",
    });
    expect(statusOf(object(HelmRepository, { spec: { type: "oci" } }))).toMatchObject({ health: "ok" });
  });
});
