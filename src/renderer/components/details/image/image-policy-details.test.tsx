// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ImagePolicy as ImagePolicy_v1 } from "../../../k8s/fluxcd/image/imagepolicy-v1";
import { ImagePolicy as ImagePolicy_v1beta2 } from "../../../k8s/fluxcd/image/imagepolicy-v1beta2";
import { ImagePolicyDetails as ImagePolicyDetails_v1 } from "./image-policy-details-v1";
import { ImagePolicyDetails as ImagePolicyDetails_v1beta2 } from "./image-policy-details-v1beta2";

afterEach(() => {
  cleanup();
});

const data = (apiVersion: string, status?: Record<string, unknown>) => ({
  apiVersion,
  kind: "ImagePolicy",
  metadata: { name: "podinfo", namespace: "fluxcd-test" },
  spec: { imageRepositoryRef: { name: "podinfo" }, policy: { semver: { range: ">=6.0.0" } } },
  status,
});

const renderV1 = (status?: Record<string, unknown>) => {
  const object = new ImagePolicy_v1(
    data("image.toolkit.fluxcd.io/v1", status) as unknown as ConstructorParameters<typeof ImagePolicy_v1>[0],
  );
  const props = { object } as unknown as Parameters<typeof ImagePolicyDetails_v1>[0];
  render(<ImagePolicyDetails_v1 {...props} />);
};

const renderV1beta2 = (status?: Record<string, unknown>) => {
  const object = new ImagePolicy_v1beta2(
    data("image.toolkit.fluxcd.io/v1beta2", status) as unknown as ConstructorParameters<typeof ImagePolicy_v1beta2>[0],
  );
  const props = { object } as unknown as Parameters<typeof ImagePolicyDetails_v1beta2>[0];
  render(<ImagePolicyDetails_v1beta2 {...props} />);
};

const images = () =>
  screen
    .getAllByTestId("drawer-item")
    .map((item) => item.textContent)
    .filter((text) => /^(Latest|Previous) Image: /.test(text ?? ""));

const refs = {
  latestRef: { name: "ghcr.io/stefanprodan/podinfo", tag: "6.15.0", digest: "sha256:abc" },
  observedPreviousRef: { name: "ghcr.io/stefanprodan/podinfo", tag: "6.14.0" },
};

describe.each([
  ["v1", renderV1],
  ["v1beta2", renderV1beta2],
])("ImagePolicyDetails of %s", (_version, renderDetails) => {
  it("shows the images as name and tag, with the digest as the tooltip", () => {
    renderDetails(refs);

    expect(images()).toEqual([
      "Latest Image: ghcr.io/stefanprodan/podinfo:6.15.0",
      "Previous Image: ghcr.io/stefanprodan/podinfo:6.14.0",
    ]);
    expect(screen.getByText("ghcr.io/stefanprodan/podinfo:6.15.0").title).toBe("sha256:abc");
  });

  it("hides the images of a policy that has not selected one", () => {
    renderDetails();

    expect(images()).toEqual([]);
  });
});

describe("ImagePolicyDetails of v1beta2", () => {
  it("shows the images of a controller that does not set the refs", () => {
    renderV1beta2({
      latestImage: "ghcr.io/stefanprodan/podinfo:6.15.0",
      observedPreviousImage: "ghcr.io/stefanprodan/podinfo:6.14.0",
    });

    expect(images()).toEqual([
      "Latest Image: ghcr.io/stefanprodan/podinfo:6.15.0",
      "Previous Image: ghcr.io/stefanprodan/podinfo:6.14.0",
    ]);
  });
});
