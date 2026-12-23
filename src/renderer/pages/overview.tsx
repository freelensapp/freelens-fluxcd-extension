import { Common, Renderer } from "@freelensapp/extensions";
import * as MobxReact from "mobx-react";
import { useEffect, useState } from "react";
import { FluxCDEvents } from "../components/fluxcd-events";
import { InfoPage } from "../components/info-page";
import { LoadErrors } from "../components/load-errors";
import { getStatusProps, type KindStatus } from "../components/overview-status";
import { ResourceSet as ResourceSet_v1 } from "../k8s/fluxcd/controlplane/resourceset-v1";
import { ResourceSetInputProvider as ResourceSetInputProvider_v1 } from "../k8s/fluxcd/controlplane/resourcesetinputprovider-v1";
import { HelmRelease as HelmRelease_v2 } from "../k8s/fluxcd/helm/helmrelease-v2";
import { HelmRelease as HelmRelease_v2beta1 } from "../k8s/fluxcd/helm/helmrelease-v2beta1";
import { HelmRelease as HelmRelease_v2beta2 } from "../k8s/fluxcd/helm/helmrelease-v2beta2";
import { ImagePolicy as ImagePolicy_v1 } from "../k8s/fluxcd/image/imagepolicy-v1";
import { ImagePolicy as ImagePolicy_v1beta2 } from "../k8s/fluxcd/image/imagepolicy-v1beta2";
import { ImageRepository as ImageRepository_v1 } from "../k8s/fluxcd/image/imagerepository-v1";
import { ImageRepository as ImageRepository_v1beta2 } from "../k8s/fluxcd/image/imagerepository-v1beta2";
import { ImageUpdateAutomation as ImageUpdateAutomation_v1 } from "../k8s/fluxcd/image/imageupdateautomation-v1";
import { ImageUpdateAutomation as ImageUpdateAutomation_v1beta1 } from "../k8s/fluxcd/image/imageupdateautomation-v1beta1";
import { ImageUpdateAutomation as ImageUpdateAutomation_v1beta2 } from "../k8s/fluxcd/image/imageupdateautomation-v1beta2";
import { Kustomization as Kustomization_v1 } from "../k8s/fluxcd/kustomize/kustomization-v1";
import { Alert as Alert_v1 } from "../k8s/fluxcd/notification/alert-v1";
import { Alert as Alert_v1beta2 } from "../k8s/fluxcd/notification/alert-v1beta2";
import { Alert as Alert_v1beta3 } from "../k8s/fluxcd/notification/alert-v1beta3";
import { Provider as Provider_v1 } from "../k8s/fluxcd/notification/provider-v1";
import { Provider as Provider_v1beta2 } from "../k8s/fluxcd/notification/provider-v1beta2";
import { Provider as Provider_v1beta3 } from "../k8s/fluxcd/notification/provider-v1beta3";
import { Receiver as Receiver_v1 } from "../k8s/fluxcd/notification/receiver-v1";
import { ArtifactGenerator as ArtifactGenerator_v1beta1 } from "../k8s/fluxcd/source/artifactgenerator-v1beta1";
import { Bucket as Bucket_v1 } from "../k8s/fluxcd/source/bucket-v1";
import { Bucket as Bucket_v1beta2 } from "../k8s/fluxcd/source/bucket-v1beta2";
import { ExternalArtifact as ExternalArtifact_v1 } from "../k8s/fluxcd/source/externalartifact-v1";
import { GitRepository as GitRepository_v1 } from "../k8s/fluxcd/source/gitrepository-v1";
import { HelmChart as HelmChart_v1 } from "../k8s/fluxcd/source/helmchart-v1";
import { HelmChart as HelmChart_v1beta2 } from "../k8s/fluxcd/source/helmchart-v1beta2";
import { HelmRepository as HelmRepository_v1 } from "../k8s/fluxcd/source/helmrepository-v1";
import { HelmRepository as HelmRepository_v1beta2 } from "../k8s/fluxcd/source/helmrepository-v1beta2";
import { OCIRepository as OCIRepository_v1 } from "../k8s/fluxcd/source/ocirepository-v1";
import { OCIRepository as OCIRepository_v1beta2 } from "../k8s/fluxcd/source/ocirepository-v1beta2";
import { getServedStore } from "../utils";
import styles from "./overview.module.scss";

