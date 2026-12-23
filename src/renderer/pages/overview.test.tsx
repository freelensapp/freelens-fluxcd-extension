// @vitest-environment jsdom

import { Common, Renderer } from "@freelensapp/extensions";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Kustomization } from "../k8s/fluxcd/kustomize/kustomization-v1";
import { Alert } from "../k8s/fluxcd/notification/alert-v1";
import { FluxCDOverviewPage, OverviewStatuses, type OverviewStatusesProps } from "./overview";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

type Objects = OverviewStatusesProps["kinds"][number]["objects"];

const object = (status: string) =>
  ({
    kind: "Kustomization",
    metadata: {},
    spec: {},
    status: { conditions: [{ type: "Ready", status }] },
  }) as Objects[number];

const crd = (kind: string, singular: string) =>
  ({ spec: { names: { kind, singular } } }) as Renderer.K8sApi.CustomResourceDefinition;

const kinds: OverviewStatusesProps["kinds"] = [
  { title: "Kustomizations", crd: crd("Kustomization", "kustomization"), objects: [object("True"), object("False")] },
  { title: "Git Repositories", crd: crd("GitRepository", "gitrepository"), objects: [object("True")] },
];

const extension = {
  navigate: vi.fn(() => Promise.resolve()),
} as Partial<Renderer.LensExtension> as Renderer.LensExtension;

// The title of each chart, with the number of objects, or of each card, as a heading.
const chartTitles = () => screen.queryAllByText(/ \(\d+\)$/).map((title) => title.textContent);
const cardTitles = () => screen.queryAllByTestId("status-card").map((card) => card.querySelector("h6")?.textContent);

const useOverviewStyle = (style: "cards" | "charts") =>
  vi.spyOn(Common.App.Preferences, "getOverviewStyle").mockReturnValue(style);

describe("OverviewStatuses", () => {
  it("shows the charts by default", () => {
    render(<OverviewStatuses extension={extension} kinds={kinds} />);

    expect(chartTitles()).toEqual(["Kustomizations (2)", "Git Repositories (1)"]);
    expect(cardTitles()).toEqual([]);
  });

  it("shows the charts with the Charts overview style", () => {
    useOverviewStyle("charts");

    render(<OverviewStatuses extension={extension} kinds={kinds} />);

    expect(chartTitles()).toEqual(["Kustomizations (2)", "Git Repositories (1)"]);
    expect(cardTitles()).toEqual([]);
  });

  it("shows a card per kind, in the same order, with the Cards overview style", () => {
    useOverviewStyle("cards");

    render(<OverviewStatuses extension={extension} kinds={kinds} />);

    expect(cardTitles()).toEqual(["Kustomizations", "Git Repositories"]);
    expect(chartTitles()).toEqual([]);
  });

  it("switches between charts and cards while it is open", () => {
    // Observable, as the host's preference.
    const style = observable.box<"cards" | "charts">("charts");
    vi.spyOn(Common.App.Preferences, "getOverviewStyle").mockImplementation(() => style.get());

    render(<OverviewStatuses extension={extension} kinds={kinds} />);
    expect(chartTitles()).toEqual(["Kustomizations (2)", "Git Repositories (1)"]);

    act(() => runInAction(() => style.set("cards")));
    expect(cardTitles()).toEqual(["Kustomizations", "Git Repositories"]);
    expect(chartTitles()).toEqual([]);

    act(() => runInAction(() => style.set("charts")));
    expect(chartTitles()).toEqual(["Kustomizations (2)", "Git Repositories (1)"]);
    expect(cardTitles()).toEqual([]);
  });
});

