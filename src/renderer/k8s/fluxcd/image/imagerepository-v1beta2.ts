import { Renderer } from "@freelensapp/extensions";

import type { AccessFrom, FluxCDKubeObjectSpecWithSuspend, FluxCDKubeObjectStatus } from "../types";

type LocalObjectReference = Renderer.K8sApi.LocalObjectReference;

export interface ScanResult {
  tagCount: number;
  scanTime?: string;
  latestTags?: string[];
}

export type ImageRepositorySpecProvider = "generic" | "aws" | "azure" | "gcp";

export interface ImageRepositorySpec extends FluxCDKubeObjectSpecWithSuspend {
  image?: string;
  interval: string;
  timeout?: string;
  secretRef?: LocalObjectReference;
  serviceAccountName?: string;
  certSecretRef?: LocalObjectReference;
  suspend?: boolean;
  accessFrom?: AccessFrom;
  exclusionList?: string[];
  provider?: ImageRepositorySpecProvider;
  // From image-reflector-controller v0.31.0 on.
  insecure?: boolean;
}

export interface ImageRepositoryStatus extends FluxCDKubeObjectStatus {
  canonicalImageName?: string;
  lastScanResult?: ScanResult;
}

export class ImageRepository extends Renderer.K8sApi.LensExtensionKubeObject<
  Renderer.K8sApi.KubeObjectMetadata,
  ImageRepositoryStatus,
  ImageRepositorySpec
> {
  declare kind: "ImageRepository";
  declare apiVersion: "image.toolkit.fluxcd.io/v1beta2";

  static readonly kind = "ImageRepository";
  static readonly namespaced = true;
  static readonly apiBase = "/apis/image.toolkit.fluxcd.io/v1beta2/imagerepositories";

  static readonly crd = {
    apiVersions: ["image.toolkit.fluxcd.io/v1beta2"],
    plural: "imagerepositories",
    singular: "imagerepository",
    // The CRD has short names from image-reflector-controller v1.0.0 on, the release that serves v1, which the
    // page picks over this version.
    shortNames: [],
    title: "Image Repositories",
  };
}

export class ImageRepositoryApi extends Renderer.K8sApi.KubeApi<ImageRepository> {}
export class ImageRepositoryStore extends Renderer.K8sApi.KubeObjectStore<ImageRepository> {}
