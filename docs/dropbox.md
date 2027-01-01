# Dropbox integration

This guide covers the current website and its compatibility with the original
`aet-app` portal. The six-table behavior below takes precedence over the
historical design notes for current formal applications.

## Historical formal documents in CRM

Historical formal records keep their original office account and folder.
The [staff endpoint](../app/api/staff-records/%5Bkind%5D/%5Bid%5D/documents/route.ts)
accepts the unified history source with office and version checks, or the
separate Live reader. The [server](../lib/crm/documents-server.ts) derives
the folder from the authorized record. A missing office requires resolution.
This path never reconciles the current index or registers a new location.

For historical formal applications, CRM and Status preserve trailing spaces
in the evaluee name before ` - <application ID>`. Only when Dropbox reports
the original folder missing do they try the same office and ID with trailing
ASCII spaces removed from the name. An empty folder remains authoritative.
Status uses the same rule for uploads and Los Angeles archive copies.
Neither reader searches for moved files.

The first Documents visit requests a folder page. The drawer reuses loaded
pages until the case or version changes, a manual refresh or return from
a preview. The encrypted preview reference binds the staff member, folder,
account and File ID. Each click rechecks access and resolves that single ID
before opening Dropbox. A rename inside the folder works. A move outside
it blocks preview. Dropbox still requires the employee's office login.

## Indexed files in the six-table application

### Why use the existing index?

The old listing resolved each saved File ID, listed the folder and wrote back
metadata even when the applicant only opened Status. Uploading a large file
repeated the directory lookup for every chunk. An application with many
attachments paid that cost repeatedly.

