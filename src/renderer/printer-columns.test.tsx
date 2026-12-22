// @vitest-environment jsdom

import { Renderer } from "@freelensapp/extensions";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import FluxCDExtension from "./index";
import { fluxOperatorReconcileAnnotation } from "./k8s/fluxcd/controlplane/types";
import { sourceWatcherReconcileAnnotation } from "./k8s/fluxcd/source/artifactgenerator-v1beta1";

import type { Common } from "@freelensapp/extensions";

type Registration = Common.Types.CustomResourceColumnsRegistration;

const { customResourceColumns, customResources } = new FluxCDExtension(
  {} as ConstructorParameters<typeof FluxCDExtension>[0],
);

const keyOf = ({ kind, apiVersions }: Pick<Registration, "kind" | "apiVersions">) => `${kind} ${apiVersions.join()}`;

const columnsOf = (kind: string, version: string) => {
  const registration = customResourceColumns.find(
    (registration) => registration.kind === kind && registration.apiVersions[0].endsWith(`/${version}`),
  );
  if (!registration) throw new Error(`no columns of ${kind} ${version}`);
  return registration.columns;
};

const conditions = (status: string, ...others: object[]) => [{ type: "Ready", status }, ...others];

/** The column as the host renders it: the component with the object and the value, or null for a hidden one. */
const renderColumn = (kind: string, version: string, name: string, object: object, value?: unknown) => {
  const { Render } = columnsOf(kind, version)[name];
  if (!Render) return null;
  const { container } = render(
    <Render
      object={new Renderer.K8sApi.LensExtensionKubeObject({ kind, metadata: {}, spec: {}, ...object } as never)}
      value={value}
      column={{ name, type: "string", jsonPath: "" } as never}
    />,
  );
  return container;
};

const badge = (container: HTMLElement | null) => {
  const element = container?.querySelector("span");
  return [element?.textContent, element?.className];
};

afterEach(() => {
  cleanup();
});

describe("customResourceColumns", () => {
  it("renders Ready of every model but the static Alert and Provider, which have no such column", () => {
    const withReady = customResourceColumns.filter(({ columns }) => columns.Ready?.Render).map(keyOf);
    const models = customResources.map(({ kind = "", crd }) => keyOf({ kind, apiVersions: crd?.apiVersions ?? [] }));
    const isStatic = (key: string) => /^(Alert|Provider) .*\/(v1|v1beta3)$/.test(key);

    expect(withReady.sort()).toEqual(models.filter((key) => !isStatic(key)).sort());
    expect(models.filter(isStatic)).toHaveLength(4);
  });

  it("registers each model once", () => {
    const keys = customResourceColumns.map(keyOf);

    expect(new Set(keys).size).toBe(keys.length);
  });

  it("leaves the message of the Ready condition to the host", () => {
    for (const { columns } of customResourceColumns) {
      expect(columns).not.toHaveProperty("Status");
    }
  });

  it("hides the columns that the details panel shows", () => {
    expect(columnsOf("GitRepository", "v1").URL).toEqual({ hidden: true });
    expect(columnsOf("ImagePolicy", "v1beta2")).toMatchObject({
      LatestImage: { hidden: true },
      Image: { hidden: true },
      Tag: { hidden: true },
    });
  });

  it("keeps the columns that the details panel of the version does not show", () => {
    for (const [kind, name] of [
      ["Bucket", "Endpoint"],
      ["HelmRepository", "URL"],
      ["OCIRepository", "URL"],
    ]) {
      expect(columnsOf(kind, "v1beta2")).not.toHaveProperty(name);
      expect(columnsOf(kind, "v1")).toHaveProperty(name);
    }
  });
});

describe("the Ready column", () => {
  it("shows the condition as the list pages do", () => {
    const ready = (object: object) => badge(renderColumn("GitRepository", "v1", "Ready", object));

    expect(ready({ status: { conditions: conditions("True") } })).toEqual(["Ready", "success"]);
    expect(ready({ status: { conditions: conditions("False") } })).toEqual(["Not Ready", "error"]);
    expect(ready({ status: { conditions: conditions("False", { type: "Stalled", status: "True" }) } })).toEqual([
      "Stalled",
      "error",
    ]);
    expect(ready({ status: { conditions: conditions("True", { type: "Reconciling", status: "True" }) } })).toEqual([
      "In Progress",
      "warning",
    ]);
    expect(ready({})).toEqual(["Unknown", ""]);
  });

  it("shows an object that spec.suspend suspends", () => {
    const object = { spec: { suspend: true }, status: { conditions: conditions("True") } };

    expect(badge(renderColumn("Kustomization", "v1", "Ready", object))).toEqual(["Suspended", "info"]);
  });

  it("shows an object that the annotation of its kind suspends", () => {
    for (const [kind, version, annotation] of [
      ["ArtifactGenerator", "v1beta1", sourceWatcherReconcileAnnotation],
      ["FluxInstance", "v1", fluxOperatorReconcileAnnotation],
    ]) {
      const object = {
        metadata: { annotations: { [annotation]: "disabled" } },
        status: { conditions: conditions("True") },
      };

      expect(badge(renderColumn(kind, version, "Ready", object))).toEqual(["Suspended", "info"]);
    }
  });

  it("shows an OCI HelmRepository, which has no conditions, as ready unless it is suspended", () => {
    const ready = (spec: object) => badge(renderColumn("HelmRepository", "v1", "Ready", { spec }));

    expect(ready({ type: "oci" })).toEqual(["Ready", "success"]);
    expect(ready({ type: "oci", suspend: true })).toEqual(["Suspended", "info"]);
    expect(ready({ type: "default" })).toEqual(["Unknown", ""]);
  });
});

describe("a column with a time", () => {
  it("shows the time, and nothing without one", () => {
    const lastRun = (value?: unknown) =>
      renderColumn("ImageUpdateAutomation", "v1beta2", "Last run", {}, value)?.textContent;

    expect(lastRun("2026-12-22T10:00:00Z")).toBe("2026-12-22T10:00:00Z");
    expect(lastRun()).toBe("");
  });
});