describe("FluxCDOverviewPage", () => {
  const { crdStore, namespaceStore } = Renderer.K8sApi;

  type Store = ReturnType<typeof Kustomization.getStore>;
  type LoadAllParams = NonNullable<Parameters<Store["loadAll"]>[0]>;

  const fluxCrd = (kind: string, group: string) =>
    ({ spec: { group, names: { kind, singular: kind.toLowerCase() } } }) as Renderer.K8sApi.CustomResourceDefinition;

  const crds = [
    fluxCrd("Kustomization", "kustomize.toolkit.fluxcd.io"),
    fluxCrd("Alert", "notification.toolkit.fluxcd.io"),
  ];

  // The namespaces as the host has them: those it listed, those the user selected, and that of the kubeconfig context.
  const cluster = observable({ listed: [] as string[], selected: [] as string[], kubeconfig: [] as string[] });

  const useNamespaces = (namespaces: Partial<typeof cluster>) => {
    runInAction(() => Object.assign(cluster, { listed: [], selected: [], kubeconfig: [] }, namespaces));
    vi.spyOn(namespaceStore, "items", "get").mockImplementation(
      () => cluster.listed.map((name) => ({ getName: () => name })) as typeof namespaceStore.items,
    );
    // Without the fallback of the context to the namespace of the kubeconfig context, as the host's.
    vi.spyOn(namespaceStore, "contextNamespaces", "get").mockImplementation(() =>
      cluster.selected.length ? cluster.selected : cluster.listed,
    );
    vi.spyOn(namespaceStore, "areAllSelectedImplicitly", "get").mockImplementation(() => !cluster.selected.length);
  };

  // What the host's context gives a load without `namespaces`.
  const getContextNamespaces = () =>
    [cluster.selected, cluster.listed, cluster.kubeconfig].find((namespaces) => namespaces.length)?.slice() ?? [];

  // A store that loads as the host's: without `namespaces` it takes those of the context, a namespace in `refused`
  // fails its list, which fails the whole load without `onLoadFailure`, and `loadAll` never rejects.
  const fakeStore = (kind: string, apiGroup: string, refused: string[] = []) => {
    const store = observable({ contextItems: [] as unknown[], loadErrors: [] as Error[] }, {}, { deep: false });
    const unsubscribe = vi.fn();
    const subscribe = vi.fn(() => unsubscribe);
    const loadAll = vi.fn(
      ({ namespaces = getContextNamespaces(), onLoadFailure }: LoadAllParams): Promise<undefined> => {
        const failed = namespaces.filter((namespace) => refused.includes(namespace));
        const loaded = failed.length > 0 && !onLoadFailure ? [] : namespaces.filter((name) => !failed.includes(name));

        runInAction(() => {
          store.loadErrors = failed.map((namespace) => new Error(`${kind} refused in ${namespace}`));
          store.contextItems = loaded.map(() => object("True"));
        });

        return Promise.resolve(undefined);
      },
    );

    return Object.assign(store, {
      api: { kind, apiGroup, apiBase: `/apis/${apiGroup}/v1/${kind}` },
      subscribe,
      unsubscribe,
      loadAll,
    });
  };

  const useKustomizations = (refused?: string[]) => {
    const store = fakeStore("Kustomization", "kustomize.toolkit.fluxcd.io", refused);
    vi.spyOn(Kustomization, "getStore").mockReturnValue(store as unknown as Store);
    return store;
  };

  const useAlerts = () => {
    const store = fakeStore("Alert", "notification.toolkit.fluxcd.io");
    vi.spyOn(Alert, "getStore").mockReturnValue(store as unknown as ReturnType<typeof Alert.getStore>);
    return store;
  };

  it("shows the objects of the namespaces it can list, and names the kinds with a refused one", async () => {
    vi.spyOn(crdStore, "loadAll").mockResolvedValue(crds);
    useNamespaces({ listed: ["a", "b", "c"] });
    const kustomizations = useKustomizations(["b"]);
    useAlerts();

    render(<FluxCDOverviewPage extension={extension} />);

    await waitFor(() => expect(chartTitles()).toEqual(["Kustomizations (2)", "Alerts (3)"]));
    expect(screen.getByRole("alert").textContent).toContain("Kustomizations");
    expect(screen.getByRole("alert").textContent).not.toContain("Alerts");
    await waitFor(() => expect(kustomizations.subscribe).toHaveBeenCalled());
  });

  it("names a kind that could not be loaded at all, which has no chart", async () => {
    vi.spyOn(crdStore, "loadAll").mockResolvedValue(crds);
    useNamespaces({ listed: ["a"] });
    useKustomizations(["a"]);

    render(<FluxCDOverviewPage extension={extension} />);

    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Kustomizations"));
    expect(chartTitles()).toEqual([]);
  });

  it("leaves the namespaces to load to the host", async () => {
    vi.spyOn(crdStore, "loadAll").mockResolvedValue(crds);
    useNamespaces({ listed: ["a", "b", "c"], selected: ["b"] });
    const kustomizations = useKustomizations();

    render(<FluxCDOverviewPage extension={extension} />);

    await waitFor(() => expect(chartTitles()).toEqual(["Kustomizations (1)"]));
    expect(kustomizations.loadAll).toHaveBeenCalledTimes(1);
    expect(kustomizations.loadAll.mock.calls[0]?.[0].namespaces).toBeUndefined();
  });

  it("loads the kinds again when the selection changes, and ends the previous load and its watches", async () => {
    vi.spyOn(crdStore, "loadAll").mockResolvedValue(crds);
    useNamespaces({ listed: ["a", "b", "c"], selected: ["a"] });
    const kustomizations = useKustomizations();
    const alerts = useAlerts();
    // The first load of the alerts is still running when the selection changes.
    const firstLoad = Promise.withResolvers<undefined>();
    alerts.loadAll.mockReturnValueOnce(firstLoad.promise);

    render(<FluxCDOverviewPage extension={extension} />);

    await waitFor(() => expect(alerts.loadAll).toHaveBeenCalledTimes(1));
    const signal = alerts.loadAll.mock.calls[0]?.[0].reqInit?.signal;
    expect(signal?.aborted).toBe(false);
    expect(kustomizations.subscribe).toHaveBeenCalledTimes(1);
    expect(kustomizations.unsubscribe).not.toHaveBeenCalled();

    act(() => runInAction(() => (cluster.selected = ["b", "c"])));

    expect(signal?.aborted).toBe(true);
    expect(kustomizations.unsubscribe).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(chartTitles()).toEqual(["Kustomizations (2)", "Alerts (2)"]));
    await waitFor(() => expect(alerts.subscribe).toHaveBeenCalledTimes(1));

    // An aborted load resolves too, and starts no watch.
    await act(async () => firstLoad.resolve(undefined));
    expect(kustomizations.loadAll).toHaveBeenCalledTimes(2);
    expect(alerts.loadAll).toHaveBeenCalledTimes(2);
    expect(alerts.subscribe).toHaveBeenCalledTimes(1);
  });

  it("loads the kinds also when the namespaces cannot be listed", async () => {
    vi.spyOn(crdStore, "loadAll").mockResolvedValue(crds);
    useNamespaces({ kubeconfig: ["a"] });
    vi.spyOn(namespaceStore, "loadAll").mockResolvedValue(undefined);
    useKustomizations();

    render(<FluxCDOverviewPage extension={extension} />);

    await waitFor(() => expect(chartTitles()).toEqual(["Kustomizations (1)"]));
  });

  it("does not load the kinds again for a new namespace while nothing is selected", async () => {
    vi.spyOn(crdStore, "loadAll").mockResolvedValue(crds);
    useNamespaces({ listed: ["a", "b"] });
    const kustomizations = useKustomizations();

    render(<FluxCDOverviewPage extension={extension} />);
    await waitFor(() => expect(kustomizations.subscribe).toHaveBeenCalledTimes(1));

    await act(async () => runInAction(() => cluster.listed.push("c")));

    expect(kustomizations.loadAll).toHaveBeenCalledTimes(1);
    expect(kustomizations.unsubscribe).not.toHaveBeenCalled();
  });

  it("tells namespaces that could not be loaded", async () => {
    vi.spyOn(crdStore, "loadAll").mockResolvedValue(crds);
    vi.spyOn(namespaceStore, "loadErrors", "get").mockReturnValue([new Error("refused")]);

    render(<FluxCDOverviewPage extension={extension} />);

    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Namespaces"));
  });

  it("tells definitions that could not be loaded from a cluster without any", async () => {
    const loadAll = vi.spyOn(crdStore, "loadAll").mockResolvedValue(undefined);
    vi.spyOn(crdStore, "loadErrors", "get").mockReturnValue([new Error("refused")]);

    render(<FluxCDOverviewPage extension={extension} />);

    expect(screen.getByText("Loading Flux components...")).toBeTruthy();
    expect(await screen.findByText("The custom resource definitions could not be loaded: refused")).toBeTruthy();
    // The host needs `failedLoading`, which `onLoadFailure` would leave false.
    expect(loadAll.mock.calls[0]?.[0]?.onLoadFailure).toBeUndefined();

    cleanup();
    loadAll.mockResolvedValue([]);
    render(<FluxCDOverviewPage extension={extension} />);

    expect(await screen.findByText("The cluster has no custom resource definitions")).toBeTruthy();
  });
});
