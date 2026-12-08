import {
  getLibraryNameFromPath,
  groupLibraryItems,
  validateLibraryUrl,
} from "./library";

import type { LibraryItem } from "../types";

describe("validateLibraryUrl", () => {
  it("should validate hostname & pathname", () => {
    // valid hostnames
    // -------------------------------------------------------------------------
    expect(
      validateLibraryUrl("https://www.excalidraw.com", ["excalidraw.com"]),
    ).toBe(true);
    expect(
      validateLibraryUrl("https://excalidraw.com", ["excalidraw.com"]),
    ).toBe(true);
    expect(
      validateLibraryUrl("https://library.excalidraw.com", ["excalidraw.com"]),
    ).toBe(true);
    expect(
      validateLibraryUrl("https://library.excalidraw.com", [
        "library.excalidraw.com",
      ]),
    ).toBe(true);
    expect(
      validateLibraryUrl("https://excalidraw.com/", ["excalidraw.com/"]),
    ).toBe(true);
    expect(
      validateLibraryUrl("https://excalidraw.com", ["excalidraw.com/"]),
    ).toBe(true);
    expect(
      validateLibraryUrl("https://excalidraw.com/", ["excalidraw.com"]),
    ).toBe(true);

    // valid pathnames
    // -------------------------------------------------------------------------
    expect(
      validateLibraryUrl("https://excalidraw.com/path", ["excalidraw.com"]),
    ).toBe(true);
    expect(
      validateLibraryUrl("https://excalidraw.com/path/", ["excalidraw.com"]),
    ).toBe(true);
    expect(
      validateLibraryUrl("https://excalidraw.com/specific/path", [
        "excalidraw.com/specific/path",
      ]),
    ).toBe(true);
    expect(
      validateLibraryUrl("https://excalidraw.com/specific/path/", [
        "excalidraw.com/specific/path",
      ]),
    ).toBe(true);
    expect(
      validateLibraryUrl("https://excalidraw.com/specific/path", [
        "excalidraw.com/specific/path/",
      ]),
    ).toBe(true);
    expect(
      validateLibraryUrl("https://excalidraw.com/specific/path/other", [
        "excalidraw.com/specific/path",
      ]),
    ).toBe(true);

    // invalid hostnames
    // -------------------------------------------------------------------------
    expect(() =>
      validateLibraryUrl("https://xexcalidraw.com", ["excalidraw.com"]),
    ).toThrow();
    expect(() =>
      validateLibraryUrl("https://x-excalidraw.com", ["excalidraw.com"]),
    ).toThrow();
    expect(() =>
      validateLibraryUrl("https://excalidraw.comx", ["excalidraw.com"]),
    ).toThrow();
    expect(() =>
      validateLibraryUrl("https://excalidraw.comx", ["excalidraw.com"]),
    ).toThrow();
    expect(() =>
      validateLibraryUrl("https://excalidraw.com.mx", ["excalidraw.com"]),
    ).toThrow();
    // protocol must be https
    expect(() =>
      validateLibraryUrl("http://excalidraw.com.mx", ["excalidraw.com"]),
    ).toThrow();

    // invalid pathnames
    // -------------------------------------------------------------------------
    expect(() =>
      validateLibraryUrl("https://excalidraw.com/specific/other/path", [
        "excalidraw.com/specific/path",
      ]),
    ).toThrow();
    expect(() =>
      validateLibraryUrl("https://excalidraw.com/specific/paths", [
        "excalidraw.com/specific/path",
      ]),
    ).toThrow();
    expect(() =>
      validateLibraryUrl("https://excalidraw.com/specific/path-s", [
        "excalidraw.com/specific/path",
      ]),
    ).toThrow();
    expect(() =>
      validateLibraryUrl("https://excalidraw.com/some/specific/path", [
        "excalidraw.com/specific/path",
      ]),
    ).toThrow();
  });
});

describe("getLibraryNameFromPath", () => {
  it("derives a readable name from file names and URLs", () => {
    expect(getLibraryNameFromPath("aws-architecture-icons.excalidrawlib")).toBe(
      "aws architecture icons",
    );
    expect(getLibraryNameFromPath("my_shapes.json")).toBe("my shapes");
    expect(getLibraryNameFromPath("Flow%20Charts.excalidrawlib")).toBe(
      "Flow Charts",
    );
    expect(
      getLibraryNameFromPath(
        "https://libraries.excalidraw.com/libraries/youritjang/aws-icons.excalidrawlib?v=2#x",
      ),
    ).toBe("aws icons");
    expect(
      getLibraryNameFromPath(
        "https://example.com/libs/aws-icons.excalidrawlib/",
      ),
    ).toBe("aws icons");
  });

  it("returns undefined when nothing is left, and never throws", () => {
    expect(getLibraryNameFromPath(".excalidrawlib")).toBeUndefined();
    expect(getLibraryNameFromPath("")).toBeUndefined();
    expect(getLibraryNameFromPath("%E0%A4%A")).toBe("%E0%A4%A");
  });
});

describe("groupLibraryItems", () => {
  const item = (
    id: string,
    libraryName?: string,
    status: LibraryItem["status"] = "unpublished",
  ): LibraryItem => ({ id, status, created: 1, elements: [], libraryName });

  it("splits items into personal, per-library and published groups", () => {
    const p1 = item("p1");
    const a1 = item("a1", "A");
    const b1 = item("b1", "B", "published");
    const a2 = item("a2", "A");
    const x1 = item("x1", undefined, "published");

    expect(groupLibraryItems([p1, a1, b1, a2, x1])).toEqual({
      personal: [p1],
      libraries: [
        { name: "A", items: [a1, a2] },
        { name: "B", items: [b1] },
      ],
      published: [x1],
    });
  });
});
