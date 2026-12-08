# Categorized Library Items Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tag imported library items with their source library name and show one collapsible sidebar section per library.

**Architecture:** An optional `libraryName` field on `LibraryItem` is filled in by `Library.updateLibrary` (from a new `libraryName` option or the imported `File`'s name). A pure `groupLibraryItems()` helper splits items into Personal / per-library / legacy-published groups, which `LibraryMenuItems` renders, with collapse state kept in the component.

**Tech Stack:** TypeScript, React, Vitest + Testing Library, pnpm monorepo.

**Spec:** `docs/superpowers/specs/2026-12-08-categorized-library-design.md`

## Global Constraints

- `libraryName` is optional everywhere; legacy data and existing `updateLibrary` callers must behave exactly as before.
- No changes to storage adapters or the `.excalidrawlib` file envelope (`ExportedLibraryData`).
- Tag only incoming items that don't already have a `libraryName`.
- Sidebar order: Personal library → per-library sections (first-appearance order in items array) → Excalidraw library (legacy). Empty sections hidden.
- Search results stay a flat list. Only per-library headers collapse; collapse state is component-local, default expanded.
- Repo rules (AGENTS.md): use `Merge<>` over `Omit & …`; use `app.ownerDocument`/`ownerWindow` for new DOM API usage (none expected).
- No new i18n strings (per-library headers show the library name itself).

## Review Focus

1. Re-importing the same library twice → no duplicated items or second section with the same name (Task 1 test).
2. URL with query/hash or trailing slash (`…/aws-icons.excalidrawlib?v=2`) → name from pathname only: `"aws icons"` (Task 1 test).
3. File named only `.excalidrawlib`, or with `%20` / malformed escapes → empty name yields no tag; `%20` decodes to a space; malformed escape doesn't throw (Task 1 test).
4. Shift-click range selection spanning two library sections → selects exactly the items between them in display order (Task 2 test).
5. Removing every item of a library section → that section's header disappears (Task 2 test).

---

### Task 1: Tag library items with their source library

**Files:**

- Modify: `packages/excalidraw/types.ts` (`LibraryItem`, ~line 537)
- Modify: `packages/excalidraw/data/restore.ts` (`restoreLibraryItem`, ~line 1435)
- Modify: `packages/excalidraw/data/library.ts` (`updateLibrary` ~line 287, `importLibraryFromURL` ~line 718, new helper)
- Test: `packages/excalidraw/data/library.test.ts`, `packages/excalidraw/tests/library.test.tsx`, `packages/excalidraw/tests/data/restore.test.ts`

**Interfaces:**

- Produces:

  - `LibraryItem.libraryName?: string`
  - `export const getLibraryNameFromPath = (pathOrUrl: string): string | undefined` in `data/library.ts`
  - `updateLibrary({ …, libraryName?: string })`

- [ ] **Step 0: Install deps** — `pnpm install` at repo root. Expected: completes without errors.

- [ ] **Step 1: Write failing unit tests** in `data/library.test.ts`:

```ts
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
```

- [ ] **Step 2: Write failing integration tests**

  - `tests/library.test.tsx`, `describe("library")` block:
    - Update `"import library via drag&drop"` expectation to include `libraryName: "fixture library"` (the dropped `File` is named `fixture_library.excalidrawlib`).
    - `"updateLibrary tags only untagged items with libraryName"`: `updateLibrary({ libraryItems: [itemA (no libraryName), itemB (libraryName: "Kept")], libraryName: "New", merge: true })` → A has `"New"`, B has `"Kept"`.
    - `"re-importing the same library does not duplicate items"`: drop the fixture file twice → `getLatestLibrary()` has length 1, `libraryName: "fixture library"`.
    - `"updateLibrary without libraryName and non-File source leaves items untagged"`: plain array source → items have no `libraryName` property.
  - `tests/data/restore.test.ts`: `restoreLibraryItems([{ …validItem, libraryName: 42 }], "unpublished")[0]` has no `libraryName`; `" "` → none; `" AWS "` → `"AWS"`.

- [ ] **Step 3: Run to verify failures** Run: `pnpm vitest run packages/excalidraw/data/library.test.ts packages/excalidraw/tests/library.test.tsx packages/excalidraw/tests/data/restore.test.ts` Expected: FAIL — `getLibraryNameFromPath` not exported; `libraryName` missing.

- [ ] **Step 4: Implement**

  - `types.ts`: add `/** name of the library the item was imported from */ libraryName?: string;` to `LibraryItem`.
  - `restore.ts` `restoreLibraryItem`: keep `libraryName` only if `typeof === "string"` and non-empty after `trim()` (store trimmed); otherwise omit the key.
  - `getLibraryNameFromPath`: if parseable as an absolute URL, use its `pathname`; take last non-empty `/` segment; `decodeURIComponent` in try/catch (keep raw on error); strip `/\.(excalidrawlib|json)$/i`; replace `[-_]+` with a space; collapse whitespace; trim; `undefined` if empty.
  - `updateLibrary`: new option `libraryName?: string`. After resolving `source`, `name = libraryName ?? (source instanceof File ? getLibraryNameFromPath(source.name) : undefined)`. If `name`, map `nextItems` so items without `libraryName` become `{ ...item, libraryName: name }`. Do this before the prompt/merge step.
  - `importLibraryFromURL`: pass `libraryName: getLibraryNameFromPath(libraryUrl)` using the decoded, validated URL.

- [ ] **Step 5: Run tests** — same command as Step 3. Expected: PASS. Then `pnpm test:typecheck`. Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add packages/excalidraw/types.ts packages/excalidraw/data/restore.ts packages/excalidraw/data/library.ts packages/excalidraw/data/library.test.ts packages/excalidraw/tests/library.test.tsx packages/excalidraw/tests/data/restore.test.ts
git commit -m "feat(library): tag imported library items with their source library name"
```

---

### Task 2: Group the sidebar by library with collapsible sections

**Files:**

- Modify: `packages/excalidraw/data/library.ts` (new pure helper)
- Modify: `packages/excalidraw/components/LibraryMenuItems.tsx` (~lines 119–335)
- Modify: `packages/excalidraw/components/LibraryMenuItems.scss` (collapsible header button style)
- Test: `packages/excalidraw/data/library.test.ts`, `packages/excalidraw/tests/library.test.tsx`

**Interfaces:**

- Consumes: `LibraryItem.libraryName` (Task 1).
- Produces:

```ts
export type LibraryItemGroups = {
  personal: LibraryItem[];                             // untagged, status !== "published"
  libraries: { name: string; items: LibraryItem[] }[]; // tagged, first-appearance order
  published: LibraryItem[];                            // untagged, status === "published"
};
export const groupLibraryItems = (items: LibraryItems): LibraryItemGroups
```

- DOM contract (used by tests): each per-library header is `<button type="button" className="library-menu-items-container__header library-menu-items-container__header--collapsible" aria-expanded={expanded} data-testid={`library-section-toggle-${name}`}>` containing `chevronDownIcon` (expanded) / `chevronRight` (collapsed) from `components/icons.tsx` plus the name. Its grid renders only when expanded, wrapped in an element with `data-testid={`library-section-${name}`}`.

- [ ] **Step 1: Write failing unit test** in `data/library.test.ts`: `groupLibraryItems([p1(unpub), a1("A"), b1("B", published), a2("A"), x1(published)])` → `personal: [p1]`, `libraries: [{name:"A", items:[a1,a2]}, {name:"B", items:[b1]}]`, `published: [x1]`.

- [ ] **Step 2: Write failing UI tests** in `tests/library.test.tsx`, new `describe("library menu sections")`. Set up like the existing Escape tests: `render(<Excalidraw />)`, then `updateLibrary({ libraryItems: [p1 (personal), a1, a2 (libraryName "Alpha"), b1 (libraryName "Beta")], openLibraryMenu: true })`.

  - `"renders a section per library in display order"`: toggles for Alpha and Beta exist; Alpha precedes Beta in the DOM (`compareDocumentPosition`); `"Personal Library"` header present; no `"Excalidraw Library"` header.
  - `"collapsing a section hides its items"`: click `library-section-toggle-Alpha` → `aria-expanded="false"` and `library-section-Alpha` absent; click again → present.
  - `"shift-range-select follows display order across sections"`: shift-click `a2`'s `.library-unit__dragger`, then shift-click `b1`'s → exactly 2 `.library-unit--selected`, and `p1`/`a1` not selected.
  - `"section disappears when its items are removed"`: `updateLibrary({ libraryItems: [p1] })` (no merge) → no `library-section-toggle-Beta`.

- [ ] **Step 3: Run to verify failures** Run: `pnpm vitest run packages/excalidraw/data/library.test.ts packages/excalidraw/tests/library.test.tsx` Expected: FAIL — `groupLibraryItems` not exported; toggles not found.

- [ ] **Step 4: Implement**

  - `groupLibraryItems` in `data/library.ts`: single pass, `Map<string, LibraryItem[]>` to keep first-appearance order.
  - `LibraryMenuItems.tsx`: replace the `unpublishedItems`/`publishedItems` memos with `const groups = useMemo(() => groupLibraryItems(libraryItems), [libraryItems])`; existing Personal/Excalidraw-library blocks use `groups.personal`/`groups.published`. `onItemSelectToggle`'s `orderedItems` = `[...groups.personal, ...groups.libraries.flatMap((l) => l.items), ...groups.published]` (update deps). Add `const [collapsedLibraries, setCollapsedLibraries] = useState<ReadonlySet<string>>(new Set())`. Render per-library sections between the Personal and Excalidraw Library blocks, each a `LibraryMenuSectionGrid` + `LibraryMenuSection` with the same handlers as the existing published section. The empty-Personal hint and `flex` style that currently check `publishedItems.length` check `groups.published.length || groups.libraries.length` instead.
  - `LibraryMenuItems.scss`: `&__header--collapsible` resets button styles (no border/background, inherit font/color, `cursor: pointer`, flex row with small gap, `margin-top: 0.75rem`, visible focus ring); icon ~1em.

- [ ] **Step 5: Run tests** — Step 3 command, then `pnpm vitest run packages/excalidraw/tests/contextmenu.test.tsx packages/excalidraw/tests/commandPalette.test.tsx` and `pnpm test:typecheck`. Expected: all PASS, no type errors.

- [ ] **Step 6: Lint/format** — `pnpm fix`, then `pnpm test:code`. Expected: 0 warnings.

- [ ] **Step 7: Manual check** — `pnpm start`; import `packages/excalidraw/tests/fixtures/fixture_library.excalidrawlib` via the library menu and a second library from libraries.excalidraw.com; confirm two named, collapsible sections.

- [ ] **Step 8: Commit**

```bash
git add packages/excalidraw/data/library.ts packages/excalidraw/data/library.test.ts packages/excalidraw/components/LibraryMenuItems.tsx packages/excalidraw/components/LibraryMenuItems.scss packages/excalidraw/tests/library.test.tsx
git commit -m "feat(library): group library sidebar by source library with collapsible sections"
```
