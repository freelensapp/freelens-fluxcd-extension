// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { YamlDump } from "./yaml-dump";

afterEach(() => {
  cleanup();
});

const text = (data: unknown) => render(<YamlDump data={data} />).container.textContent;

describe("YamlDump", () => {
  it("shows an object as YAML", () => {
    expect(text({ name: "test", ports: [80] })).toBe("name: test\nports:\n- 80");
  });

  it("shows a text of several lines as it is, not as a YAML block scalar", () => {
    expect(text("- op: replace\n  path: /spec/replicas\n  value: 3\n")).toBe(
      "- op: replace\n  path: /spec/replicas\n  value: 3",
    );
  });

  it("shows a text of one line without the quotes that YAML needs", () => {
    expect(text("status.phase == 'Ready': true")).toBe("status.phase == 'Ready': true");
  });
});