const { observer } = MobxReact;

const {
  App: { Preferences },
} = Common;

const {
  Component: { NamespaceSelectFilter, StatusCard, StatusChart, TabLayout },
} = Renderer;

/**
 * The kinds with a chart, in the order of the charts, each with its classes ordered newest API version first. Only
 * the first version the cluster serves is used (see `getServedStore`). The title and the page of a kind are the same
 * for every version, and come from the `crd` of the newest one.
 */
const kinds = [
  { crd: Kustomization_v1.crd, classes: [Kustomization_v1] },
  { crd: HelmRelease_v2.crd, classes: [HelmRelease_v2, HelmRelease_v2beta2, HelmRelease_v2beta1] },
  { crd: GitRepository_v1.crd, classes: [GitRepository_v1] },
  {
    crd: HelmRepository_v1.crd,
    classes: [HelmRepository_v1, HelmRepository_v1beta2],
  },
  { crd: HelmChart_v1.crd, classes: [HelmChart_v1, HelmChart_v1beta2] },
  { crd: Bucket_v1.crd, classes: [Bucket_v1, Bucket_v1beta2] },
  { crd: OCIRepository_v1.crd, classes: [OCIRepository_v1, OCIRepository_v1beta2] },
  { crd: ExternalArtifact_v1.crd, classes: [ExternalArtifact_v1] },
  { crd: ArtifactGenerator_v1beta1.crd, classes: [ArtifactGenerator_v1beta1] },
  {
    crd: ImageRepository_v1.crd,
    classes: [ImageRepository_v1, ImageRepository_v1beta2],
  },
  { crd: ImagePolicy_v1.crd, classes: [ImagePolicy_v1, ImagePolicy_v1beta2] },
  {
    crd: ImageUpdateAutomation_v1.crd,
    classes: [ImageUpdateAutomation_v1, ImageUpdateAutomation_v1beta2, ImageUpdateAutomation_v1beta1],
  },
  { crd: Alert_v1.crd, classes: [Alert_v1, Alert_v1beta3, Alert_v1beta2] },
  { crd: Provider_v1.crd, classes: [Provider_v1, Provider_v1beta3, Provider_v1beta2] },
  { crd: Receiver_v1.crd, classes: [Receiver_v1] },
  { crd: ResourceSet_v1.crd, classes: [ResourceSet_v1] },
  { crd: ResourceSetInputProvider_v1.crd, classes: [ResourceSetInputProvider_v1] },
];

export interface OverviewStatusesProps {
  extension: Renderer.LensExtension;
  /** The kinds with objects in the selected namespaces, in the order of the charts. */
  kinds: KindStatus[];
}

/**
 * A chart per kind, or a card per kind when the user chose the Cards overview style. An observer, so that it renders
 * again when the user switches.
 */
export const OverviewStatuses = observer(({ extension, kinds }: OverviewStatusesProps) => {
  if (Preferences.getOverviewStyle() === "cards") {
    return (
      <div className={styles.cards}>
        {kinds.map((kind) => (
          <StatusCard key={kind.crd.singular} {...getStatusProps(extension, kind)} />
        ))}
      </div>
    );
  }

  return (
    <div className={styles.charts}>
      {kinds.map((kind) => (
        <StatusChart key={kind.crd.singular} {...getStatusProps(extension, kind)} />
      ))}
    </div>
  );
});

export interface FluxCDOverviewPageProps {
  extension: Renderer.LensExtension;
}

