import { type Common, Renderer } from "@freelensapp/extensions";
import { getConditionClass, getConditionText } from "./components/status-conditions";
import { FluxInstance as FluxInstance_v1 } from "./k8s/fluxcd/controlplane/fluxinstance-v1";
import { FluxReport as FluxReport_v1 } from "./k8s/fluxcd/controlplane/fluxreport-v1";
import { ImagePolicy as ImagePolicy_v1 } from "./k8s/fluxcd/image/imagepolicy-v1";
import { ImagePolicy as ImagePolicy_v1beta2 } from "./k8s/fluxcd/image/imagepolicy-v1beta2";
import { ImageRepository as ImageRepository_v1 } from "./k8s/fluxcd/image/imagerepository-v1";
import { ImageRepository as ImageRepository_v1beta2 } from "./k8s/fluxcd/image/imagerepository-v1beta2";
import { ImageUpdateAutomation as ImageUpdateAutomation_v1 } from "./k8s/fluxcd/image/imageupdateautomation-v1";
import { ImageUpdateAutomation as ImageUpdateAutomation_v1beta1 } from "./k8s/fluxcd/image/imageupdateautomation-v1beta1";
import { ImageUpdateAutomation as ImageUpdateAutomation_v1beta2 } from "./k8s/fluxcd/image/imageupdateautomation-v1beta2";
import { Bucket as Bucket_v1 } from "./k8s/fluxcd/source/bucket-v1";
import { ExternalArtifact as ExternalArtifact_v1 } from "./k8s/fluxcd/source/externalartifact-v1";
import { GitRepository as GitRepository_v1 } from "./k8s/fluxcd/source/gitrepository-v1";
import { HelmChart as HelmChart_v1 } from "./k8s/fluxcd/source/helmchart-v1";
import { HelmChart as HelmChart_v1beta2 } from "./k8s/fluxcd/source/helmchart-v1beta2";
import { HelmRepository as HelmRepository_v1 } from "./k8s/fluxcd/source/helmrepository-v1";
import { OCIRepository as OCIRepository_v1 } from "./k8s/fluxcd/source/ocirepository-v1";

import type { FluxCDKubeObjectStatus } from "./k8s/fluxcd/types";

type KubeObjectClass = typeof Renderer.K8sApi.LensExtensionKubeObject<any, any, any>;
type Column = Common.Types.CustomResourceColumn;
type ColumnProps = Common.Types.CustomResourceColumnProps;

const {
  Component: { Badge, DurationAbsoluteTimestamp },
} = Renderer;

export interface ReadyColumnProps {
  object: { kind: string; spec?: unknown; status?: FluxCDKubeObjectStatus };
  /** Whether the object is suspended, by its `spec.suspend` or by the annotation of its kind. */
  suspended?: boolean;
}

const isOCIHelmRepository = ({ kind, spec }: ReadyColumnProps["object"]) =>
  kind === "HelmRepository" && (spec as { type?: string } | undefined)?.type === "oci";

/**
 * The `Ready` printer column as the badge of the `Condition` column of the list pages, which also tells an object
 * that is reconciling, stalled or suspended. An OCI HelmRepository has no status to reconcile and is ready, as on its
 * list page.
 */
export const ReadyColumn = ({ object, suspended }: ReadyColumnProps) => {
  if (!suspended && isOCIHelmRepository(object)) return <Badge className="success" label="Ready" />;

  const conditions = object.status?.conditions;
  return <Badge className={getConditionClass(conditions, suspended)} label={getConditionText(conditions, suspended)} />;
};

/** A printer column with a time, which the host shows as the raw ISO text, as the details panels show a time. */
export const TimestampColumn = ({ value }: Pick<ColumnProps, "value">) =>
  typeof value === "string" && value ? <DurationAbsoluteTimestamp timestamp={value} /> : null;

const hidden: Column = { hidden: true };
const timestamp: Column = { Render: TimestampColumn };

/**
 * The printer columns of a model other than `Ready` that the extension shows its own way, by their `name` in the
 * definition: hidden where the details panel of the version shows the same value, and a time that it does not show
 * rendered as one. A column that is not named, such as `Status`, the message of the `Ready` condition, stays as the
 * host shows it. The host ignores a name that the definition does not have, so an entry has the columns of every
 * release that serves the version.
 */
const ownColumns = new Map<KubeObjectClass, Record<string, Column>>([
  [Bucket_v1, { Endpoint: hidden }],
  [ExternalArtifact_v1, { Source: hidden }],
  [FluxInstance_v1, { Revision: hidden }],
  [FluxReport_v1, { Entitlement: hidden, LastUpdated: timestamp }],
  [GitRepository_v1, { URL: hidden }],
  [HelmChart_v1beta2, { Chart: hidden, Version: hidden, "Source Kind": hidden, "Source Name": hidden }],
  [HelmChart_v1, { Chart: hidden, Version: hidden, "Source Kind": hidden, "Source Name": hidden }],
  [HelmRepository_v1, { URL: hidden }],
  // `LatestImage` until image-reflector-controller v1.0.0, `Image` and `Tag` from it on.
  [ImagePolicy_v1beta2, { LatestImage: hidden, Image: hidden, Tag: hidden }],
  [ImagePolicy_v1, { Image: hidden, Tag: hidden }],
  [ImageRepository_v1beta2, { Image: hidden, Tags: hidden, "Last scan": hidden }],
  [ImageRepository_v1, { Image: hidden, Tags: hidden, "Last scan": hidden }],
  [ImageUpdateAutomation_v1beta1, { "Last run": timestamp }],
  [ImageUpdateAutomation_v1beta2, { "Last run": timestamp }],
  [ImageUpdateAutomation_v1, { "Last run": hidden }],
  [OCIRepository_v1, { URL: hidden }],
]);

/** The printer columns of `kubeObjectClass` that the extension shows its own way, besides `Ready`. */
export const getOwnColumns = (kubeObjectClass: KubeObjectClass): Record<string, Column> =>
  ownColumns.get(kubeObjectClass) ?? {};
