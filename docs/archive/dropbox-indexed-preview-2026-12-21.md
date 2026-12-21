# Dropbox document verification, December 21, 2026

## Scope

The final [Vercel Preview](https://aet-website-2026-icdoe0m8l-meiyutechs-projects.vercel.app)
was built from the published `9d5f296` baseline plus the Dropbox runtime
changes. This excluded parallel local CRM and payment work. Vercel reported
target Preview and status Ready before the main Preview alias was assigned.
There were no Production deployments, configuration changes or schema changes.

## Hosted checks

- Used an existing synthetic Miami formal application in CRM Test. A small
  PDF (897 bytes) and a 12 MiB PDF (four 3 MiB chunks) were uploaded to the
  Miami `WebsitesDev` directory during the first Preview pass. The application
  entered review. The two files remain for inspection.
- Customer Status and CRM Documents showed both names, sizes and times.
  Manual refresh on both pages succeeded. Initial and synchronized customer
  listings matched, with no folder paths in the response.
- Staff downloads completed for both files. A filename containing a space
  and a hash opened the Dropbox sign-in page with the correct encoded path.
  The browser had no signed-in Dropbox session, so rendering inside Dropbox
  remains unverified.
- After the final deployment, repeated both page refreshes and compared the
  indexed and synchronized API listings. An unauthenticated CRM sync returned
  HTTP 401. A second synthetic completed application returned its published
  PDF with HTTP 200.

## Dropbox request counts

An offline comparison ran the upload and listing code from `9d5f296` and the
isolated Preview snapshot against the same synthetic Dropbox and database
responses. Each run started with N indexed inputs in one Miami folder. All
files were visible on one page. The upload added a unique 12 MiB PDF in four
3 MiB chunks. Counts exclude OAuth, retries, archive copies, SQL and browser
requests to AET. They measure Dropbox file operations only. No page-load or
transfer latency benchmark was performed.

| Existing inputs | Open Status, old → new | Manual refresh, old → new | Upload only, old → new | Upload including automatic list reload, old → new | Reduction including reload |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 0 | 1 → 0 | 1 → 1 | 7 → 6 | 9 → 6 | 33% |
| 1 | 2 → 0 | 2 → 1 | 14 → 8 | 17 → 8 | 53% |
| 2 | 3 → 0 | 3 → 1 | 21 → 10 | 25 → 10 | 60% |
| 10 | 11 → 0 | 11 → 1 | 77 → 26 | 89 → 26 | 71% |

Both versions made six upload calls (one start, four appends and one finish).
Previously those six steps each looked up N saved IDs. After commit, archive
resolution looked up N + 1 IDs and the automatic reload looked up N + 1 IDs
again plus one folder listing. The total was `8N + 9`. The new flow resolves
N IDs at start and finish only, for `2N + 6` calls including the reload.
The remaining two directory checks detect moves and prevent an account
switch during the upload. A moved file or an additional folder page can
require extra calls during a manual sync.

The old standard CRM drawer requested preview metadata for every supporting
file. The new drawer makes zero Dropbox calls on open. A filename click
requests metadata for that file, and returning to the formal Documents tab
can trigger one reconciliation. An indexed CRM download uses one Dropbox
download call instead of a metadata lookup followed by a download.

## Local checks

- TypeScript passed both in the working checkout and in the isolated Preview
  runtime snapshot. The Dropbox transport script passed. It counted one
  storage resolution at session creation and one at finish, with no extra
  resolutions for appends, a repeated chunk, cancellation or LA archive copying.
  These counts measure the resolver, not total Dropbox network requests.
- All 127 tests across 13 files passed on the isolated branch, including
  disposable PostgreSQL integration tests and provider doubles. The earlier
  run on local main passed 128 tests, including a separate CRM status case.
  Coverage included office authorization, the
  historical folder route, cursor isolation, incomplete scans, moved files,
  unchanged uploads, download identity and published revision checks.
- In the in-app browser, local 720 px and 390 px panels used synthetic
  responses. Returning from a filename click triggered one reconciliation
  and displayed a renamed file. Further visibility events triggered no extra
  requests. Manual customer refresh updated each panel. No external file
  moves or renames were performed during hosted verification.
