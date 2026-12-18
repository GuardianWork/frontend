# Shared JD analysis by revision

Recruiter and Staff panels read the saved revision when it opens or its version changes.

```http
GET /api/jobs/{jobId}/revisions/{revisionId}/scans/latest?expectedRevisionVersion=2
Authorization: Bearer <token>
```

A null result leaves the analysis action available. While the page is visible,
the panel checks again every ten seconds until a scan appears. Returning to a
hidden tab also refreshes an empty panel. QUEUED and RUNNING results discovered
through GET are followed with GET every two seconds. Opening a JD never starts
a new scan. The public view continues to read only published analysis.

An explicit analysis request uses the shared endpoint below.

```http
POST /api/jobs/{jobId}/revisions/{revisionId}/scans
Authorization: Bearer <token>
Content-Type: application/json

{"expectedRevisionVersion": 2}
```

The frontend uses the shared revision scan response from the backend. It reads
`mode` and `asOfDate` from the scan object. The nested `report` contains
`schemaVersion`, `outcome`, `findings`, and `warnings`.

The selected JD supplies jobId, revisionId and revisionVersion. Opening a page or
editing content does not request analysis. Users must save local edits first;
analysis always targets the displayed saved revision. Recruiters can also request
analysis of a retained revision when there is no editable working revision.
Staff requests analysis explicitly from the revision detail.

The backend must return the existing state/result for the same content, including
FAILED, without creating a fresh attempt. The frontend discards scan identifiers
from responses and never stores or uses them. For explicit requests, QUEUED/RUNNING schedule the same POST
after two seconds, with the original revision identity and unchanged request body.
COMPLETED and FAILED stop polling. Rechecking a failure is labeled as checking its
status, and the UI explains that the same revision returns the retained failure.

All HTTP failures stop polling. HTTP 400 asks users to check request parameters;
401 uses existing authentication recovery and asks for login if recovery fails;
403/404 explain that the JD cannot be accessed; 409 discards analysis and reloads
the JD and locking version without automatically starting another analysis;
503 explains temporary unavailability. Network and malformed-response failures
also stop polling. Changing JD/revision/version or unmounting aborts pending scan
requests and timers, and late responses are ignored.

COMPLETED exposes analysisText and report in keyboard-operable disclosures. Stub,
outdated and report warnings remain visible in the report; the disclosure summary
also labels stub/outdated results. Findings and quotations render as React text,
never executable HTML. Inline current-JD findings require completed, non-stub,
non-outdated evidence requested for the current displayed revision version. The
response's retained association version can predate a lifecycle-only version bump
when the backend determines that the content is identical.

Candidate public `aiAnalysis` remains the existing read-only publication projection;
it does not use private Company/Staff scan routes. This change does not add a
candidate scan action or change backend authorization, moderation or publication.

Verification: service contract tests in `src/services/jobScans.test.mjs`, and
desktop Recruiter/Staff regressions in `tests/ui/job-publishing.spec.ts` and
`tests/ui/staff-job-detail.spec.ts`.
