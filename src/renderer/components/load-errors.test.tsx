// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, describe, expect, it } from "vitest";
import { getLoadErrorMessage, LoadErrors } from "./load-errors";

afterEach(cleanup);

describe("getLoadErrorMessage", () => {
  it("adds the message of a Kubernetes Status that the request was refused with", () => {
    const cause = { kind: "Status", code: 403, message: "alerts is forbidden" };

    expect(getLoadErrorMessage(new Error("Failed to load /apis/x", { cause }))).toBe(
      "Failed to load /apis/x: alerts is forbidden",
    );
  });

  it("adds the text of a cause that is no Error and has no message, as JsonApiErrorParsed", () => {
    const cause = { toString: () => "alerts is forbidden" };

    expect(getLoadErrorMessage(new Error("Failed to load /apis/x", { cause }))).toBe(
      "Failed to load /apis/x: alerts is forbidden",
    );
  });

  it("gives the message of an error without a cause", () => {
    expect(getLoadErrorMessage(new Error("Failed to load /apis/x"))).toBe("Failed to load /apis/x");
  });
});

describe("LoadErrors", () => {
  it("shows nothing when everything is loaded", () => {
    render(<LoadErrors sources={[{ title: "Alerts", store: { loadErrors: [] } }]} />);

    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("names only the sources with an error, and follows the errors of the stores", () => {
    // Observable, as `loadErrors` of the host's stores.
    const alerts = observable({ loadErrors: [] as Error[] }, {}, { deep: false });
    const sources = [
      { title: "Alerts", store: alerts },
      { title: "Buckets", store: { loadErrors: [] } },
    ];
    render(<LoadErrors sources={sources} />);
    expect(screen.queryByRole("alert")).toBeNull();

    act(() => runInAction(() => (alerts.loadErrors = [new Error("one"), new Error("two")])));
    expect(screen.getByRole("alert").textContent).toContain("Alerts");
    expect(screen.getByRole("alert").textContent).not.toContain("Buckets");

    act(() => runInAction(() => (alerts.loadErrors = [])));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
