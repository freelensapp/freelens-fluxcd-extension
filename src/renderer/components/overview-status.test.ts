import { describe, expect, it, vi } from "vitest";
import { getStats, getStatusProps } from "./overview-status";

import type { Renderer } from "@freelensapp/extensions";

type StatsObject = Parameters<typeof getStats>[0][number];

const object = (data: {
  kind?: string;
  metadata?: Record<string, unknown>;
  spec?: Record<string, unknown>;
  status?: Record<string, unknown>;
}) => ({ kind: "Kustomization", metadata: {}, spec: {}, ...data }) as unknown as StatsObject;

const readyCondition = (status: string) => ({ conditions: [{ type: "Ready", status }] });

describe("getStats", () => {
  // [ready, notReady, inProgress, suspended, unknown]
  const sum = (stats: number[]) => stats.reduce((a, b) => a + b, 0);

  it("counts a suspended object without a status as suspended only", () => {
    const objects = [
      object({ status: readyCondition("True") }),
      object({ status: readyCondition("False") }),
      object({ spec: { suspend: true } }),
    ];

    const stats = getStats(objects);

    expect(stats).toEqual([1, 1, 0, 1, 0]);
    expect(sum(stats)).toBe(objects.length);
  });

  it("counts a suspended object with conditions as suspended only", () => {
    const objects = [
      object({ spec: { suspend: true }, status: readyCondition("True") }),
      object({ spec: { suspend: true }, status: readyCondition("False") }),
      object({ spec: { suspend: true }, status: readyCondition("Unknown") }),
    ];

    const stats = getStats(objects);

    expect(stats).toEqual([0, 0, 0, 3, 0]);
    expect(sum(stats)).toBe(objects.length);
  });

  it("counts an object without a spec, as an ExternalArtifact, by its conditions", () => {
    const objects = [
      object({ kind: "ExternalArtifact", spec: undefined, status: readyCondition("True") }),
      object({ kind: "ExternalArtifact", spec: undefined }),
    ];

    const stats = getStats(objects);

    expect(stats).toEqual([1, 0, 0, 0, 1]);
    expect(sum(stats)).toBe(objects.length);
  });

  it("counts an ArtifactGenerator suspended by its annotation as suspended only", () => {
    const annotations = (value: string) => ({ annotations: { "source.extensions.fluxcd.io/reconcile": value } });
    const objects = [
      object({ kind: "ArtifactGenerator", metadata: annotations("disabled"), status: readyCondition("False") }),
      object({ kind: "ArtifactGenerator", metadata: annotations("enabled"), status: readyCondition("True") }),
      object({ kind: "ArtifactGenerator", status: readyCondition("True") }),
      // The annotation of source-watcher has no effect on another kind.
      object({ metadata: annotations("disabled"), status: readyCondition("True") }),
    ];

    const stats = getStats(objects);

    expect(stats).toEqual([3, 0, 0, 1, 0]);
    expect(sum(stats)).toBe(objects.length);
  });

  it.each(["FluxInstance", "FluxReport", "ResourceSet", "ResourceSetInputProvider"])(
    "counts a %s suspended by its annotation as suspended only",
    (kind) => {
      const annotations = (key: string, value: string) => ({ annotations: { [key]: value } });
      const objects = [
        object({
          kind,
          metadata: annotations("fluxcd.controlplane.io/reconcile", "disabled"),
          status: readyCondition("True"),
        }),
        object({
          kind,
          metadata: annotations("fluxcd.controlplane.io/reconcile", "Disabled"),
          status: readyCondition("False"),
        }),
        object({
          kind,
          metadata: annotations("fluxcd.controlplane.io/reconcile", "Enabled"),
          status: readyCondition("True"),
        }),
        object({ kind, status: readyCondition("True") }),
        // The annotation of source-watcher has no effect on a Flux Operator kind.
        object({
          kind,
          metadata: annotations("source.extensions.fluxcd.io/reconcile", "disabled"),
          status: readyCondition("True"),
        }),
      ];

      const stats = getStats(objects);

      expect(stats).toEqual([3, 0, 0, 2, 0]);
      expect(sum(stats)).toBe(objects.length);
    },
  );

  it("counts an ArtifactGenerator whose annotation is Disabled as suspended", () => {
    const objects = [
      object({
        kind: "ArtifactGenerator",
        metadata: { annotations: { "source.extensions.fluxcd.io/reconcile": "Disabled" } },
        status: readyCondition("True"),
      }),
      // The annotation of the Flux Operator has no effect on an ArtifactGenerator.
      object({
        kind: "ArtifactGenerator",
        metadata: { annotations: { "fluxcd.controlplane.io/reconcile": "disabled" } },
        status: readyCondition("True"),
      }),
    ];

    expect(getStats(objects)).toEqual([1, 0, 0, 1, 0]);
  });

  it("counts an object without a status that is not suspended as unknown", () => {
    const objects = [object({}), object({ spec: { suspend: false } })];

    const stats = getStats(objects);

    expect(stats).toEqual([0, 0, 0, 0, 2]);
    expect(sum(stats)).toBe(objects.length);
  });

  it("counts an object whose Ready condition is neither True nor False as in progress", () => {
    const objects = [object({ status: readyCondition("Unknown") }), object({ status: { conditions: [] } })];

    const stats = getStats(objects);

    expect(stats).toEqual([0, 0, 2, 0, 0]);
    expect(sum(stats)).toBe(objects.length);
  });

  it("counts an OCI HelmRepository as ready unless it is suspended", () => {
    const objects = [
      object({ kind: "HelmRepository", spec: { type: "oci" } }),
      object({ kind: "HelmRepository", spec: { type: "oci" }, status: readyCondition("False") }),
      object({ kind: "HelmRepository", spec: { type: "oci", suspend: true } }),
    ];

    const stats = getStats(objects);

    expect(stats).toEqual([2, 0, 0, 1, 0]);
    expect(sum(stats)).toBe(objects.length);
  });

  it.each(["Alert", "Provider"])(
    "counts a %s without conditions, a static object, as ready unless it is suspended",
    (kind) => {
      const objects = [
        object({ kind }),
        object({ kind, spec: { suspend: false } }),
        object({ kind, status: {} }),
        object({ kind, spec: { suspend: true } }),
      ];

      const stats = getStats(objects);

      expect(stats).toEqual([3, 0, 0, 1, 0]);
      expect(sum(stats)).toBe(objects.length);
    },
  );

  it.each(["Alert", "Provider"])("counts a %s with conditions, of v1beta2, by its Ready condition", (kind) => {
    const objects = [
      object({ kind, status: readyCondition("True") }),
      object({ kind, status: readyCondition("False") }),
      object({ kind, status: readyCondition("Unknown") }),
      object({ kind, spec: { suspend: true }, status: readyCondition("True") }),
    ];

    const stats = getStats(objects);

    expect(stats).toEqual([1, 1, 1, 1, 0]);
    expect(sum(stats)).toBe(objects.length);
  });
});

