// @vitest-environment jsdom

import { Renderer } from "@freelensapp/extensions";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Kustomization } from "../../../k8s/fluxcd/kustomize/kustomization-v1";
import { KustomizationDetails } from "./kustomization-details-v1";

// What the host rejects with for an object that does not exist: a
// `JsonApiErrorParsed` with the `Status` of the API server.
const notFound = (name: string) => ({
  error: { kind: "Status", apiVersion: "v1", code: 404, reason: "NotFound", message: `configmaps "${name}" not found` },
  code: 404,
  isUsedForNotification: false,
});

const unhandledRejections: unknown[] = [];
const onUnhandledRejection = (reason: unknown) => unhandledRejections.push(reason);

beforeEach(() => {
  unhandledRejections.length = 0;
  process.on("unhandledRejection", onUnhandledRejection);
  vi.spyOn(Kustomization, "getStore").mockReturnValue({ getByName: () => undefined } as never);
});

afterEach(() => {
  process.off("unhandledRejection", onUnhandledRejection);
  cleanup();
  vi.restoreAllMocks();
});

type DetailsProps = Parameters<typeof KustomizationDetails>[0];

const kustomization = (substituteFrom: { kind: string; name: string; optional?: boolean }[]) =>
  new Kustomization({
    apiVersion: "kustomize.toolkit.fluxcd.io/v1",
    kind: "Kustomization",
    metadata: { name: "podinfo", namespace: "fluxcd-test" },
    spec: {
      interval: "10m",
      prune: true,
      sourceRef: { kind: "GitRepository", name: "podinfo" },
      postBuild: { substituteFrom },
    },
  } as unknown as ConstructorParameters<typeof Kustomization>[0]);

const renderDetails = (object: Kustomization) =>
  render(<KustomizationDetails {...({ object } as unknown as DetailsProps)} />);

describe("KustomizationDetails", () => {
  it("skips a source of variables that does not exist and shows the next one", async () => {
    const get = vi
      .spyOn(Renderer.K8sApi.configMapApi, "get")
      .mockImplementation(async ({ name }) =>
        name === "missing" ? Promise.reject(notFound(name)) : ({ data: { cluster_env: "prod" } } as never),
      );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    renderDetails(
      kustomization([
        { kind: "ConfigMap", name: "missing", optional: true },
        { kind: "ConfigMap", name: "vars" },
      ]),
    );

    expect((await screen.findByText(/cluster_env/)).textContent).toBe("cluster_env: prod");
    expect(get.mock.calls.map(([descriptor]) => descriptor)).toEqual([
      { name: "missing", namespace: "fluxcd-test" },
      { name: "vars", namespace: "fluxcd-test" },
    ]);
    expect(warn).not.toHaveBeenCalled();
    expect(unhandledRejections).toEqual([]);
  });

  it("warns of a source that cannot be read for another reason and goes on", async () => {
    vi.spyOn(Renderer.K8sApi.configMapApi, "get").mockImplementation(async ({ name }) =>
      name === "forbidden"
        ? Promise.reject({ error: { kind: "Status", code: 403, reason: "Forbidden" } })
        : ({ data: { cluster_env: "prod" } } as never),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    renderDetails(
      kustomization([
        { kind: "ConfigMap", name: "forbidden" },
        { kind: "ConfigMap", name: "vars" },
      ]),
    );

    expect((await screen.findByText(/cluster_env/)).textContent).toBe("cluster_env: prod");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("fluxcd-test/forbidden");
    expect(unhandledRejections).toEqual([]);
  });

  describe("Last Applied and Last Attempted Revision", () => {
    const revisionItems = (status: { lastAppliedRevision?: string; lastAttemptedRevision?: string }) => {
      const object = kustomization([]);
      object.status = status;
      renderDetails(object);
      return screen
        .getAllByTestId("drawer-item")
        .map((item) => item.textContent)
        .filter((item) => item?.startsWith("Last A"));
    };

    it("hides the Last Attempted Revision when it equals the Last Applied Revision", () => {
      expect(revisionItems({ lastAppliedRevision: "main@sha1:abc", lastAttemptedRevision: "main@sha1:abc" })).toEqual([
        "Last Applied Revision: main@sha1:abc",
      ]);
    });

    it("shows both when they differ", () => {
      expect(revisionItems({ lastAppliedRevision: "main@sha1:abc", lastAttemptedRevision: "main@sha1:def" })).toEqual([
        "Last Applied Revision: main@sha1:abc",
        "Last Attempted Revision: main@sha1:def",
      ]);
    });

    it("shows the Last Attempted Revision alone when nothing has been applied yet", () => {
      expect(revisionItems({ lastAttemptedRevision: "main@sha1:def" })).toEqual([
        "Last Attempted Revision: main@sha1:def",
      ]);
    });

    it("hides both without a revision", () => {
      expect(revisionItems({})).toEqual([]);
    });
  });
});

describe("KustomizationDetails kubeConfig", () => {
  const kubeConfigItems = (kubeConfig: Record<string, unknown>) => {
    const object = kustomization([]);
    object.spec.kubeConfig = kubeConfig;
    renderDetails(object);
    return screen
      .getAllByTestId("drawer-item")
      .map((item) => item.textContent)
      .filter((item) => item?.startsWith("Kube Config"));
  };

  it("shows the key of the Secret next to it", () => {
    expect(kubeConfigItems({ secretRef: { name: "cluster", key: "kubeconfig" } })).toEqual([
      "Kube Config: cluster",
      "Kube Config Key: kubeconfig",
    ]);
  });

  it("shows the default keys of the Secret without a key", () => {
    expect(kubeConfigItems({ secretRef: { name: "cluster" } })).toEqual([
      "Kube Config: cluster",
      "Kube Config Key: value or value.yaml (default)",
    ]);
  });

  it("shows no key for a ConfigMap", () => {
    expect(kubeConfigItems({ configMapRef: { name: "cluster" } })).toEqual(["Kube Config: cluster"]);
  });
});

describe("KustomizationDetails substituteFrom", () => {
  it("shows the variables of a ConfigMap and a Secret of the same name", async () => {
    vi.spyOn(Renderer.K8sApi.configMapApi, "get").mockResolvedValue({ data: { cluster_env: "prod" } } as never);
    vi.spyOn(Renderer.K8sApi.secretsApi, "get").mockResolvedValue({ data: { token: btoa("secret") } } as never);
    const error = vi.spyOn(console, "error");

    const { container } = renderDetails(
      kustomization([
        { kind: "ConfigMap", name: "vars" },
        { kind: "Secret", name: "vars" },
      ]),
    );

    await screen.findByText(/token/);
    const variables = [...container.querySelectorAll("pre")].map((pre) => pre.textContent);
    expect(variables).toEqual(["cluster_env: prod", "token: secret"]);
    expect(error).not.toHaveBeenCalled();
  });
});