export const FluxCDOverviewPage = observer(({ extension }: FluxCDOverviewPageProps) => {
  // Whether the cluster has definitions, undefined until their load has ended. A failed load does not tell, and the
  // page then goes on as if there were some.
  const [hasCrds, setHasCrds] = useState<boolean>();
  // True once the load of the namespaces has ended, also when it failed.
  const [namespacesLoaded, setNamespacesLoaded] = useState(false);

  // The page is an observer, so this is evaluated again when the host registers the APIs of the CRDs, or those from the
  // discovery of the cluster after the definitions could not be loaded.
  const stores = kinds.map(({ crd, classes }) => ({ crd, store: getServedStore(classes) }));
  const storesKey = stores.map(({ store }) => store?.api.apiBase ?? "").join(",");

  // The selected namespaces, observable too, and undefined while none is selected, which means all of them:
  // `contextNamespaces` then has every namespace of the cluster and changes with each created or deleted one.
  const { crdStore, namespaceStore } = Renderer.K8sApi;
  const selectionKey = namespaceStore.areAllSelectedImplicitly ? undefined : namespaceStore.contextNamespaces.join(",");

  useEffect(() => {
    let isMounted = true;
    const abortController = new AbortController();
    const watches: (() => void)[] = [];

    (async () => {
      // `loadAll` never rejects: it resolves with undefined when the load fails. The definitions and the namespaces are
      // loaded without `onLoadFailure`, which would leave `failedLoading` false: the host registers the APIs of the
      // custom resources from the discovery of the cluster only while `crdStore.failedLoading` is true.
      const crds = await crdStore.loadAll();
      if (!isMounted) return;
      setHasCrds(crds?.length !== 0);

      await namespaceStore.loadAll({ namespaces: [], reqInit: { signal: abortController.signal } });
      if (!isMounted) return;
      watches.push(namespaceStore.subscribe());

      setNamespacesLoaded(true);
    })();

    return () => {
      isMounted = false;
      abortController.abort();
      watches.forEach((w) => w());
    };
  }, []);

  useEffect(() => {
    if (!namespacesLoaded) return;

    let isMounted = true;
    const abortController = new AbortController();
    const watches: (() => void)[] = [];

    (async () => {
      for (const { store } of stores) {
        if (!store) continue;
        // Without `namespaces` the host loads the selected ones, or, with none selected, the Accessible Namespaces of the
        // cluster, those it listed, or that of the kubeconfig context, in this order.
        // With `onLoadFailure` the store is loaded with every list that succeeds, and the error of a failed one, such
        // as that of a namespace the user may not read, is in `store.loadErrors`, which `LoadErrors` shows. Without it
        // the first failed list fails the whole load.
        await store.loadAll({ reqInit: { signal: abortController.signal }, onLoadFailure: () => {} });
        if (!isMounted) return;
        watches.push(store.subscribe());
      }
    })();

    return () => {
      isMounted = false;
      abortController.abort();
      watches.forEach((w) => w());
    };
  }, [namespacesLoaded, selectionKey, storesKey]);

  if (hasCrds === undefined) {
    return <InfoPage message="Loading Flux components..." />;
  }

  if (!hasCrds) {
    return <InfoPage message="The cluster has no custom resource definitions" />;
  }

  return (
    <TabLayout>
      <div className={styles.fluxContent}>
        <header>
          <h5>FluxCD Overview</h5>
          <NamespaceSelectFilter id="overview-namespace-select-filter-input" />
        </header>

        <LoadErrors
          sources={[
            { title: "Custom Resource Definitions", store: crdStore },
            { title: "Namespaces", store: namespaceStore },
            ...stores.flatMap(({ crd, store }) => (store ? [{ title: crd.title, store }] : [])),
          ]}
        />

        <OverviewStatuses
          extension={extension}
          kinds={stores.flatMap(({ crd, store }) => {
            const objects = store?.contextItems;
            if (!objects?.length) return [];

            return [{ crd, objects }];
          })}
        />

        <FluxCDEvents compact compactLimit={100} />
      </div>
    </TabLayout>
  );
});
