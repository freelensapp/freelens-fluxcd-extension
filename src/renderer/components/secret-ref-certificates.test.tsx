// @vitest-environment jsdom

import { Renderer } from "@freelensapp/extensions";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SecretRefCertificates } from "./secret-ref-certificates";

const { secretsApi } = Renderer.K8sApi;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const certificate = btoa("-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----\n");

const shown = () => screen.queryAllByTestId("certificates").map((element) => element.textContent);

// Lets the request of the last render settle.
const settle = () => act(async () => {});

describe("SecretRefCertificates", () => {
  it("shows the certificates of the Secret, read in the namespace of the object", async () => {
    const get = vi
      .spyOn(secretsApi, "get")
      .mockResolvedValue({ data: { "ca.crt": certificate, "tls.key": btoa("key") } } as never);

    render(<SecretRefCertificates secretRef={{ name: "ca" }} namespace="flux-system" />);
    await settle();

    expect(get).toHaveBeenCalledExactlyOnceWith({ name: "ca", namespace: "flux-system" });
    expect(shown()).toEqual(["ca.crt"]);
  });

  it("reads nothing without a reference", async () => {
    const get = vi.spyOn(secretsApi, "get");

    const { container } = render(<SecretRefCertificates namespace="flux-system" />);
    await settle();

    expect(get).not.toHaveBeenCalled();
    expect(container.innerHTML).toBe("");
  });

  it.each([
    ["does not exist", 404, 0],
    ["may not be read", 403, 1],
  ])("shows nothing for a Secret that %s", async (_reason, code, warnings) => {
    vi.spyOn(secretsApi, "get").mockRejectedValue({ code });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const { container } = render(<SecretRefCertificates secretRef={{ name: "ca" }} namespace="flux-system" />);
    await settle();

    expect(container.innerHTML).toBe("");
    expect(warn).toHaveBeenCalledTimes(warnings);
  });

  it("drops the certificates of the previous Secret at once, and its late response", async () => {
    const responses = new Map<string, (secret: unknown) => void>();
    vi.spyOn(secretsApi, "get").mockImplementation(
      ({ name }) => new Promise((resolve) => responses.set(name, resolve as (secret: unknown) => void)) as never,
    );
    const respond = (name: string, key: string) =>
      act(async () => responses.get(name)?.({ data: { [key]: certificate } }));

    const { rerender } = render(<SecretRefCertificates secretRef={{ name: "first" }} namespace="flux-system" />);
    await respond("first", "first.crt");
    expect(shown()).toEqual(["first.crt"]);

    rerender(<SecretRefCertificates secretRef={{ name: "second" }} namespace="flux-system" />);
    expect(shown()).toEqual([]);

    rerender(<SecretRefCertificates secretRef={{ name: "third" }} namespace="flux-system" />);
    await respond("third", "third.crt");
    await respond("second", "second.crt");
    expect(shown()).toEqual(["third.crt"]);
  });
});
