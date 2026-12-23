// @vitest-environment jsdom

import { Renderer } from "@freelensapp/extensions";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ResourceSetInputProvider } from "../../k8s/fluxcd/controlplane/resourcesetinputprovider-v1";
import { HelmRelease as HelmRelease_v2 } from "../../k8s/fluxcd/helm/helmrelease-v2";
import { ImageRepository as ImageRepository_v1 } from "../../k8s/fluxcd/image/imagerepository-v1";
import { ImageRepository as ImageRepository_v1beta2 } from "../../k8s/fluxcd/image/imagerepository-v1beta2";
import { Bucket as Bucket_v1 } from "../../k8s/fluxcd/source/bucket-v1";
import { Bucket as Bucket_v1beta2 } from "../../k8s/fluxcd/source/bucket-v1beta2";
import { HelmRepository as HelmRepository_v1 } from "../../k8s/fluxcd/source/helmrepository-v1";
import { HelmRepository as HelmRepository_v1beta2 } from "../../k8s/fluxcd/source/helmrepository-v1beta2";
import { OCIRepository as OCIRepository_v1 } from "../../k8s/fluxcd/source/ocirepository-v1";
import { OCIRepository as OCIRepository_v1beta2 } from "../../k8s/fluxcd/source/ocirepository-v1beta2";
import { ResourceSetInputProviderDetails } from "./controlplane/resource-set-input-provider-details-v1";
import { HelmReleaseDetails as HelmReleaseDetails_v2 } from "./helm/helm-release-details-v2";
import { ImageRepositoryDetails as ImageRepositoryDetails_v1 } from "./image/image-repository-details-v1";
import { ImageRepositoryDetails as ImageRepositoryDetails_v1beta2 } from "./image/image-repository-details-v1beta2";
import { BucketDetails as BucketDetails_v1 } from "./source/bucket-details-v1";
import { BucketDetails as BucketDetails_v1beta2 } from "./source/bucket-details-v1beta2";
import { HelmRepositoryDetails as HelmRepositoryDetails_v1 } from "./source/helm-repository-details-v1";
import { HelmRepositoryDetails as HelmRepositoryDetails_v1beta2 } from "./source/helm-repository-details-v1beta2";
import { OCIRepositoryDetails as OCIRepositoryDetails_v1 } from "./source/oci-repository-details-v1";
import { OCIRepositoryDetails as OCIRepositoryDetails_v1beta2 } from "./source/oci-repository-details-v1beta2";

import type React from "react";

type KubeObjectClass = typeof Renderer.K8sApi.LensExtensionKubeObject<any, any, any>;

interface Panel {
  kubeObjectClass: KubeObjectClass;
  Details: React.ComponentType<any>;
  getSpec: (insecure: boolean) => Record<string, unknown>;
  // A Bucket shows the item only when it is insecure.
  hiddenWhenSecure?: boolean;
}

const url = "oci://example.com/podinfo";
const interval = "1m";
const getSourceSpec = (insecure: boolean) => ({ url, interval, insecure });
const getImageSpec = (insecure: boolean) => ({ image: "example.com/podinfo", interval, insecure });
const getBucketSpec = (insecure: boolean) => ({ bucketName: "podinfo", endpoint: "example.com", interval, insecure });

const panels: Panel[] = [
  { kubeObjectClass: Bucket_v1, Details: BucketDetails_v1, getSpec: getBucketSpec, hiddenWhenSecure: true },
  { kubeObjectClass: Bucket_v1beta2, Details: BucketDetails_v1beta2, getSpec: getBucketSpec, hiddenWhenSecure: true },
  { kubeObjectClass: HelmRepository_v1, Details: HelmRepositoryDetails_v1, getSpec: getSourceSpec },
  { kubeObjectClass: HelmRepository_v1beta2, Details: HelmRepositoryDetails_v1beta2, getSpec: getSourceSpec },
  { kubeObjectClass: OCIRepository_v1, Details: OCIRepositoryDetails_v1, getSpec: getSourceSpec },
  { kubeObjectClass: OCIRepository_v1beta2, Details: OCIRepositoryDetails_v1beta2, getSpec: getSourceSpec },
  {
    kubeObjectClass: HelmRelease_v2,
    Details: HelmReleaseDetails_v2,
    getSpec: (insecure) => ({ chart: { kind: "OCIRepository", spec: { url, insecure } }, interval }),
  },
  { kubeObjectClass: ImageRepository_v1, Details: ImageRepositoryDetails_v1, getSpec: getImageSpec },
  { kubeObjectClass: ImageRepository_v1beta2, Details: ImageRepositoryDetails_v1beta2, getSpec: getImageSpec },
  {
    kubeObjectClass: ResourceSetInputProvider,
    Details: ResourceSetInputProviderDetails,
    getSpec: (insecure) => ({ type: "OCIArtifactTag", url, insecure }),
  },
];

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const renderDetails = ({ kubeObjectClass, Details, getSpec }: Panel, insecure: boolean) => {
  vi.spyOn(kubeObjectClass, "getStore").mockReturnValue({ getByName: () => undefined, items: [] } as never);
  const object = new kubeObjectClass({
    apiVersion: kubeObjectClass.crd?.apiVersions[0],
    kind: kubeObjectClass.kind,
    metadata: { name: "podinfo", namespace: "fluxcd-test" },
    spec: getSpec(insecure),
  } as never);
  render(<Details object={object} />);
};

// The badge in the item of `insecure`. Its class is that of the stub's `getBooleanClass`: "true" for the color of
// success and "false" for that of an error.
const getInsecureBadge = () => {
  const item = screen.queryByText(/^Insecure/);
  const badge = item && [...item.querySelectorAll("*")].find(({ textContent }) => /^(True|False)$/.test(textContent));
  return badge ? { text: badge.textContent, color: badge.className } : undefined;
};

describe.each(
  panels.map((panel) => ({
    title: `${panel.kubeObjectClass.kind} ${panel.kubeObjectClass.crd?.apiVersions[0]}`,
    panel,
  })),
)("the details of $title", ({ panel }) => {
  it("show an insecure connection in the color of an error", () => {
    renderDetails(panel, true);

    expect(getInsecureBadge()).toEqual({ text: "True", color: "false" });
  });

  it("do not show a secure connection as an error", () => {
    renderDetails(panel, false);

    expect(getInsecureBadge()).toEqual(panel.hiddenWhenSecure ? undefined : { text: "False", color: "true" });
  });
});
