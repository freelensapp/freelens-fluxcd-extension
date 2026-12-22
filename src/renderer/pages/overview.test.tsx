// @vitest-environment jsdom

import { Common, Renderer } from "@freelensapp/extensions";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Kustomization } from "../k8s/fluxcd/kustomize/kustomization-v1";
import { Alert } from "../k8s/fluxcd/notification/alert-v1";
import { FluxCDOverviewPage, OverviewStatuses, type OverviewStatusesProps } from "./overview";

const { StatusCard } = Renderer.Component;
const { getOverviewStyle } = Common.App.Preferences;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  // Put back what a test removed to stand for Freelens v2.0.0.
  Object.assign(Renderer.Component, { StatusCard });
  Object.assign(Common.App.Preferences, { getOverviewStyle });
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

// The title of each chart, as a link with the number of objects, or of each card, as a heading.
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

  it("shows the charts on a host without getOverviewStyle, as Freelens v2.0.0", () => {
    Reflect.deleteProperty(Common.App.Preferences, "getOverviewStyle");

    render(<OverviewStatuses extension={extension} kinds={kinds} />);

    expect(chartTitles()).toEqual(["Kustomizations (2)", "Git Repositories (1)"]);
    expect(cardTitles()).toEqual([]);
  });

  it("shows the charts on a host without StatusCard, as Freelens v2.0.0", () => {
    useOverviewStyle("cards");
    Reflect.deleteProperty(Renderer.Component, "StatusCard");

    render(<OverviewStatuses extension={extension} kinds={kinds} />);

    expect(chartTitles()).toEqual(["Kustomizations (2)", "Git Repositories (1)"]);
    expect(cardTitles()).toEqual([]);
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

  // A store that loads as the host's: a namespace in `refused` fails its list, which fails the whole load without
  // `onLoadFailure`, and `loadAll` never rejects.
  const fakeStore = (kind: string, apiGroup: string, refused: string[]) => {
    const store = observable({ contextItems: [] as unknown[], loadErrors: [] as Error[] }, {}, { deep: false });
    const subscribe = vi.fn(() => () => {});

    return Object.assign(store, {
      api: { kind, apiGroup, apiBase: `/apis/${apiGroup}/v1/${kind}` },
      subscribe,
      loadAll: ({ namespaces = [], onLoadFailure }: LoadAllParams) => {
        const failed = namespaces.filter((namespace) => refused.includes(namespace));
        const loaded = failed.length > 0 && !onLoadFailure ? [] : namespaces.filter((name) => !failed.includes(name));

        runInAction(() => {
          store.loadErrors = failed.map((namespace) => new Error(`${kind} refused in ${namespace}`));
          store.contextItems = loaded.map(() => object("True"));
        });

        return Promise.resolve(undefined);
      },
    }) as unknown as Store;
  };

  const useNamespaces = (...names: string[]) =>
    vi
      .spyOn(namespaceStore, "items", "get")
      .mockReturnValue(names.map((name) => ({ getName: () => name })) as typeof namespaceStore.items);

  it("shows the objects of the namespaces it can list, and names the kinds with a refused one", async () => {
    vi.spyOn(crdStore, "loadAll").mockResolvedValue(crds);
    useNamespaces("a", "b", "c");
    const kustomizations = fakeStore("Kustomization", "kustomize.toolkit.fluxcd.io", ["b"]);
    vi.spyOn(Kustomization, "getStore").mockReturnValue(kustomizations);
    vi.spyOn(Alert, "getStore").mockReturnValue(
      fakeStore("Alert", "notification.toolkit.fluxcd.io", []) as unknown as ReturnType<typeof Alert.getStore>,
    );

    render(<FluxCDOverviewPage extension={extension} />);

    await waitFor(() => expect(chartTitles()).toEqual(["Kustomizations (2)", "Alerts (3)"]));
    expect(screen.getByRole("alert").textContent).toContain("Kustomizations");
    expect(screen.getByRole("alert").textContent).not.toContain("Alerts");
    await waitFor(() => expect(kustomizations.subscribe).toHaveBeenCalled());
  });

  it("names a kind that could not be loaded at all, which has no chart", async () => {
    vi.spyOn(crdStore, "loadAll").mockResolvedValue(crds);
    useNamespaces("a");
    vi.spyOn(Kustomization, "getStore").mockReturnValue(
      fakeStore("Kustomization", "kustomize.toolkit.fluxcd.io", ["a"]),
    );

    render(<FluxCDOverviewPage extension={extension} />);

    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Kustomizations"));
    expect(chartTitles()).toEqual([]);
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
