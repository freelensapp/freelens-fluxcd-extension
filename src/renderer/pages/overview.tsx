import { Common, Renderer } from "@freelensapp/extensions";
import * as MobxReact from "mobx-react";
import { useCallback, useEffect, useState } from "react";
import { FluxCDEvents } from "../components/fluxcd-events";
import { InfoPage } from "../components/info-page";
import { getLoadErrorMessage, LoadErrors } from "../components/load-errors";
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
 * the first version the cluster serves is used (see `getServedStore`).
 */
const kinds = [
  { title: Kustomization_v1.crd.title, classes: [Kustomization_v1] },
  { title: HelmRelease_v2.crd.title, classes: [HelmRelease_v2, HelmRelease_v2beta2, HelmRelease_v2beta1] },
  { title: GitRepository_v1.crd.title, classes: [GitRepository_v1] },
  {
    title: HelmRepository_v1.crd.title,
    classes: [HelmRepository_v1, HelmRepository_v1beta2],
  },
  { title: HelmChart_v1.crd.title, classes: [HelmChart_v1, HelmChart_v1beta2] },
  { title: Bucket_v1.crd.title, classes: [Bucket_v1, Bucket_v1beta2] },
  { title: OCIRepository_v1.crd.title, classes: [OCIRepository_v1, OCIRepository_v1beta2] },
  { title: ExternalArtifact_v1.crd.title, classes: [ExternalArtifact_v1] },
  { title: ArtifactGenerator_v1beta1.crd.title, classes: [ArtifactGenerator_v1beta1] },
  {
    title: ImageRepository_v1.crd.title,
    classes: [ImageRepository_v1, ImageRepository_v1beta2],
  },
  { title: ImagePolicy_v1.crd.title, classes: [ImagePolicy_v1, ImagePolicy_v1beta2] },
  {
    title: ImageUpdateAutomation_v1.crd.title,
    classes: [ImageUpdateAutomation_v1, ImageUpdateAutomation_v1beta2, ImageUpdateAutomation_v1beta1],
  },
  { title: Alert_v1.crd.title, classes: [Alert_v1, Alert_v1beta3, Alert_v1beta2] },
  { title: Provider_v1.crd.title, classes: [Provider_v1, Provider_v1beta3, Provider_v1beta2] },
  { title: Receiver_v1.crd.title, classes: [Receiver_v1] },
  { title: ResourceSet_v1.crd.title, classes: [ResourceSet_v1] },
  { title: ResourceSetInputProvider_v1.crd.title, classes: [ResourceSetInputProvider_v1] },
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
          <StatusCard key={kind.title} {...getStatusProps(extension, kind)} />
        ))}
      </div>
    );
  }

  return (
    <div className={styles.charts}>
      {kinds.map((kind) => (
        <StatusChart key={kind.title} {...getStatusProps(extension, kind)} />
      ))}
    </div>
  );
});

export interface FluxCDOverviewPageProps {
  extension: Renderer.LensExtension;
}

export const FluxCDOverviewPage = observer(({ extension }: FluxCDOverviewPageProps) => {
  // Undefined until they are loaded.
  const [crds, setCrds] = useState<Renderer.K8sApi.CustomResourceDefinition[]>();
  const [crdsError, setCrdsError] = useState<string>();
  // True once the load of the namespaces has ended, also when it failed.
  const [namespacesLoaded, setNamespacesLoaded] = useState(false);

  // The page is an observer, so this is evaluated again when the host registers the APIs of the CRDs.
  const stores = kinds.map(({ title, classes }) => ({ title, store: getServedStore(classes) }));
  const storesKey = stores.map(({ store }) => store?.api.apiBase ?? "").join(",");

  // The selected namespaces, observable too, and undefined while none is selected, which means all of them:
  // `contextNamespaces` then has every namespace of the cluster and changes with each created or deleted one.
  const { namespaceStore } = Renderer.K8sApi;
  const selectionKey = namespaceStore.areAllSelectedImplicitly ? undefined : namespaceStore.contextNamespaces.join(",");

  const getCrd = useCallback(
    (store: Renderer.K8sApi.KubeObjectStore) => {
      return crds?.find((crd) => crd.spec.names.kind === store.api.kind && crd.spec.group === store.api.apiGroup);
    },
    [crds],
  );

  useEffect(() => {
    let isMounted = true;
    const abortController = new AbortController();
    const watches: (() => void)[] = [];

    (async () => {
      // `loadAll` never rejects: it resolves with undefined when the load fails. The definitions and the namespaces are
      // loaded without `onLoadFailure`, which would leave `failedLoading` false: the host registers the APIs of the
      // custom resources from the discovery of the cluster only while `crdStore.failedLoading` is true.
      const crdStore = Renderer.K8sApi.crdStore;
      const crds = await crdStore.loadAll();
      if (!isMounted) return;
      if (!crds) {
        setCrdsError(crdStore.loadErrors.map(getLoadErrorMessage).join("\n") || "unknown error");
        return;
      }
      setCrds(crds);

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

  if (crdsError !== undefined) {
    return <InfoPage message={`The custom resource definitions could not be loaded: ${crdsError}`} />;
  }

  if (!crds) {
    return <InfoPage message="Loading Flux components..." />;
  }

  if (crds.length === 0) {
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
            { title: "Namespaces", store: namespaceStore },
            ...stores.flatMap(({ title, store }) => (store ? [{ title, store }] : [])),
          ]}
        />

        <OverviewStatuses
          extension={extension}
          kinds={stores.flatMap(({ title, store }) => {
            if (!store) return [];
            const crd = getCrd(store);
            if (!crd) return [];

            const objects = store.contextItems;
            if (!objects.length) return [];

            return [{ title, crd, objects }];
          })}
        />

        <FluxCDEvents compact compactLimit={100} />
      </div>
    </TabLayout>
  );
});