Dropbox stores the bytes and supplies the latest path and revision. The
existing `aet_documents` rows record which application owns each file, which
connection can access it and who may see it. A list can therefore display the
last recorded name, size and time without contacting Dropbox. A preview needs
the current path, and a download needs the bytes. Each action requests only
what it needs. See the [request counts and assumptions](archive/dropbox-indexed-preview-2026-12-21.md#dropbox-request-counts).

This change requires no new tables, columns, database indexes or backfill.
Uploads and newly discovered authorized inputs use the existing registration
transaction. A sync writes only new or changed metadata. The application stores
no file bytes or temporary download links in the database. Historical formal
records retain their original office folders, including the read-only CRM view.

### When to contact Dropbox

- Formal Status reads ready customer inputs from `aet_documents` in pages of
  100. CRM uses the files already in its case response. The upload time is
  the first AET registration time. Renaming a file preserves this time.
- Refresh on Status or CRM Documents reconciles the authorized application
  folder with the index. Returning to an open formal Documents tab after
  clicking a Dropbox preview also triggers one check. There is no polling.
  Edits made outside AET can remain invisible until the next check.
- Sync consumes every folder page before writing, looks up missing File IDs
  on their recorded connections and retains the prior index on failure.
  If a known file is outside the expected listing, sync updates known files
  only. Staff must review unexpected moves before importing additional files.
  Changes to input content still invalidate the previous report result.
- A staff click resolves the current Dropbox preview path after office and
  file authorization. Indexed downloads check the ID returned with the bytes.
  Customer report downloads also check the released revision.
- A new chunked upload session retains its authorized storage account. Chunk
  retries and cancellation reuse that account. Finish resolves the folder
  again and rejects account changes before committing. Los Angeles archive
  copying reuses the resolved archive destination.

### Implementation references

Follow [formal listings and reconciliation](../lib/dropbox/formal-documents.ts)
through the [transactional index update](../lib/application-core/formal-store.ts).
The [upload transport](../lib/dropbox/server.ts) controls directory resolution.
The [staff preview route helper](../lib/crm/document-preview.ts) and
[download checks](../lib/application-core/documents.ts) enforce separate checks
after the caller authorizes the application and file.

## Behavior

- The existing dev `/status?applicationId={UUID}` page (including Chinese and
  Spanish routes) mounts the file manager inside its supporting-documents card.
  `/api/customer-status` signs access from the record it already loaded. The
  applicant does not re-enter an ID or email. The page retains saved service,
  delivery, payment, education, and confirmation-email details.
- `source=preview` selects the isolated intake database reader, not a different
  Dropbox root. FCE and pre-evaluation now share the write rule:
  `{account base}/{office}/{applicant full name} - {applicationId}/{file name}`.
  Status, CRM and the older local pilots resolve the same saved location. The
  application ID distinguishes repeat applications from the same person.
  Previously uploaded customer files are not moved, renamed or deleted.
- The default status source keeps the existing live/preview database selection.
  For live records, archive dates use `submitted_at`, with `created_at` as the
  fallback for historical records. Unknown IDs retain the existing error state.
- Only `submitted` and `processing` FCE applications can upload, matching the
  old status page. Other statuses can still list files. Both upload endpoints
  enforce the permission embedded in the server-issued token; the standalone
  email lookup applies the same rule. Permissions are a snapshot valid for the
  token's two-hour lifetime; refresh status to fetch current permissions.
- `/documents`, `/zh/documents`, `/es/documents` provide selection/drop,
  multiple files, sequential uploads, progress, cancellation, errors and a
  paginated, refreshable file list. Pages are noindex and omitted from the sitemap.
- PDF, JPG/JPEG, PNG, DOC and DOCX; 50 MiB per file and 20 files per queue.
  Files up to 3 MiB use a multipart upload. Larger files use sequential
  3 MiB chunks (base64 JSON), then a separate finish request.
- Miami, Los Angeles and San Francisco use `AET_App` and
  `/Team Files/{root}/{office}/{fullName} - {applicationId}`, with `AET2026` in Production and `WebsitesDev` elsewhere.
  Boston and New York share `AET_App_East`. New formal uploads use
  `/AET/Boston/{fullName} - {applicationId}` or
  `/AET/New York/{fullName} - {applicationId}` in every environment.
  Existing New York inputs stay in their original folder. Refresh scans the
  Boston folder only when the indexed inputs point to that exact case folder.
- Formal upload help shows the handling office's primary notification address.
  The document index records the file type for supported extensions. Downloads
  with missing metadata fall back to the extension, then to a binary attachment.
- Los Angeles also copies the committed file into
  `/Team Files/AET ALL Offices/AET Services/2-Foreign Credential Evaluation/{year}/{English month}/{fullName} - {applicationId}`.
  The date comes from the stored application submission date. The returned file
  ID and actual name are used, including after Dropbox renames a duplicate.
  A failed archive copy is a warning; the main upload remains saved.
- Dropbox add/autorename is retained. Different contents with the same name
  produce a renamed file. Identical contents can return the existing file.
  See the [Dropbox write-mode specification](https://github.com/dropbox/dropbox-api-spec/blob/main/files.stone).
- New pre-evaluations pin an ID-only location at creation. For unmigrated
  pre-evaluations, customer Status uses the original Miami ID folder. It
  also reads `{fullName} - {original stored email}` when the email matches
  only that application in the old table. Each list and download checks
  ownership again. Shared addresses or failed checks restrict access to the
  ID folder. The read-only token cannot authorize uploads.
- `readDocument` reads only a file ID listed in this application's authorized
  folders. `readDiplomaImage` retains first-image retrieval across paginated
  historical and new listings. The native fetch adapter supports the legacy
  SDK's download response interface. This change does not enable AI processing.
- `FileManager` has a `showPreviewLink` option for a trusted staff host.
  Dropbox preview itself still requires the employee's Dropbox access.
  This option is not enabled by a customer-controlled query parameter.

## Saved locations and historical compatibility

`evaluation.document_locations` stores the office/account, canonical write path,
allowed read paths and optional LA archive path for each `(application ID, kind)`.
Cloud preview maps this table to `aet_preview_evaluation.document_locations`.
New applications pin their location in the creation transaction. Historical
records are registered on first document access; a live FCE office reassignment
also pins the existing location before changing an already assigned office.
Subsequent name/office edits never rebuild the saved paths. If an old record was
renamed before registration, its original path must be supplied from trustworthy
history; this does not discover arbitrary previous folder names.

The registry permits server-side SELECT/INSERT only, with RLS and no browser-role
access. Concurrent first access uses one saved location. Application authorization
still happens before resolution. No foreign key is used because the registry also
covers live legacy records that are not copied into preview application tables.
The registry contains references; file bytes remain in Dropbox.

Customer Status for unmigrated pre-evaluations bypasses this registry and
never creates a location. Its signed continuation tokens bind to the application
ID, kind and authorized folders, so a change in access invalidates the cursor.

The older formal/pre-evaluation pilot keeps its stored per-file `dropbox_path`.
Existing `/Team Files/WebsitesDev/AET-PreEvaluation-Test/...` paths remain readable,
and retries reuse their recorded paths. New pilot files use the unified folder
with a UUID-prefixed filename to prevent overwrites; original names remain in
metadata. Formal pilot reports go under `_reports/`, which the customer document
list does not recurse into. Report release remains controlled by its existing
workflow. Status uploads retain their original names and Dropbox autorename.

## Planned shared document records

**Historical proposal from November 6, 2026.** The proposal described
`aet_documents` as a shared file index for translation, pre-evaluation and
formal evaluation. The six-table application now uses this table for evaluation
files. The proposed cross-service scope and scan-on-open policy below are
historical context. See [current behavior](#indexed-files-in-the-six-table-application).
Each row represents a file, never a folder. The target uses Dropbox File IDs;
it has no Folder ID, `document_locations`, location `kind`, `is_folder`,
`document_type` or `deleted_at`. The application master has no storage fields.
The existing database and its location registry remain unchanged. See the
[application relationships](migration-architecture.md#planned-shared-application-model)
and [implementation TODO](migration-checklist.md#shared-operations-and-compatibility).

### Proposed fields and identity

| Field | Intended meaning |
| --- | --- |
| `id` | AET-generated UUID for the file record; neither Dropbox ID nor an access secret |
| `application_id` | Required foreign key to the application master; index for file listings |
| `storage_location` | Server-controlled connection key, such as `dropbox_ca` or `dropbox_boston`; not a folder path or credentials |
| `storage_file_id` | Dropbox File ID used for exact lookup, current metadata, preview and download |
| `storage_path` | Last observed file path; refreshed cache/display metadata, not identity or a permanent scan root |
| `original_filename` | Name at upload or first discovery; current display name comes from Dropbox metadata |
| `mime_type` | Known/validated media type; may be unknown for externally discovered files |
| `size_bytes` | Last observed file size |
| `created_at` | AET record creation time, not an assumed original Dropbox creation time |

Use `(storage_location, storage_file_id)` as the composite unique provider
reference. Repeated uploads/listings of the same provider file update one record;
names and paths are not identifiers. The initial model gives a file one application
owner. A conflicting application association requires staff resolution, never
automatic reassignment. Preserve the AET UUID through ordinary renames/moves.
File bytes remain in Dropbox; store no tokens or temporary download URLs here.
Map connection labels to existing account/namespace configuration before use.

### Directory resolution without Folder IDs

Use File ID lookup to fetch a known file's current metadata and path. Its parent
path is a **candidate scan directory**, not a permanent application-folder link.
No Folder ID or folder record is persisted, and no separate location table is
part of the target design.

- For a genuinely new application's first upload, derive the destination from
  office, Application ID and applicant name. Register the returned File ID after
  a successful upload. Do not treat a missing/inaccessible existing file as a new
  application or silently recreate an old directory at the computed path.
- When accessible known files establish an unchanged, unambiguous application
  directory within the permitted scope, use its current path to scan on open or
  refresh. Refresh metadata before reusing a cached path.
- Ask staff to select or confirm the directory when there are no usable File IDs,
  paths have changed, files point to different parents, or the association is
  otherwise uncertain. An existing empty directory also requires confirmation
  because this design keeps no folder identity. Staff can supply an authorized
  directory or locate a known file by File ID to propose its parent.
- Confirm the selected directory for the current operation/session and revalidate
  it on subsequent operations; do not introduce a persistent folder mapping behind
  this design. A single file moved into a shared directory does not make that
  directory's other files part of the application. Newly discovered associations
  must use a directory confirmed as belonging to the application or explicit
  staff selection of the relevant files. Customers cannot choose arbitrary paths.

This intentionally trades automatic folder recovery for a simpler file model.
An empty folder moved elsewhere cannot be rediscovered from absent File IDs;
staff must resolve that case. Existing files remain individually addressable
when directories are uncertain, subject to current permissions. Upload to an
existing application must also wait for resolution if its destination is unclear.

### File ID lookup

Allow staff to search the authorized AET file index by `storage_file_id`, using
the appropriate storage connection when needed. For a known record, authorize
its application before returning metadata. A direct provider lookup uses File ID
to obtain the current filename/path and may suggest a scan directory. This is
an exact lookup, not a recursive search through every Dropbox folder.

If the File ID is not indexed, show only results accessible to that staff member;
verify that the result is a file and require explicit association with the selected
application. Do not attach it automatically, bypass report-release rules, or
reassign an existing record belonging to another application. A File ID is not
an access credential. Unknown/inaccessible IDs must be reported without deleting
records or guessing a replacement based on filename.

### Scan on open and refresh

Preserve the staff workflow with an explicit confirmation step when required:

1. Authorize the application and load its `aet_documents` rows. Resolve known
   File IDs to refresh metadata and identify candidate parent directories.
2. Apply the directory-resolution rules above. If uncertain, show known files
   and request staff confirmation; do not silently scan or import from a guess.
3. List the permitted contents of each resolved/confirmed directory **by path**,
   consuming all result pages. Listing supplies File IDs, names, paths and sizes.
   Preserve customer/staff visibility and report hiding; no blanket recursion into
   `_reports/` or unreleased output is authorized. Ignore folder entries as records.
4. Upsert matching File IDs and register newly discovered files only within the
   confirmed application scope. Refresh paths/sizes/current display names without
   overwriting original names. A changed path never changes `application_id`.
5. For an indexed file absent from a complete listing, look it up by File ID.
   Distinguish a move, a scope conflict and an unavailable file. API errors or
   partial listings are not proof of deletion. Report discrepancies to staff;
   do not expose unresolved/out-of-scope files to customers or delete their rows.
6. Preview/download uses File ID with current application, office/storage and
   report-release checks. Cached metadata or a staff-supplied ID cannot bypass them.

Synchronization is on demand. Failed refreshes must not be presented as an empty
folder or fresh data. No cron job, Dropbox webhook or background scan is part of
this phase. Ordinary moves/renames retain File ID while the connection has access;
copies or delete-and-recreate operations must not be assumed to retain it. A move
between independent storage accounts needs explicit connection/File ID reconciliation.

### Existing registry and migration boundary

The current `evaluation.document_locations` table and its `(application_id, kind)`
key remain documented in the current-system section above. They are **not part of
the target model**, but this planning update does not delete the table or change
any callers. Before an authorized cutover, reconcile legacy application identities
and historical write/read/archive paths, list their authorized files and capture
File IDs. Keep historical readers working until that reconciliation is verified.
Preserve upload recovery, AI input versions and controlled report release; do not
discard workflow metadata merely because the shared file index omits it.

Provider references checked November 6, 2026:
[File access and identifiers](https://docs.dropboxapi.com/dropbox-api/docs/file-access),
[change detection](https://docs.dropboxapi.com/dropbox-api/docs/detecting-changes),
[performance](https://docs.dropboxapi.com/dropbox-api/docs/performance).

## Serverless and access boundaries

Node route handlers proxy Dropbox requests. Browser bundles never receive
Dropbox credentials or raw upload session IDs. Upload context is authenticated
and encrypted with AES-GCM and expires with the two-hour access token. A key is
derived from each existing Dropbox app secret; no additional API key or service
is required. Upload progress does not depend on process-local maps. Only OAuth
refresh results are cached as an optimization.

The optional standalone documents access endpoint matches an existing UUID and contact email against
`fce_applications`, or `aet_core_applications` with purpose
`degree-equivalency`. It reads only the fields needed to derive the original
folder. It does not create or update business application records; document
operations can initialize the private location registry described above. This retains the
legacy application-ID access model with an additional email match for that
standalone form. The status endpoint deliberately accepts the UUID alone,
matching the old status-link flow requested by the owner. Neither is a login
or proof of mailbox ownership. Treat status links and application IDs as access
keys. The existing customer status response retains its authorized customer
fields; document access adds only an encrypted token and upload eligibility.
It does not expose database or Dropbox credentials.
Tokens stay in page memory, not URLs or browser storage; the legacy application
ID remains in the status URL for reloads and language switching.

Status/documents pages set no-referrer, private/no-store and noindex headers.
Next development overrides the page cache header to no-cache/must-revalidate;
API responses explicitly remain no-store.
Fresh visits do not load Google Analytics. Public-page analytics initialization
removes `applicationId` from its page URL and referrer (preserving campaign
parameters); the analytics opt-out flag is set while
on either private page. Do not add application IDs to analytics events.

Mutations require same-origin requests. Folder/account selection comes from
the server lookup, not browser-supplied office or name fields. Missing account
configuration fails closed without falling back to the other account.
Names, sizes, extensions, declared MIME, file signatures, chunk indexes and
byte counts are checked. Header checks are not malware scanning.

Append retries use Dropbox's acknowledged offset and verify the full Dropbox
content hash at finish. A mismatch is reported for office review and skips the
LA archive. It does not automatically delete the committed file: Dropbox may
return an already-existing identical file, and a client-supplied hash must not
be able to erase that file. The UI asks the applicant not to upload it again
until the office has checked it.
Only appends retry automatically; commits do not, because a lost response
could have saved a file. An uncertain commit prompts the applicant to refresh
the list before retrying. Cancellation closes an uncommitted session; the UI
disables cancellation while committing. Keep the page open: refresh/reload
resumption is not implemented.

## Scope relative to the old portal

The module is integrated into dev's existing application/status flow; it does
not replace dev's intake, payments, staff CRM, or pre-evaluation pipeline.
`/documents` remains an optional legacy UUID/email lookup. The compatibility
`/api/application-status` endpoint reads legacy records; the main status page
continues to use `/api/customer-status` and its explicit source selection.
The existing CRM Documents tab reads files through a staff-authenticated endpoint
that rechecks the selected application's office access on each request. Live and
intake records use the same folder resolver as Status. File links open Dropbox
preview, which requires the employee's Dropbox account. The server diploma reader
remains available for pre-evaluation consumers. Customer download/delete were TODOs in the source
and remain excluded. Existing API URLs are retained for upload/chunks/listing,
but their request contracts now require an application access token.

## Configuration and release

Copy both sets of the eight `DROPBOX_AET_App*` values from the existing
application environment into server-only hosting environment variables.
Use the original namespaces and access scopes. Also supply the existing
application project's URL and anon key for the optional legacy standalone lookup under
`AET_APPLICATIONS_SUPABASE_URL` and `AET_APPLICATIONS_SUPABASE_ANON_KEY`.
Dropbox calls do not need a Supabase service-role key. Location resolution uses
the existing restricted server database connection. Apply
`supabase/migrations/20261020230256_application_document_locations.sql` before
running this version. For the current private preview (or the configured local
pilot), run:

```sh
node --env-file=.env.local --import tsx scripts/dropbox/migrate-locations.mts
```

The script checks the configured target, maps the preview schema and verifies
RLS/browser-role denial. It was applied only to the private preview schema in this
run; it does not migrate customer data or change legacy business tables.

Set `DROPBOX_DOCUMENTS_ENABLED=true` only when configured. This flag now also gates
file upload/download in the older pilots; their payment, email-worker and AI
external-service guards are unchanged. Keep `DROPBOX_LEGACY_PILOT_ROOT` configured for
historical pilot-path compatibility. `.env.local` is ignored; Git does not publish
its values.

Each chunk request is roughly 4 MiB plus small JSON overhead. The server limits
it to 4 MiB + 32 KiB and ordinary multipart uploads to 3 MiB + 64 KiB.
Upload handlers declare a 60-second duration; Dropbox calls time out after
25 seconds and token refresh after 15 seconds. Verify the actual hosting
platform's body/time limits and both office accounts after deployment.
Restart a locally managed server after environment changes.

## Verification

### Unified paths — October 20, 2026

The current dev code passed 30 real integration assertions against synthetic
records/files: FCE and pre-evaluation uploads, byte-for-byte reads, historical
email/pilot paths, chunked pre-evaluation upload, repeat-application isolation,
cross-application read/cursor rejection, concurrent initialization, stable paths
across name/office changes, pilot metadata/retry deduplication, and report hiding.
Only generated fixtures were cleaned up, using recoverable Dropbox deletion.
No customer file was changed; no email, payment or AI call was made.

```sh
DROPBOX_LIVE_VERIFY=1 node --env-file=.env.local --import ./scripts/register-server-only.mjs --import tsx scripts/dropbox/verify-locations.mts
```

This opt-in script requires the isolated cloud-preview database and a localhost
server. It creates uniquely identified synthetic folders, refuses to overwrite
existing fixture paths, and cleans up its own records/files.

The main Dropbox app passed actual uploads/downloads. The East app passed upload
and listing, but download returned a provider error for missing
`files.content.read`. Boston/New York download acceptance remains open until that
app has the scope and its authorization is renewed as required. No OAuth settings
were changed by this work.

The existing 3022 server also passed an in-app-browser Status upload, file-list
refresh and reload at 1280px and 390px. The uploaded bytes were verified through
`readDocument`, then the fixture was removed. Screenshots:
`output/playwright/dropbox-path-desktop.png` and
`output/playwright/dropbox-path-mobile.png`. TypeScript, 128 focused tests and
`node scripts/check-dropbox.cjs` passed. No build or deployment was run.

### Earlier module acceptance

`node scripts/check-dropbox.cjs` performs offline regression checks without
network access or local credentials. It covers account isolation, token
tampering/expiry, path/type/size validation, chunk order, lost-response replay,
cross-instance continuation, final hashes, cancellation offsets, pagination,
LA copies, application matching and HTTP boundaries.

Live synthetic testing on October 20, 2026 exercised both existing accounts,
regular uploads and listings, different-content duplicate renaming, LA copies,
three-chunk uploads and a repeated first chunk. The downloaded large file's
hash matched its source. All created test folders were removed through
Dropbox's recoverable delete API. No customer file was modified.

The initial module checks above ran before the worktree correction. The module
now lives in `aet-website-2026-dev` and the existing port 3022 is the verification
target. The main checkout was restored. Offline checks additionally verify
legacy folder parity, signed application binding, LA archive copies and status
capability derivation. See `status.md` for the transfer's actual browser evidence.
Subsequent October 20 hosted acceptance recorded live San Francisco document
reads and isolated Miami small/chunked uploads, reload persistence and CRM reads
at `58da862`. The later count/size fixes were verified locally, so recheck those
on the deployed dev commit. Hosted checks across both accounts and failure paths,
and real-applicant production acceptance, remain release tasks. See the current
[checklist](migration-checklist.md) and [progress analysis](status.md#module-progress).

## Pre-evaluation GPT reader — October 20, 2026

The independent AI worker reads original PDF/JPG/PNG revisions from the same saved
application locations. It combines shared uploads, pilot per-file metadata and
permitted historical paths; newer applications still cannot inherit another
application's historical email folder. Shared pre-evaluation uploads are indexed
in the pilot file list. FCE storage and processing remain unchanged.

Upload batches pause analysis until confirmed complete; missing or failed files
produce a visible failure instead of silently dropping evidence. The server passes
file bytes to OpenAI Responses, not a Dropbox URL. There is no OCR step or public
sharing link. See [setup, limits and acceptance](pre-evaluation-local.md#direct-gpt-analysis--october-20-2026).
