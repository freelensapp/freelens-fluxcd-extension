import { FluxInstance } from "../k8s/fluxcd/controlplane/fluxinstance-v1";
import { FluxReport } from "../k8s/fluxcd/controlplane/fluxreport-v1";
import { ResourceSet } from "../k8s/fluxcd/controlplane/resourceset-v1";
import { ResourceSetInputProvider } from "../k8s/fluxcd/controlplane/resourcesetinputprovider-v1";
import { fluxOperatorReconcileAnnotation } from "../k8s/fluxcd/controlplane/types";
import { Alert } from "../k8s/fluxcd/notification/alert-v1";
import { Provider } from "../k8s/fluxcd/notification/provider-v1";
import { ArtifactGenerator, sourceWatcherReconcileAnnotation } from "../k8s/fluxcd/source/artifactgenerator-v1beta1";
import { isReconcileDisabled } from "../k8s/fluxcd/utils";

import type { Renderer } from "@freelensapp/extensions";

import type { HelmRepository } from "../k8s/fluxcd/source/helmrepository-v1";
import type { FluxCDKubeObjectSpecWithSuspend, FluxCDKubeObjectStatus } from "../k8s/fluxcd/types";

type StatsObject = Renderer.K8sApi.LensExtensionKubeObject<
  any,
  FluxCDKubeObjectStatus,
  FluxCDKubeObjectSpecWithSuspend
>;

const READY = 0;
const NOT_READY = 1;
const IN_PROGRESS = 2;
const SUSPENDED = 3;
const UNKNOWN = 4;

/**
 * The reconcile annotation of each kind that is suspended by it, having no
 * `spec.suspend`.
 */
const reconcileAnnotations: Partial<Record<string, string>> = {
  [ArtifactGenerator.kind]: sourceWatcherReconcileAnnotation,
  [FluxInstance.kind]: fluxOperatorReconcileAnnotation,
  [FluxReport.kind]: fluxOperatorReconcileAnnotation,
  [ResourceSet.kind]: fluxOperatorReconcileAnnotation,
  [ResourceSetInputProvider.kind]: fluxOperatorReconcileAnnotation,
};

/**
 * The kinds whose objects are static from a version on, with no status: Alert
 * and Provider from `v1beta3` (notification-controller v1.2.0, Flux v2.2.0)
 * on. Their `v1beta2`, which notification-controller v1.0 and v1.1 reconcile,
 * has a `Ready` condition.
 */
const staticKinds = new Set<string>([Alert.kind, Provider.kind]);

/**
 * The category of an object, in the order of the statuses of the Overview. Each object has
 * exactly one: suspension wins over the status, and an OCI HelmRepository,
 * which has no status to reconcile, is ready. So is an Alert or a Provider
 * without conditions, a static object; one with conditions is counted by its
 * `Ready` condition. An object can have no spec, as an ExternalArtifact,
 * whose spec has optional fields only. An ArtifactGenerator and the Flux
 * Operator kinds have no `spec.suspend` and are suspended by their reconcile
 * annotation.
 */
const getCategory = (o: StatsObject) => {
  if (o.spec?.suspend === true) return SUSPENDED;
  const annotation = reconcileAnnotations[o.kind];
  if (annotation && isReconcileDisabled(o, annotation)) return SUSPENDED;
  if (o.kind === "HelmRepository" && (o as HelmRepository).spec.type === "oci") return READY;
  if (!o.status?.conditions) return staticKinds.has(o.kind) ? READY : UNKNOWN;

  const ready = o.status.conditions.find((c) => c.type === "Ready")?.status;
  if (ready === "True") return READY;
  if (ready === "False") return NOT_READY;
  return IN_PROGRESS;
};

const categoryNames = ["Ready", "Not Ready", "In progress", "Suspended", "Unknown"] as const;

/** The category of an object by its name on the Overview. */
export const getStatusName = (object: StatsObject) => categoryNames[getCategory(object)];

/**
 * Counts of ready, not ready, in progress, suspended and unknown objects, in
 * this order. The categories are disjoint and add up to the number of objects.
 */
export const getStats = (objects: StatsObject[]) => {
  const stats: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  for (const o of objects) {
    stats[getCategory(o)]++;
  }

  return stats;
};

export interface KindStatus {
  /** The `crd` of a model class of the kind. */
  crd: { title: string; singular: string };
  objects: StatsObject[];
}

/**
 * The props of the `StatusChart` or the `StatusCard` of a kind on the Overview, which take the same: the number of
 * objects and the categories of `getStats`, in the same order, each with a color of the theme. A click opens the
 * cluster page of the kind, whose id is the singular name of the kind. It comes from the model class, as the user may
 * not be allowed to read the definition.
 */
export const getStatusProps = (
  extension: Renderer.LensExtension,
  { crd, objects }: KindStatus,
): Renderer.Component.StatusCardProps => {
  const [ready, notReady, inProgress, suspended, unknown] = getStats(objects);

  return {
    title: crd.title,
    total: objects.length,
    statuses: [
      { label: "Ready", count: ready, color: "var(--colorOk)", tone: "healthy" },
      { label: "Not Ready", count: notReady, color: "var(--colorError)", tone: "failing" },
      { label: "In progress", count: inProgress, color: "var(--colorWarning)", tone: "neutral" },
      { label: "Suspended", count: suspended, color: "var(--colorInfo)", tone: "neutral" },
      { label: "Unknown", count: unknown, color: "var(--colorVague)", tone: "neutral" },
    ],
    onClick: () => void extension.navigate(crd.singular),
  };
};
