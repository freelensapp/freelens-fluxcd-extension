// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ImageRepository, type ImageRepositorySpec } from "../../../k8s/fluxcd/image/imagerepository-v1beta2";
import { ImageRepositoryDetails } from "./image-repository-details-v1beta2";

afterEach(() => {
  cleanup();
});

type DetailsProps = Parameters<typeof ImageRepositoryDetails>[0];

const imageRepository = (status: Record<string, unknown>, spec: Partial<ImageRepositorySpec> = {}) =>
  new ImageRepository({
    apiVersion: "image.toolkit.fluxcd.io/v1beta2",
    kind: "ImageRepository",
    metadata: { name: "podinfo", namespace: "fluxcd-test" },
    spec: { image: "ghcr.io/stefanprodan/podinfo", interval: "5m", ...spec },
    status,
  } as unknown as ConstructorParameters<typeof ImageRepository>[0]);

const renderDetails = (object: ImageRepository) =>
  render(<ImageRepositoryDetails {...({ object } as unknown as DetailsProps)} />);

const drawerItems = () => screen.getAllByTestId("drawer-item").map((item) => item.textContent);

describe("ImageRepositoryDetails v1beta2", () => {
  // `latestTags` is `omitempty` without a marker in v1beta2 of image-reflector-controller: a scan that found no tags
  // has none.
  it("renders a scan result without latestTags", () => {
    renderDetails(imageRepository({ lastScanResult: { tagCount: 0, scanTime: "2026-10-11T17:00:00Z" } }));

    expect(drawerItems()).toContain("Tag Count: 0");
    expect(drawerItems().some((item) => item?.startsWith("Latest Tags"))).toBe(false);
  });

  // `spec.timeout` is optional, and image-reflector-controller scans with the interval as timeout without it
  // (`GetTimeout` of `ImageRepository`).
  it("shows the interval as the default timeout", () => {
    renderDetails(imageRepository({}));

    expect(drawerItems()).toContain("Timeout: 5m");
  });

  it("shows the provider and whether the registry is insecure", () => {
    renderDetails(imageRepository({}, { provider: "aws", insecure: true }));

    expect(drawerItems()).toContain("Authentication Provider: aws");
    expect(drawerItems()).toContain("Insecure: True");
  });

  it("shows the defaults of the provider and insecure", () => {
    renderDetails(imageRepository({}));

    expect(drawerItems()).toContain("Authentication Provider: generic");
    expect(drawerItems()).toContain("Insecure: False");
  });

  it("lists the latest tags of a scan result", () => {
    renderDetails(imageRepository({ lastScanResult: { tagCount: 2, latestTags: ["6.1.0", "6.0.0"] } }));

    expect(drawerItems()).toContain(": 6.1.0");
    expect(drawerItems()).toContain(": 6.0.0");
  });
});
