# Security model

Who may do what, what leaves the house, and what an upload or a link has to
pass. Each rule below names the test that holds it; where the two disagree,
the test is right and this page is out of date.

## Three tiers

| Tier | Who | What |
|---|---|---|
| Open | every signed-in user | read everything; complete, skip, reset, snooze and postpone a task |
| Write | admins, and operators **when delegation is on** | create, edit, delete, pause and archive objects, tasks, groups and documents; every spare-part booking |
| Admin | Home Assistant admins | global settings, the vacation, imports, exports, the operator list |

- Delegation (`operator_write_enabled`) is **off** by default. With it off,
  the operator list grants read access to the panel and nothing else.
- The switch and the list live in the global settings, which only an admin
  may change. Write access cannot be granted to oneself.
- The rule is one function, `helpers/permissions.py`: `require_write` for
  WebSocket commands, `service_tier` for services. A service is held to the
  tier of the WebSocket command that does the same thing.
- An automation calls a service without a user and is not held to a tier:
  whoever may write an automation is an admin already.

Held by `tests/test_ws_permission_matrix.py` (every command with its tier;
a new command fails until it is listed) and `tests/test_curated_services.py`
(every service against its command's tier, for an admin, an operator with
and without delegation, a plain user and no user).

## HTTP views

| View | Access |
|---|---|
| Document upload | Write tier. Everyone else may send one thing: a completion photo (an image by its first bytes, tagged `photo` and nothing else), because completing is open to them |
| Document, excerpt | A signed-in user or a signed address |
| Documents archive (ZIP) | Admins |
| Print page | A signed address: whoever has it reads the page, for five minutes; anything else is a 404 that does not say why |
| App pairing | No sign-in: the pairing code is the credential (made by a signed-in user, two minutes, single use). A refused exchange counts as a failed login, so Home Assistant's IP ban applies to guessing |

## Uploads

- **What a file is, its first bytes say** (`helpers/file_kind.py`), not the
  type its sender names. A JPEG named `.png` is stored as a JPEG; a web page
  named `.pdf` is stored as a plain download and refused as a photo.
- Only a PDF and the raster image types are shown in the browser. Everything
  else (a web page, an SVG, an unknown type) is sent as a download, so an
  upload cannot run as script on Home Assistant's origin; `nosniff` is set on
  every answer.
- A blob is stored under the hash of its content; a path is never built from
  a name a user sent.
- A file's size and the number of documents per object are capped, and the
  caps hold on every way in: the upload, the import of a backup and the
  restore of a ZIP (which has a budget of its own for what it unpacks to).
- Reading a PDF's text has a budget that is checked before the read, so a
  small file that unpacks to a large one is not read.

Held by `tests/test_upload_content_check.py`,
`tests/test_review_2026_12_06_upload.py`, `tests/test_pdf_reading_budget.py`
and the document tests.

## Links

A stored link (`documentation_url`, a part's product page, a shop's search
address) reaches automations and notifications as well as the panel, so it
is checked where it is stored, on every way in (`helpers/url_safety.py`).
Any scheme is allowed, so a link can open an app, except the ones that run
code in the page, open local files or browser internals, or start a known
abused Windows handler. The panel carries the same list
(`frontend-src/helpers/url.ts`); a test pins the two.

## Diagnostics

A diagnostics download is made to be attached to a public issue. Every field
the integration stores is on one of two lists: redacted, or decided to be
safe. A new field fails `tests/test_diagnostics_redaction_completeness.py`
until somebody decides.

- **Private:** what a person typed (names, notes, texts, addresses), what
  names a person (user ids), and what is derived from those.
- **Safe:** ids the integration made up, entity and area ids, numbers, dates,
  switches and values from a fixed list.

## What the user wrote, run as code

- **Notification texts and extra data** are templates the admin writes in the
  settings (admin tier).
- **Completion actions** call a service a writer picked. They run as
  the user who configured them, with that person's rights in Home Assistant;
  setting them needs the write tier.
- **Template rules** (a sensor rule of type template) are run by Home
  Assistant's template engine: only administrators can set one.

## Not covered here

Home Assistant's own sign-in, its IP ban and its reverse-proxy settings are
the instance's. The integration adds no sign-in of its own apart from the
pairing code above.
