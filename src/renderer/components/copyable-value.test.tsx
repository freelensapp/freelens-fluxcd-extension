// @vitest-environment jsdom

import { Renderer } from "@freelensapp/extensions";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CopyableImage } from "./copyable-image";
import { CopyableValue } from "./copyable-value";

const { DrawerItem } = Renderer.Component;

const writeText = vi.fn(async (_text: string) => {});

beforeEach(() => {
  // jsdom has no clipboard.
  vi.stubGlobal("navigator", { clipboard: { writeText } });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  writeText.mockClear();
});

const copy = () => fireEvent.click(screen.getByRole("button", { name: "Copy" }));

describe("CopyableValue", () => {
  it("shows the value and copies it", () => {
    const { container } = render(<CopyableValue value="main@sha1:abc" />);

    expect(container.textContent).toBe("main@sha1:abc");
    copy();
    expect(writeText).toHaveBeenCalledExactlyOnceWith("main@sha1:abc");
  });

  it("copies the value of the last render", () => {
    const { rerender } = render(<CopyableValue value="main@sha1:abc" />);

    rerender(<CopyableValue value="main@sha1:def" />);
    copy();
    expect(writeText).toHaveBeenCalledExactlyOnceWith("main@sha1:def");
  });

  it.each([undefined, ""])("leaves the item empty for the value %o", (value) => {
    render(
      <DrawerItem name="Digest">
        <CopyableValue value={value} />
      </DrawerItem>,
    );

    expect(screen.getByTestId("drawer-item").textContent).toBe("Digest: ");
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("CopyableImage", () => {
  it("shows the digest as the tooltip of the image and copies the full reference", () => {
    render(<CopyableImage image="registry:5000/app:1.0@sha256:abc" />);

    expect(screen.getByText("registry:5000/app:1.0").title).toBe("sha256:abc");
    copy();
    expect(writeText).toHaveBeenCalledExactlyOnceWith("registry:5000/app:1.0@sha256:abc");
  });

  it("shows an image without a digest with no tooltip", () => {
    render(<CopyableImage image="registry:5000/app:1.0" />);

    expect(screen.getByText("registry:5000/app:1.0").title).toBe("");
    copy();
    expect(writeText).toHaveBeenCalledExactlyOnceWith("registry:5000/app:1.0");
  });

  it("renders nothing without an image", () => {
    const { container } = render(<CopyableImage />);

    expect(container.innerHTML).toBe("");
  });
});