describe("getStatusProps", () => {
  const crd = {
    spec: { names: { kind: "GitRepository", singular: "gitrepository" } },
  } as Renderer.K8sApi.CustomResourceDefinition;

  const navigate = vi.fn(() => Promise.resolve());
  const extension = { navigate } as Partial<Renderer.LensExtension> as Renderer.LensExtension;

  // A different count for each status, so that a status that takes the count of another fails.
  const times = (count: number, data: Parameters<typeof object>[0]) =>
    Array.from({ length: count }, () => object(data));
  const objects = [
    ...times(5, { status: readyCondition("True") }),
    ...times(4, { status: readyCondition("False") }),
    ...times(3, { status: readyCondition("Unknown") }),
    ...times(2, { spec: { suspend: true } }),
    ...times(1, {}),
  ];

  it("has the number of objects and the categories of getStats, with their tones and colors of the theme", () => {
    expect(getStatusProps(extension, { title: "Git Repositories", crd, objects })).toMatchObject({
      title: "Git Repositories",
      total: 15,
      statuses: [
        { label: "Ready", count: 5, color: "var(--colorOk)", tone: "healthy" },
        { label: "Not Ready", count: 4, color: "var(--colorError)", tone: "failing" },
        { label: "In progress", count: 3, color: "var(--colorWarning)", tone: "neutral" },
        { label: "Suspended", count: 2, color: "var(--colorInfo)", tone: "neutral" },
        { label: "Unknown", count: 1, color: "var(--colorVague)", tone: "neutral" },
      ],
    });
  });

  it("opens the cluster page of the kind through the extension", () => {
    getStatusProps(extension, { title: "Git Repositories", crd, objects: [] }).onClick?.();

    expect(navigate).toHaveBeenCalledExactlyOnceWith("gitrepository");
  });
});
