# Document library

E03.1 connects `/documents` to the owned-resource upload/list API described in
[Document persistence](DOCUMENT_PERSISTENCE.md). Templates and individual documents
have separate keyboard-accessible links and cursor pagination. Cards show saved state,
original filename, current size, localized modification time and the truthful initial
processing state.

Upload sends the original File bytes with the typed API metadata and CSRF headers.
The 10 MiB and filename/title checks give early feedback; server validation and quota
reservation remain authoritative. A random attempt key survives ambiguous network
failures and in-progress retries. Terminal aborted/conflicting operations require a
new key. Successful saves clear the draft and refresh both library and profile usage;
errors retain the file and title. No success or quota value is fabricated on failure.
The key uses `crypto.getRandomValues`, which [supports HTTP contexts](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues),
as required by the accepted deployment origin. `randomUUID` requires a secure context.

Authenticated navigation uses `/documents` and `/profile`, with `/login` for an
anonymous session. Library and profile remain mounted while hidden so successful
language changes preserve upload and profile drafts. In-flight uploads block ordinary
navigation and logout; pending files install a browser leave warning. Browser history
navigation preserves mounted drafts. Both catalogs contain the application copy;
native file-picker text follows the browser's language. User titles and filenames
remain literal data. The shared version badge is unchanged.

Verification includes real raw File bytes, UTF-8 metadata, idempotent retries, quota
failures, stale-response cancellation, cursor failure recovery/deduplication, keyboard
navigation, draft preservation and busy coordination. Production browser tests upload both
kinds through the real HTTP gateway, retry an interrupted request, change language,
reload and verify persisted source digests. The explicit synthetic browser account
exists only in QA provisioning, never ordinary startup.

The final E03.1 local run passed 55 frontend tests and full-source coverage gates:
466/471 lines (98.94%) and 374/399 branches (93.73%). The fresh staged checkout passed
3 development and 14 production browser checks, including persistence after Compose
recreation. Ukrainian desktop and English mobile screenshots were visually inspected.
All isolated volumes were preserved. Backend application code is unchanged from E03.3;
required CI reruns its 140 tests and independent coverage gate before merge.

## Requested visual follow-up (E03.1b)

The user requested a visual direction similar to Google Docs. The library now uses
a compact document-brand header, quiet navigation, rounded upload controls and a
grid of document cards. Their paper illustrations are decorative generic icons,
not previews of document contents. All existing upload, retry, profile and language
behavior remains available. The shared version badge retains its original styling.

E09.14 made each card itself the open affordance after user feedback that the
standalone "Open" link was not discoverable: the card title is an accessible link
stretched over the whole card, so clicking anywhere outside the real controls opens
the template or document in the workspace, while download, use-template, processing
retry and delete keep their own click targets. Middle-click and modified clicks keep
the browser's native link semantics; a blocked (busy/disabled) session swallows the
activation; deletion-pending cards keep a plain-text title and never open.

E09.16 adds the same copy path to template workspaces: a "Save to documents" action
prompts for the new document's title (defaulting to the template name plus the first
filled field's value) and creates the copy through the same idempotent, quota-checked
endpoint and independence rules described above; the card's "Use template" action is
unchanged. The workspace contract lives in [Workspace](WORKSPACE.md).

Library sizes and profile usage share a locale-aware formatter: values below 1000
retain byte plurals; larger values use decimal kB/MB/GB/TB/PB with at most two decimal
places. For example, 1,073,741,824 bytes displays as 1.07 GB in English. These are
rounded display values only; quotas, meter values, API responses and accounting
continue to use exact integer bytes. Decimal units avoid labeling binary quantities
as MB or GB. Zero availability remains visibly zero.

## Light gallery and navigation (E09.22–24, E09.50)

The [original design](REDESIGN_PLAN.md) established the gallery and sidebar.
The current sidebar uses a white surface with blue active links and
`aria-current`. Templates (`/documents`), My documents (`/documents?view=document`)
and Trash (`/documents?view=trash`) are sections of one page. Refresh, Back,
Forward and opening a section link in another tab retain its destination.
The sidebar also links to the current workspace and profile, shows storage use
and provides sign-out. Desktop collapse state is separate for the editor and
the other pages. Over-limit and connection errors expose recovery information.

At widths up to 768px the menu opens a drawer, moves focus inside and makes
the page content inert. Close, Escape, the backdrop and following a link all
dismiss it. Closing with Escape returns focus to the menu.

Search filters loaded items by title or original filename. Sorting by date or
title applies to the loaded cursor pages. A grid/list switch changes layout
without reloading resources. The active section supplies the upload default.
Choosing a file fixes the draft destination until the user changes it or clears
the selection. The native file input also accepts drops. Escape closes the panel
without discarding a draft. Removing a selection resets the file and title.
Success closes the panel and reveals the saved item's section. Pending deletion
retains a labeled retry action.

The light palette, font families and motion timings use CSS custom properties
in `base.css`. Manrope and Sora are self-hosted through pinned @fontsource-variable
packages. Ukrainian headings use Manrope for Cyrillic. Reduced motion preferences
suppress transitions. The shared version badge keeps its exact D022 styling.

## Saved document previews (E09.26)

Cards initially show a plain document placeholder. After the workspace first renders
a saved revision, an authenticated, CSRF-protected render receipt records readiness
for that exact revision. Opening the gallery alone does not create previews. Ready
cards lazily load the owned saved model and retained source presentation when visible,
and draw a noninteractive miniature with the same document renderer. Preview reads
are serialized with a 15-second bound so a gallery cannot saturate the shared
document-read slots; queued cards cancelled by navigation are skipped. The thumbnail
shows the beginning of the document; exact Word pagination remains unclaimed.

Readiness survives refreshes and devices. Every new saved/copy/restored revision
starts unready and receives its own receipt on workspace render. Old responses and
revision mismatches never populate a newer card. Unavailable previews keep the
placeholder and can be retried with Refresh library. The server accepts only a
revision ID, never client HTML or arbitrary image bytes. It reuses existing immutable
revision data; no extra retained file, revision, external conversion or quota charge
is created. Readiness is an idempotent `document_rendered` event in the existing content-free
audit store, keyed by the revision UUID for indexed lookups. There is no schema
migration or receiver-policy change. Clearing disposable audit receipts would
return the affected previews to placeholders until their next workspace render.

E09.34: The gallery heading and description follow the selected sidebar section:
Templates explains reusable sources; My documents describes individual saved copies.
