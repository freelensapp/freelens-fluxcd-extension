// @vitest-environment jsdom

import { Renderer } from "@freelensapp/extensions";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ResourceSetInputProvider } from "../../k8s/fluxcd/controlplane/resourcesetinputprovider-v1";
import { HelmRelease as HelmRelease_v2 } from "../../k8s/fluxcd/helm/helmrelease-v2";
import { ImageRepository as ImageRepository_v1 } from "../../k8s/fluxcd/image/imagerepository-v1";
import { ImageRepository as ImageRepository_v1beta2 } from "../../k8s/fluxcd/image/imagerepository-v1beta2";
import { Provider as Provider_v1 } from "../../k8s/fluxcd/notification/provider-v1";
import { Provider as Provider_v1beta2 } from "../../k8s/fluxcd/notification/provider-v1beta2";
import { Provider as Provider_v1beta3 } from "../../k8s/fluxcd/notification/provider-v1beta3";
import { Bucket as Bucket_v1 } from "../../k8s/fluxcd/source/bucket-v1";
import { HelmRepository as HelmRepository_v1 } from "../../k8s/fluxcd/source/helmrepository-v1";
import { HelmRepository as HelmRepository_v1beta2 } from "../../k8s/fluxcd/source/helmrepository-v1beta2";
import { OCIRepository as OCIRepository_v1 } from "../../k8s/fluxcd/source/ocirepository-v1";
import { OCIRepository as OCIRepository_v1beta2 } from "../../k8s/fluxcd/source/ocirepository-v1beta2";
import { ResourceSetInputProviderDetails } from "./controlplane/resource-set-input-provider-details-v1";
import { HelmReleaseDetails as HelmReleaseDetails_v2 } from "./helm/helm-release-details-v2";
import { ImageRepositoryDetails as ImageRepositoryDetails_v1 } from "./image/image-repository-details-v1";
import { ImageRepositoryDetails as ImageRepositoryDetails_v1beta2 } from "./image/image-repository-details-v1beta2";
import { ProviderDetails as ProviderDetails_v1 } from "./notification/provider-details-v1";
import { ProviderDetails as ProviderDetails_v1beta2 } from "./notification/provider-details-v1beta2";
import { ProviderDetails as ProviderDetails_v1beta3 } from "./notification/provider-details-v1beta3";
import { BucketDetails as BucketDetails_v1 } from "./source/bucket-details-v1";
import { HelmRepositoryDetails as HelmRepositoryDetails_v1 } from "./source/helm-repository-details-v1";
import { HelmRepositoryDetails as HelmRepositoryDetails_v1beta2 } from "./source/helm-repository-details-v1beta2";
import { OCIRepositoryDetails as OCIRepositoryDetails_v1 } from "./source/oci-repository-details-v1";
import { OCIRepositoryDetails as OCIRepositoryDetails_v1beta2 } from "./source/oci-repository-details-v1beta2";

import type React from "react";

type KubeObjectClass = typeof Renderer.K8sApi.LensExtensionKubeObject<any, any, any>;

// The details panels of the kinds with a `certSecretRef`, each with a spec that has it.
const certSecretRef = { name: "ca" };
const helmRepository = { url: "https://example.com/podinfo", interval: "1m", certSecretRef };
const ociChart = { kind: "OCIRepository", spec: { url: "oci://example.com/podinfo", certSecretRef } };

const panels: [KubeObjectClass, React.ComponentType<any>, Record<string, unknown>][] = [
  [Bucket_v1, BucketDetails_v1, { bucketName: "podinfo", endpoint: "example.com", interval: "1m", certSecretRef }],
  [HelmRepository_v1, HelmRepositoryDetails_v1, helmRepository],
  [HelmRepository_v1beta2, HelmRepositoryDetails_v1beta2, helmRepository],
  [OCIRepository_v1, OCIRepositoryDetails_v1, { url: "oci://example.com/podinfo", interval: "1m", certSecretRef }],
  [
    OCIRepository_v1beta2,
    OCIRepositoryDetails_v1beta2,
    { url: "oci://example.com/podinfo", interval: "1m", certSecretRef },
  ],
  [HelmRelease_v2, HelmReleaseDetails_v2, { chart: ociChart, interval: "1m" }],
  [ImageRepository_v1, ImageRepositoryDetails_v1, { image: "example.com/podinfo", interval: "1m", certSecretRef }],
  [
    ImageRepository_v1beta2,
    ImageRepositoryDetails_v1beta2,
    { image: "example.com/podinfo", interval: "1m", certSecretRef },
  ],
  [Provider_v1, ProviderDetails_v1, { type: "generic", certSecretRef }],
  [Provider_v1beta2, ProviderDetails_v1beta2, { type: "generic", certSecretRef }],
  [Provider_v1beta3, ProviderDetails_v1beta3, { type: "generic", certSecretRef }],
  [ResourceSetInputProvider, ResourceSetInputProviderDetails, { type: "GitLabBranch", certSecretRef }],
];

const certificate = btoa("-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----\n");

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const renderDetails = async (
  kubeObjectClass: KubeObjectClass,
  Details: React.ComponentType<any>,
  spec: Record<string, unknown>,
) => {
  vi.spyOn(kubeObjectClass, "getStore").mockReturnValue({ getByName: () => undefined, items: [] } as never);
  // Each Secret holds its certificate under a key of its own name.
  const get = vi
    .spyOn(Renderer.K8sApi.secretsApi, "get")
    .mockImplementation((async ({ name }: { name: string }) => ({ data: { [`${name}.crt`]: certificate } })) as never);
  const object = new kubeObjectClass({
    apiVersion: kubeObjectClass.crd?.apiVersions[0],
    kind: kubeObjectClass.kind,
    metadata: { name: "podinfo", namespace: "fluxcd-test" },
    spec,
  } as never);
  const { container } = render(<Details object={object} />);
  await act(async () => {});
  return { container, get };
};

const certificates = () => screen.queryAllByTestId("certificates").map((element) => element.textContent);

describe.each(panels.map((panel) => ({ title: `${panel[0].kind} ${panel[0].crd?.apiVersions[0]}`, panel })))(
  "the details of $title",
  ({ panel: [kubeObjectClass, Details, spec] }) => {
    it("show the certificates of certSecretRef, read in the namespace of the object", async () => {
      const { get } = await renderDetails(kubeObjectClass, Details, spec);

      expect(certificates()).toEqual(["ca.crt"]);
      expect(get).toHaveBeenCalledExactlyOnceWith({ name: "ca", namespace: "fluxcd-test" });
    });
  },
);

describe("the details of a Bucket with a Security Token Service", () => {
  it("show the certificates of each reference in its own section", async () => {
    const { container } = await renderDetails(Bucket_v1, BucketDetails_v1, {
      bucketName: "podinfo",
      endpoint: "example.com",
      interval: "1m",
      certSecretRef,
      sts: { provider: "ldap", endpoint: "https://sts.example.com", certSecretRef: { name: "sts-ca" } },
    });

    expect(certificates()).toEqual(["ca.crt", "sts-ca.crt"]);
    expect(container.textContent).toMatch(/ca\.crt.*Security Token Service.*sts-ca\.crt/);
  });
});
