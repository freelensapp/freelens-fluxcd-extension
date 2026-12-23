// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HelmRepository, type HelmRepositorySpec } from "../../../k8s/fluxcd/source/helmrepository-v1beta2";
import { HelmRepositoryDetails } from "./helm-repository-details-v1beta2";

afterEach(() => {
  cleanup();
});

const getItems = (spec: Partial<HelmRepositorySpec>) => {
  const object = new HelmRepository({
    apiVersion: "source.toolkit.fluxcd.io/v1beta2",
    kind: "HelmRepository",
    metadata: { name: "podinfo", namespace: "fluxcd-test" },
    spec: { url: "oci://example.com/charts", ...spec },
  } as never);
  render(<HelmRepositoryDetails object={object} />);
  return screen.getAllByTestId("drawer-item").map(({ textContent }) => textContent);
};

describe("the details of a HelmRepository v1beta2", () => {
  it("show the provider and the insecure registry of an OCI repository", () => {
    const items = getItems({ type: "oci", interval: "1h", provider: "aws", insecure: true });

    expect(items).toContain("Interval: 1h");
    expect(items).toContain("Authentication Provider: aws");
    expect(items).toContain("Insecure Container Registry: True");
  });

  it("show the default provider of an OCI repository without one", () => {
    expect(getItems({ type: "oci" })).toContain("Authentication Provider: generic");
  });

  it("hide what an HTTP repository does not set", () => {
    const items = getItems({ type: "default" }).join();

    expect(items).not.toMatch(/Interval|Authentication Provider|Insecure/);
  });
});
