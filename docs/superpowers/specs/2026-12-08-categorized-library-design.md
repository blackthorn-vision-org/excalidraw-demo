# Categorized library items (excalidraw#6217) — design

## Intent

Imported library items all land in one flat grid, so you can't tell which
library an item came from. Group them by source library in the sidebar.
Built as a demo of the superpowers workflow, followed by an AI code review of
the diff — so: one clear, visible feature with a reviewable, moderate diff.

## Goals / non-goals / anti-goals

- **Goal:** each imported library (file or libraries.excalidraw.com URL) shows
  as its own collapsible section, titled with the library name.
- **Non-goals:** user-created groups / moving items between groups (#10334),
  "Recently used" section, renaming groups, persisting collapsed state.
- **Anti-goals:** breaking existing saved libraries, host-app adapters, or the
  `updateLibrary` API; any visible change for users with only legacy data.

## Approaches

- **A. Tag each item with `libraryName` (chosen).** Optional field on
  `LibraryItem`, set at import. Persists/exports for free via existing item
  serialization; legacy data simply lacks it. Cost: name duplicated per item.
- B. Separate library registry (`{id, name, url, itemIds}`). Cleaner base for
  #10334, but needs new persisted state through adapters (public API change)
  and sync on delete/merge. Too big for this scope.
- C. Infer groups at render time from names/timestamps. Unreliable; dropped.

## Design

**Data**
- `LibraryItem.libraryName?: string` in `packages/excalidraw/types.ts`.
- `restoreLibraryItems` keeps `libraryName` only if it's a non-empty string.

**Tagging on import** (`Library.updateLibrary` in `data/library.ts`)
- New optional option `libraryName?: string`.
- If not given and the resolved source is a `File`, derive it from `file.name`.
- Applied only to incoming items that don't already have a `libraryName`
  (re-importing an exported file keeps its original tags).
- `importLibraryFromURL` passes a name derived from the URL's last path segment.
- Name derivation (shared helper): strip `.excalidrawlib`/`.json`, URI-decode,
  turn `-`/`_` into spaces. *(my call)*
- Duplicates dropped by `mergeLibraryItems` keep their existing tag/section.

**Sidebar** (`components/LibraryMenuItems.tsx`)
- Order: **Personal library** (untagged, `unpublished`, plus pending elements)
  → one section per `libraryName`, in order of first appearance in the items
  array (most recently imported first) → **Excalidraw library** (untagged,
  `published`, legacy). Empty sections are hidden.
- Tagged items go to their library section regardless of `status`.
- Library-name section headers are clickable to collapse/expand (chevron,
  keyboard-accessible button); collapsed state is component-local, all
  expanded by default. *(my call: Personal / legacy headers stay as today)*
- Selection, shift-range-select, drag and click keep working across sections;
  the ordered list used for range selection follows the new display order.
- Search results stay a flat list (unchanged).

**Tests** (`data/library.test.ts`, existing library UI tests)
- File import tags items with the file name; URL import tags with URL name.
- Already-tagged items are not re-tagged; restore drops non-string names.
- Sidebar renders one section per library and collapsing hides its items.

## Left to the builder

Exact styling of the collapsible header (reuse existing header class), helper
placement, and test fixtures.
