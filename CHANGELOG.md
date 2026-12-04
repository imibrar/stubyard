# Changelog

All notable changes to stubyard. Versions before 0.11.0 were released under the name **devhub**; the rename kept
`DEVHUB_*` environment variables, the `devhub-data` volume and the `devhub` network working.
Each release lists its database migrations, which run automatically at start.

## 0.19.0 — 2026-11-26

### Added
- Run expectations and verdict: a test run can declare what the test should cause, and stubyard answers with one verdict (`pass`, `fail` or `pending`) with a message and evidence links per item. Item kinds `message`, `payment`, `webhook`, `provider_call`, `traffic` and `lint`, each with selector fields, a `count` (exact number, `{min, max}`, or none), an `each` selector every match must meet, `severity: "warn"` and `since`. Seven default checks look for anything unexpected (failed provider calls, callbacks the app rejected, lint errors, duplicate, unassigned and failed messages, queued work); `defaults: false` or `{"<name>": false}` turns them off. An item that names a failure takes its matches out of the default checks. At most 50 items per run; unknown fields are refused with `400` and the path of each problem. AGENT_GUIDE §N.7.
- Verdict API: `POST /api/projects/<p>/runs` and `PATCH …/runs/<run>` take `expectations`; `GET` / `PUT …/runs/<run>/expectations` (`?append=1` adds items); `GET …/runs/<run>/verdict` (live on an active run, frozen at stop; `?settle=<seconds>` waits up to 60 s for queued work, `?assert=1` answers `422` unless it passed, `?format=junit`); `POST …/verdict` evaluates other expectations ad hoc without saving them. The run view has `expectations: {items}` and the frozen `verdict`.
- JUnit: `GET …/runs/<run>/report.junit.xml` (alias `…/junit`, `?download=1`), one test case per verdict item, for CI test reports. `POST …/stop` returns `verdictUrl` and `junitUrl`. CI.md §5 has the CI gate and a GitHub Actions example.
- MCP tools `check_run` (verdict with evidence, ad-hoc `expectations`, `wait_seconds`, `junit`) and `set_run_expectations` (`items`, `defaults`, `append`); `start_run` takes `expectations` and `stop_run` takes `settle_seconds`.
- `@stubyard/client/runs`: `startRun({expectations})`; run handle `expectations()`, `setExpectations()`, `verdict()`, `assertPass()` (throws with every failed or pending item), `junit()` and `stop({settleSeconds})`; `getRunVerdict`, `assertRunPass`, and `stopRun({settleSeconds})`.
- Dashboard: a Verdict column in the Test runs list, and a Verdict panel on a run (checks with evidence chips, Check now, Download JUnit, an Expectations JSON editor while the run is active). The HTML run report has a Verdict section.
- Walkthroughs: finishing with `run` (REST `POST …/walkthroughs/:id/finish`, MCP `finish_walkthrough`) stores that run's verdict as `runCheck`, shown in the walkthrough drawer and summary. Over MCP, without an explicit verdict, a failing run verdict makes the walkthrough `fail`.
- **Database migration 32**: `runs.expectations` and `walkthroughs.run_check`.
- OpenAPI contracts: import an OpenAPI 3.0 or 3.1 spec (JSON or YAML; paste, file or URL) and stubyard creates one API mock per operation under `/mock/<p>/api<prefix>`, with a scenario per response code and example bodies (declared examples first, else generated from the schema). Requests to those mocks are checked against the spec: path, query, header and cookie parameters, content type, JSON / form / multipart bodies, undeclared parameters and fields (opt-in), readOnly and deprecated use, missing credentials. 15 checks (`contract.*`); results are stored on the traffic log entry with the issue, a JSON pointer and the offending value (credentials never shown, card numbers masked). Mode per spec: `report` (default), `strict` (answers `400`, or `401` for missing credentials, with the issues instead of the mock; outcome `invalid`) or `off`; the header `X-Hub-Contract: strict|report|off` overrides it for one request. AGENT_GUIDE §AH.
- Re-import (new text, the stored URL again, or the stored document) keeps mocks edited by hand unless `overwriteEdited`, and disables (or deletes, or keeps) mocks whose operation left the spec; `dryRun` previews an import or re-import. Deleting a spec keeps its mocks as hand-made mocks unless `?mocks=delete`. Mocks show `specId`, `specOperation` and `specEdited`.
- Your app's own API: a spec with role `app` checks your app's answers to stubyard's calls (webhook templates, payment webhooks, callbacks): declared status, body schema, required headers. A webhook template can name the spec and operation with `contract: {spec, operation?}`; otherwise an app spec is matched by method and URL path.
- Provider contracts for the built-in fakes: `config.contract: "report" | "strict"` (default `off`; `true` = strict, `contractMode` is an alias) on Stripe (`stripe-checkout`), PayPal, Moyasar, Twilio and Twilio WhatsApp instances checks the app's requests against curated rules of the real API. Strict mode answers the provider's own error: Stripe `invalid_request_error` (`parameter_unknown`, `parameter_missing`, `parameter_invalid_integer`), PayPal `INVALID_REQUEST` with `details`, Moyasar `Validation Failed` with `errors` per field, Twilio `{code, message, more_info, status}` (21604, 21211, 21602 and others; Verify 20001 / 60200).
- Contracts API under `/api/projects/<p>/contracts`: `specs` (list, import, get with operations, `?document=1`, `?download=1`, patch, re-import, delete), `check` (validate a sample request or response, nothing logged), `issues` (counts per check and per spec, newest violations with log ids; `?run=`, `level`, `spec`, `subject`, `since`, `until`, `limit`) and `checks` (the catalog). `GET /api/logs?contract=checked|issues|error|warn`. Event `contracts.changed`.
- URL import fetches from inside stubyard with SSRF limits instead of the outbound allowlist: http(s) only, link-local and cloud metadata addresses always refused (checked on every redirect and at connect time), 10 MB, 15 s, 3 redirects. `STUBYARD_SPEC_FETCH=public` also refuses loopback and private addresses; `STUBYARD_SPEC_FETCH=0` turns URL import off.
- MCP tools `import_openapi`, `list_api_specs`, `get_api_spec`, `set_contract_mode`, `reimport_openapi`, `delete_api_spec`, `check_contract` and `get_contract_issues`; `get_traffic` takes `contract`.
- `@stubyard/client/contracts`: `importOpenApi`, `listApiSpecs`, `getApiSpec`, `updateApiSpec`, `reimportOpenApi`, `deleteApiSpec`, `checkContract`, `contractIssues`, `contractLogs`, and `expectNoContractIssues` (throws listing up to 10 violations with their log ids).
- Run verdicts: expectation kind `contract` (`spec`, `subject`, `check`, `minLevel`; the count defaults to none) and the default check `contractErrors`, listed only when the project has a spec that is not off or the run has contract-checked traffic. The run report has a `contract` block (`checked`, `withIssues`, `error`, `warn`) when the run had checked traffic.
- Dashboard: an **API specs** tab on the Mocks page (import with a dry run, spec rows with base URL, mode and issues in the last 24 hours, spec detail with operations, settings, download, re-import and delete, a "Check a request" form, recent contract issues), spec chips and an "edited since import" badge on mocks, a Contract filter, row badge and drawer section in the traffic log, and a Contract picker and badge on webhook templates.
- Project export / import includes the specs (with their documents), the mocks' links to them and the templates' `contract`.
- **Database migration 33**: the `api_specs` table; `api_mocks.spec_id`, `spec_operation` and `spec_hash`; `webhook_templates.contract`; `traffic_logs.contract` and `contract_level`.
- E-invoicing: fake **ZATCA Fatoora** instances (Providers → E-invoicing (ZATCA)) under `/einvoice/<p>/<instance>/…`, also with the real `/e-invoicing/developer-portal|simulation|core` segment, which then sets the environment. The six gateway endpoints: `POST /compliance` (OTP + CSR → compliance CSID), `POST /compliance/invoices`, `POST /production/csids` (production CSID after the compliance checks of every invoice kind the CSR declares), `PATCH /production/csids` (renewal; the old CSID becomes `superseded`), `POST /invoices/reporting/single` and `POST /invoices/clearance/single`. ZATCA's answer shapes: `validationResults` with 200 / 202 / 400, `REPORTED` / `CLEARED`, duplicates (same hash accepted within 24 h) as 409 on reporting and 208 on clearance, 303 with clearance switched off, 401 for unknown or wrong CSIDs, 406 without `Accept-Version: V2`. Each instance has its own fake CA (`ca.pem`); a cleared invoice gets a new QR signed by it. AGENT_GUIDE §AI.
- E-invoicing checks: `checks: "basic"` (phase 1: XML, `uuid`, invoice hash, endpoint by invoice type) or `"full"` (default, phase 2: 113 ZATCA rule codes for structure, BR / BR-CO / BR-KSA / BR-DEC / BR-KSA-F rules, exact VAT arithmetic, the XAdES signature, SignedProperties and certificate digests, the certificate of the CSID, and QR tags 1–9). Findings go into `validationResults` with ZATCA codes and are stored as lint. Severities and messages are stubyard's (`verified` in the catalog marks the ones taken from ZATCA).
- E-invoicing chains: ICV / PIH per EGS unit (compliance and production scopes); `einv.pih-mismatch` names both invoices and the expected and received hashes; `einv.icv-gap`, `icv-repeat`, `icv-reset`, `first-pih-variant`. Rejected invoices advance the chain; duplicates, fault answers and retries of the chain head do not. `chainCheck: "lint" | "error" | "off"` (`error` rejects a wrong PIH or a repeated ICV with code `stubyard-chain`).
- E-invoicing integration lint (`einv.*`): hash computed the wrong way (names the method: minified, QR kept, no transforms, exclusive C14N, hex digest), wrong endpoint for the invoice type, compliance CSID used in production, unknown CSID, CSR template / curve / fields, missing `Accept-Version`, `Clearance-Status` on clearance, accepted invoice resubmitted, signature input and accepted signature variants.
- E-invoicing faults with `X-Hub-Scenario` or rules (matched by endpoint, document type, invoice number, seller VAT or CSID; run rules first; `times`): `warning[:CODE]`, `reject[:CODE]`, `duplicate`, `unauthorized`, `clearance_off`, `otp_invalid`, `otp_expired`, `not_compliant`, `renewal_not_compliant` (428), `too_large`, `rate_limited[:secs]`, `server_error`, `unavailable`, `gateway_timeout`, `timeout`, `slow:<ms>`, `none`.
- E-invoicing API under `/api/projects/<p>/einvoice`: instances (with `connect` snippets for curl, Node, Python, PHP, C# and SDK notes, dashboard OTPs valid 1 h, `ca.pem`), CSIDs (revoke, expire, compliance progress), invoices (filters, `wait`, XML and cleared XML), chains (reset), faults, `lint`, `validate` (dry run), `sample` (signed invoices from a demo EGS, valid or with 13 `break` options and the codes they cause) and `reset`. `GET /api/einvoice-reference` has the rule catalog, faults, lint checks and breaks. Event `einvoice.changed`.
- MCP tools `list_einvoice_instances`, `create_einvoice_instance`, `issue_einvoice_otp`, `list_einvoice_csids`, `list_einvoices`, `get_einvoice`, `wait_for_einvoice`, `einvoice_lint`, `validate_einvoice`, `einvoice_sample`, `set_einvoice_fault`, `clear_einvoice_faults`, `list_einvoice_chains`, `reset_einvoice_chain` and `reset_einvoices`.
- Dashboard: an **E-invoicing (ZATCA)** card in Providers (instances, URLs, Generate OTP, CA download, Connect, settings) and an **E-invoicing** page under Simulate with Invoices (drawer with validation results, lint, chain position, decoded QR, XML and cleared XML), Onboarding (steps, OTP, CSIDs with progress), Chains, Faults, Checks (lint, Validate XML, Sample invoice, rule catalog) and Connect tabs.
- E-invoicing in test runs, the clock and export: `/run/<key>/einvoice/…` and `X-Hub-Run` attribute invoices, CSIDs and fault rules to a run (deleted when the run is purged); the run report has an `einvoice` block (invoices by status, lint errors); the new clock feature `einvoice` shifts OTP and production CSID expiry, `BR-KSA-04` and the duplicate window. Project export has the instances and fault rules; with `?secrets=1` also the CA keys and the active production CSIDs (otherwise import makes a new CA and warns to onboard again). The traffic log redacts the Basic auth header and the CSID `secret` in answers. Retention deletes old invoices.
- **Database migration 35**: the `einvoice_instances`, `einvoice_csids`, `einvoice_chains`, `einvoices` and `einvoice_rules` tables.
- Nafath: fake **Nafath** instances, the Saudi national SSO (Providers → Nafath), under `/nafath/<p>/<instance>/…` on the real paths: `POST /api/v1/mfa/request` (`{nationalId, service}` → `{transId, random}`), `POST /api/v1/mfa/request/status`, `GET /api/v1/mfa/request/info` (`{status, transId, person}`) and `GET /api/v1/mfa/jwk`, also behind the `/nafath-sandbox` and `/stg` prefixes. Statuses `WAITING`, `COMPLETED`, `REJECTED` and `EXPIRED`; one WAITING transaction per national ID (`400-034-050`); a 200-second lifetime on the `auth` clock with lazy expiry; error bodies `{code, message, reference}` with `400-034-051`, `400-034-053`, `401-033-024`, 403, 429 and 503; unknown paths answer `404 No Mapping Rule matched`. Each instance has its own APP-ID (unique across stubyard), APP-KEY and RSA signing key. Lax mode (default) accepts wrong credentials and unknown national IDs (an unassigned request) with warnings in the traffic log; strict mode answers Nafath's errors. Behaviours the public sources do not settle are marked as assumptions in the guide. AGENT_GUIDE §AJ.
- Nafath decisions: each request has the right number and two decoys; the right one completes it, a wrong one rejects it (reason `wrong_number`), Reject rejects it. The person decides on a **Nafath** card and tab in the user's workspace, on the instance's Requests tab, in a prompt of the Chrome extension's walkthrough widget and side panel (for the walkthrough's actors, polling every 2 s), with MCP `approve_nafath` or the SDK. `config.autoDecision` (`approve`, `reject`, `wrong_number`, `expire`) decides by itself after `autoDelayMs`.
- Nafath callbacks: `{transId, requestId, status, token}` POSTed to `config.callbackUrl` on COMPLETED and REJECTED (EXPIRED with `callbackOnExpired`; `callbackFields: "compat"` adds `transactionId`), retried after 5 s, 30 s and 120 s, with resend. The token is an RS256 JWT (`aud` = APP-ID) with `nin` or `iqamaNumber`, Arabic and English names, nationality, date of birth, gender, ID expiry and `isMinor`, taken from the user's identity or derived from the name and ID. Key rotation keeps old keys in the JWK set unless `dropOld`. More config: `ttlSeconds`, `services`, `wrongNumberCooldownSeconds`, `statusLagMs`.
- Nafath faults (rules matched by instance, user, national ID or service; run rules first; `times`): `rejected[:<ms>]`, `approve[:<ms>]`, `expired`, `wrong_number`, `already_active`, `down`, `timeout`, `slow:<ms>`, `rate_limit`, `invalid_credentials`, `bad_signature`, `unknown_kid`, `no_callback`, `duplicate_callback`, `none`.
- Nafath host mode: with a hosts entry and the stubyard CA, requests to `nafath.api.elm.sa` and `rabet-nafath.api.elm.sa` reach the instance whose APP-ID header matches.
- Nafath API under `/api/projects/<p>/nafath`: overview with reference data, instances (CRUD, `connect` with `.env` and snippets for Node + jose, laravel-nafath, nafath-php and curl, `keys/rotate`), requests (filters, `wait` long poll, start one without the app, `choose`, `approve`, `reject`, `callback/resend`, delete), faults. Instance views leave out the APP-KEY; it is in the create and update answers and in `connect`, which needs `project.providers`. Requests carry `expiresInSeconds` (time left on the `auth` clock). Event `nafath.changed`. The setup guide (Connect your app) has a section per instance.
- MCP tools `list_nafath_requests`, `wait_for_nafath_request`, `approve_nafath`, `set_nafath_fault`, `reset_nafath` and `create_nafath_instance`.
- `@stubyard/client/nafath`: `listNafathInstances`, `createNafathInstance`, `listNafathRequests`, `getNafathRequest`, `waitForNafathRequest`, `approveNafathRequest`, `rejectNafathRequest`, `chooseNafathNumber`, `resendNafathCallback`, `listNafathFaults` and `addNafathFault`.
- Test users: `nationalId` (Saudi national ID `1…` or Iqama number `2…`, 10 digits with a Luhn check digit, unique in the project) and `identity` (attributes for the Nafath claims, a JSON object of up to 8 KB) on create, update, export and import. The user form has National ID / Iqama with Generate citizen / resident and a Nafath identity section.
- Nafath in test runs and maintenance: `/run/<key>/nafath/…` and `X-Hub-Run` attribute requests to a run (a run user's requests go to their run); run purge deletes the run's requests and fault rules. Project export has the instances and project fault rules; the APP-KEY and signing keys only with `?secrets=1` (import makes whichever is missing and the warning says which). The traffic log redacts the `APP-KEY` header. Retention deletes old requests; a project reset deletes all requests.
- **Database migration 34**: `test_users.national_id` (unique per project) and `test_users.identity`; the `nafath_instances`, `nafath_requests` and `nafath_rules` tables.
- Project modules: a project picks which feature areas it shows (Email, SMS, WhatsApp, Push, Login, 2FA, Nafath, Payments with a chosen set of gateways, E-invoicing, Storage, API mocks, Webhooks, LLM mocks, automation and AI tools). The New project dialog starts with Email + 2FA and has presets; Settings → Modules, a "n of 19 modules" button next to the project name, an Edit modules button on each project card and the command palette change them. Hidden modules are hidden in the dashboard only: their APIs keep working and no data is removed. Stored in `settings.modules` (`{on, gateways?}`; absent = everything); MCP `create_project` takes `modules`, `list_projects` shows them. AGENT_GUIDE §AK.
- Adaptive layout: a project with 10 or fewer pages gets one flat menu row instead of the grouped menu; the project home shows cards for its modules only (a focused column for 1–3 modules, two columns for 4–8, the full dashboard above that); the user page, Providers, Users and Connect show only what the project's modules use.
- `GET /api/projects` items have `providerCounts`; the overview's provider counts have `nafath`.

### Changed
- `POST …/runs/<run>/stop?settle=<seconds>` (MCP `stop_run settle_seconds`, SDK `stop({settleSeconds})`) waits up to 60 s for the run's queued work before it freezes the report; without it, queued work is cancelled as before. The run row's `stoppedAt` is now the same time as the frozen report's.
- A `contract` value other than `off`, `report`, `strict` or `true` in the `config` of a payment or messaging instance now answers `400`; it was stored as is before.
- Webhook JSON schemas: `format: "int32"` and `"int64"` on numbers are now range-checked (they were ignored), `pattern` is not applied to strings over 10 000 characters, and `$ref` resolves own properties only.
- New server dependency: `yaml` (YAML parser for OpenAPI specs).
- `GET …/time` lists the new clock feature `einvoice` in `features`; a project reset also deletes the e-invoicing invoices, chains and run CSIDs (rule hits back to 0); the project overview's provider counts have `einvoice`.
- New server dependency: `@xmldom/xmldom` (XML parser for e-invoices); new dev dependency: `xml-crypto` (an independent C14N cross-check in tests).
- Test users: `resolve()` (every API that takes a user reference) tries a 10-digit national ID before the phone lookup, so such a reference finds the user with that national ID first. Generated users get a national ID (staff are citizens; customers and plain users alternate citizen and resident), and creating a project's first Nafath instance gives existing users one.
- MCP `upsert_test_user` takes `national_id` and shows `nationalId` in its answer.
- Scheduled actions: new allowlisted actions `nafath.callback` and `nafath.decide` (callback retries and delayed Nafath decisions).
- `auth` clock offsets also shift fake Nafath (transaction expiry, decision time, token `iat` / `exp`); a project reset also deletes the Nafath requests (rule hits back to 0); the retention report has `nafathPurged`.

### Fixed

- The Payments page HTTPS warning checked the wrong port behind a Docker port mapping (page on 5500 checked 5943 instead of the published HTTPS port); `/api/system` now includes `hostPorts`.
- Push instance URLs returned through MCP (calls made inside the server) showed `http://localhost:80`; they now use `STUBYARD_PUBLIC_URL` or the published host port, like the dashboard.
- Signing certificates for login providers, Nafath and the PayPal webhook cert had a random serial that, about 1 in 512 times, was encoded with a redundant leading zero byte; OpenSSL 3 rejected such a certificate (`illegal padding`). New keys always get a valid serial; a key created before with a bad serial keeps failing until it is rotated.

## 0.18.1 — 2026-11-26

### Changed
- Dashboard: Providers → Payments now works like the other provider categories. The provider tab bar stays, Providers stays highlighted, and a link leads to the Payments section. It used to switch the whole page to the Payments section. Payments → Gateways shows the same gateway list and detail inside the Payments page, at `/p/<project>/payments?tab=gateways` (`&gateway=<instance>` selects one). Old `/p/<project>/providers/payments` links still open, in the Providers view.
- The `email` format in webhook JSON schemas and the Twilio Verify `To` check now reject values longer than 320 characters, the SMTP limit for an address.

### Fixed
- Security scan (CodeQL) fixes. Behaviour is unchanged unless noted:
  - Regexes that could slow the server on crafted input were rewritten as linear code with the same results: email HTML to text, finding links and addresses in messages, auto-reply `{{placeholders}}`, the List-Unsubscribe check, and trailing-slash trimming in URLs and paths.
  - A webhook schema with `format: "__proto__"` (or another built-in object key) gave a 500; such formats are now ignored like any unknown format.
  - Email HTML text: `&amp;lt;` became `<` instead of `&lt;`.
  - The Chrome extension found the wrong label for a field whose id or name contains a backslash.
  - Random ids use `crypto.randomInt`, which removes a small bias.
  - The agent guide is served with `X-Content-Type-Options: nosniff`.
- Meta WhatsApp templates get 15-digit ids. 16-digit ids above 2^53 were rounded in the numeric `message_template_id` of status webhooks, so the webhook could name a different template.
- No migration.

## 0.18.0 — 2026-11-26

### Added
- Saudi / GCC SMS presets: `unifonic`, `taqnyat`, `msegat`, `4jawaly` and `oursms`. Each answers on the vendor's real path with its own success and error bodies (auth, sender not approved, balance exhausted, invalid number), matches Saudi numbers in any spelling (`9665…`, `05…`), counts Arabic as UCS-2 segments and sends delivery reports in the vendor's format where it has them (Unifonic, Taqnyat, 4Jawaly). Balance and sender-name endpoints (Taqnyat, Msegat `Credits.php`, 4Jawaly packages, OurSMS credits). `config.balance` and `config.approvedSenders` force the balance and sender errors; a `reject` rule with errorCode `sender`, `balance`, `auth` or `number` returns that vendor error. Research notes: `docs/plans/research-sms-gcc.md`.
- Global SMS presets: `infobip` (SMS API v3 `/sms/3/messages`, also v2 `/sms/2/text/advanced`), `plivo` (Message API), `sinch` (SMS REST batches), `telnyx` (Messaging API v2) and `sns` (Amazon SNS Publish to a phone number, AWS query protocol with XML answers). Each answers with the vendor's own success and error bodies (auth, sender, balance, invalid number; `down` → 503 and `rate_limit` → 429 in the vendor envelope) and sends delivery reports in its format: Infobip `{results:[…]}`, Plivo form callbacks signed with `X-Plivo-Signature-V2`, Sinch recipient / summary reports when the batch asks for them, Telnyx `message.sent` / `message.finalized` signed with a per-instance Ed25519 key (public key for `TELNYX_PUBLIC_KEY` on the Connect tab). SNS sends none, like SNS. Connect snippets show each SDK's base-URL override. Research notes: `docs/plans/research-sms-global.md`.
- MCP setup tools, so an agent can set up a project without curl: `add_authenticator` (TOTP key for a test user from a base32 secret or an `otpauth://` link; returns the current code; the same label on the same user is replaced), `list_payment_gateways` (gateway presets with their config fields, plus the project's payment instances and their env vars), `create_payment_instance` (returns the instance and its `connect.env`) and `create_webhook_endpoint` (returns the endpoint and its URL, also from containers).
- `GET /api/client.tgz`: the hub serves `@stubyard/client` as an npm tarball built from the same source (`npm i -D http://localhost:4000/api/client.tgz`). The Docker image builds and packs it at `/app/client/stubyard-client.tgz`; a dev server answers 404 with the build commands, and `STUBYARD_CLIENT_TGZ` points at another file. Public like `/api/ca.crt` (npm sends no token for a tarball URL).
- Storyboards: `capture.secret: true` marks a captured var as secret. Vars whose name matches `secret|password|token|otp_?key`, or whose value is an `otpauth://` URI or a base32 TOTP key, are treated as secret too. Secret vars are listed in the walkthrough view's `secretVars`, masked (`***`) in the summary JSON and HTML, and shown as dots (with a show toggle) in the dashboard Vars panel and step data. Steps still get the raw value.
- Email API presets `resend`, `postmark`, `brevo`, `mailjet` and `mandrill` (Mailchimp Transactional). Each answers on the vendor's real paths (Resend `/emails` and `/emails/batch`; Postmark `/email`, batch and template sends; Brevo `/v3/smtp/email` with `messageVersions`; Mailjet `/v3.1/send`; Mandrill `/api/1.x/messages/send[.json]` and `send-template`) with the vendor's success and error bodies, puts every email in the test user's inbox like SendGrid (OTP and link extraction, attachments), maps scenario rules to the vendor's errors (Postmark 406 inactive recipient, Mandrill per-recipient `rejected`) and sends event webhooks in the vendor's format: Resend signed with Svix headers, Mandrill `mandrill_events` with `X-Mandrill-Signature`, Postmark / Brevo / Mailjet with Basic auth taken from the webhook URL (Brevo also a bearer token). The setup guide shows how to point each official SDK at stubyard. Research notes: `docs/plans/research-email-apis.md`.
- Storyboard validation warning `email_after_check`: an email step directly after a `check` step with no `since`.
- WhatsApp BSP presets: `360dialog` (Cloud API on `/messages` with a `D360-API-KEY` header, Meta-format webhooks; it was only a note on the Meta preset before), `infobip-whatsapp` (`/whatsapp/1/message/…` text, media, buttons, lists and templates, `App` key auth, `{results:[…]}` delivery, seen and inbound reports), `gupshup` (form-encoded `/wa/api/v1/msg` and `/template/msg`, `apikey` header, v2 `message-event` / `message` / `template-event` callbacks) and `unifonic-whatsapp` (Conversations API `/v1/messages`, `PublicId` + `Secret`; the SMS preset is unchanged). All follow the 24-hour window and read-receipt options; button and list replies arrive in each vendor's format. Research notes: `docs/plans/research-whatsapp-bsps.md`.
- WhatsApp message templates: the app creates templates through the vendor API (Meta `/<waba-id>/message_templates`, 360dialog, Infobip, Gupshup) or the dashboard (WhatsApp instance → Settings → Templates). They start `PENDING`; approve, reject, pause or change the quality rating in the dashboard or with `PATCH /api/projects/<p>/providers/<instance>/templates/<id>`, and stubyard sends `message_template_status_update` / `message_template_quality_update` (Meta, 360dialog) or `template-event` (Gupshup) webhooks. Sending a template that is not approved fails like the vendor: Meta `132001`, paused `132015`, disabled `132016`. Instance options `templateReview` (`approve` / `reject` automatically), `templateRejectPattern` and `enforceTemplates`. MCP tools `list_wa_templates`, `create_wa_template` and `set_wa_template_status`; templates are included in project export / import.
- **Database migration 31**: the `wa_templates` table.
- Agent-run storyboards: an agent runs a storyboard itself in its own browser (Playwright MCP, Claude in Chrome, a script) and reports each step; stubyard has no browser of its own. `POST /api/projects/<p>/walkthroughs` takes `executor: "agent"` and `runner: {name, version?}` (kept in the run's snapshot; no migration); views and briefs carry `executor` and `runner`; `GET …/walkthroughs?executor=human|agent` filters. New MCP tools `start_walkthrough` (actors with passwords, first step resolved), `resolve_step` (adds a `todo` line, the current TOTP code, and for email steps waits for the message and returns its code and the link to open), `report_step` (status `done` / `failed` / `skipped`, note, data, captured value, screenshot; returns the next step resolved) and `finish_walkthrough` (default verdict from the step results). An agent finish sets the verdict only (`signoff.verdictBy: "agent"`, `signedOffBy` null; `signedOffBy` is refused); a person signs it off later with `POST …/walkthroughs/:id/signoff` or the dashboard's Sign off button. Dashboard: an agent badge with the runner name, a Human / Agent filter in Walkthroughs. The extension leaves agent runs out of its list. `@stubyard/client/walkthroughs`: `startAgentWalkthrough`, `reportStep`, `signOffWalkthrough`, `listWalkthroughs({executor})`. Storyboard guide topic `agent-run`; AGENT_GUIDE §AF.11 and the AGENTS snippet have the recipe.
- Storyboard → Playwright test: `GET /api/projects/<p>/storyboards/<slug>/export?format=playwright` returns a TypeScript Playwright spec (`<slug>.spec.ts`) that runs the storyboard as an agent walkthrough with `@stubyard/client` (runner `playwright-export`): per step it resolves the step on the hub at run time (data sets, fresh users, vars, TOTP and email codes, email links), runs Playwright code for the step kind, reports the result with a screenshot, and finishes with a verdict from the steps. Steps are addressed by id; what cannot be automated with certainty (instructions, checks without an assert, Radix widgets) is marked `// TODO`. MCP tool `export_storyboard_playwright`; dashboard: storyboard editor → ⋯ → Export as Playwright test. AGENT_GUIDE §AF.12 (Not supported is now §AF.13).

### Fixed
- PayTabs: `payment_methods` in `POST /payment/request` now limits the hosted page. `["mada"]` shows mada alone and preselected, `["creditcard"]` only the Card tab, a list keeps its order with the first method preselected, and a `-name` entry removes a method from `"all"`. Names are checked against the list in the PayTabs docs; an unknown name is a 400 (code 4; PayTabs documents no error body, so its shape is assumed). The payment detail shows the requested methods, and the new warning `pay.paytabs-method-not-allowed` marks a payment completed with a method the request did not allow.
- Payment instances now honour `browserBaseUrl` like login providers do: the hosted page URLs (Stripe Checkout session `url`, PayPal `payer-action` / `approve`, PayTabs `redirect_url`, and every other gateway's hosted page, 3-D Secure, SDK and return URLs) use the instance's `browserBaseUrl` first, then `STUBYARD_PUBLIC_URL`. It was accepted by `PATCH` but ignored, so with a LAN `STUBYARD_PUBLIC_URL` a browser limited to `localhost` could not follow the redirect. `"request-host"` uses the scheme and Host of the app's own request. The payment instance Settings tab has a **Browser base** field. Invalid values (not an http(s) URL) are rejected with 400.
- Stripe preset: a refund (`POST /v1/refunds`, or a refund from the dashboard, control API or MCP) now sends `refund.created` with the Refund object (including the `metadata` and `reason` sent on the create), then `charge.refunded`. It sent only `charge.refunded` before. A refund outcome can be forced with `X-Hub-Payment-Outcome` on the refund call or a `refund:…` payment rule: `pending_then_success` (answers `pending`, sends `refund.created`, then after the instance `settleDelayMs` `refund.updated` (succeeded) and `charge.refunded`) and `failed[:<failure_reason>]` (answers `succeeded` like Stripe's refund-failure test card, then `refund.updated` and `refund.failed` with `failure_reason`; the amount goes back to the payment). `GET /v1/refunds/:id` shows the current status. No migration.
- Storyboards: an email step's default message window now starts at the last earlier step that is not a `check`. With a check between the action that sends the mail and the email step, the mail arrived before the window opened and the wait failed ("No matching message within 60s"). An explicit `since` still wins.

## 0.17.3 — 2026-11-25

### Fixed
- Login providers: signing in again in the same browser reuses its SSO session (and extends it) instead of adding a new one, so the **Signed in** tab no longer shows one test user with many sessions. Switching to another test user ends the old session. The "N signed in" badge and the **Signed in** tab now update live when a test user signs in through the provider or signs out through its logout URL, not only after a page reload.
- Tests: the server test suite no longer inherits `STUBYARD_*` settings from the shell (for example the dev container's public URL and seed), which made 37 tests in 7 files fail there while CI passed.

## 0.17.2 — 2026-11-25

### Added
- Microsoft preset: `optionalClaims` config (`["email", "xms_edov"]`) adds Entra's optional ID-token claims; `xms_edov` follows the identity's `email_verified` (#6). Default tokens are unchanged.
- Login providers: sign test users out (#7). Every preset answers `/__hub/logout`; Google also has its real `/Logout` (`continue=`) and GitHub `/logout`. `urls.browser.logout` now lists a sign-out URL for every provider. Server-side reset: `DELETE /api/projects/<p>/auth/sessions` and `DELETE /api/projects/<p>/auth/<provider>/sessions` (`{revoked}`), the `sign_out_login_sessions` MCP tool, and **Sign out test users** buttons on the dashboard. See and sign out individual users: `GET /api/projects/<p>/auth/<provider>/sessions`, `DELETE …/<provider>/sessions/<user>`, the `list_login_sessions` MCP tool and `sign_out_login_sessions` `user`, a **Signed in** tab on each login provider with a per-user **Sign out**, and a signed-in count (`signedIn`) on the provider list.
- `STUBYARD_HOST_HTTP_PORT` / `STUBYARD_HOST_HTTPS_PORT`: the host ports stubyard is published on, for the `localhost` addresses it gives apps on the host. Default: the port of `STUBYARD_PUBLIC_URL` when it names one, else the listener port. `scripts/dev.sh` and the compose files set them.
- The image is also published on Docker Hub as `imibrar/stubyard` (same tags as `ghcr.io/imibrar/stubyard`: `X.Y.Z` and `latest`, amd64 and arm64), with its Docker Hub overview kept in step with `docs/DOCKERHUB.md`.

### Fixed
- Host-side addresses used the container's port 4000 / 4443 even when stubyard was published on other host ports (#8): payment `urls.backendLocal` and every `*_LOCAL` connect value, login-provider `urls.backendLocal`, storage `urls.backend`, webhook and mock URLs in the API, MCP and setup guide, and the startup banner. They now use the host ports above. S3 signatures computed for `localhost:<host port>` are accepted. `stubyard:4000` / `stubyard:4443` addresses are unchanged.

## 0.17.1 — 2026-11-25

### Fixed
- Microsoft preset: Graph `/me` and userinfo are also served at their real paths `/v1.0/me` and `/oidc/userinfo`, for clients that point both login.microsoftonline.com and graph.microsoft.com at one stubyard base URL (#5). The `/graph/...` paths still work.

## 0.17.0 — 2026-11-25

### Added
- Storage: **file-count limit** per instance (`maxObjects`), next to `quotaBytes` and `maxObjectBytes`. Only new keys count, so overwriting an existing file is always allowed. It is checked on every create path (PUT, POST form, copy, multipart create and complete, GCS resumable, Azure blocks, Cloudinary chunks, Supabase upload and copy, dashboard upload) before the body is read; with `Expect: 100-continue` the body is never sent. `usage.maxObjects` is in the instance response. All three limits accept non-negative integers (0 or null = no limit).
- Dashboard → Storage: **Limits** panel per instance (max files, max total size and max file size with MB / GB, usage meters, the server caps from the environment as a read-only hint).
- Dashboard → Storage: **Simulate errors** card. One switch per common error of the instance's provider (uploads denied, storage full, file too large with a size choice, throttled, server error, URL expired, bad signature, slow uploads / downloads, connection reset, corrupted download, not found). Each row shows the native error it produces (for example `400 EntityTooLarge`, Azure `413 RequestBodyTooLarge`) and has a "how often" choice: every time, next 1, next 3, 1 in 3, half. The full rule form is under "Advanced rule"; rules made over the API or MCP are listed below.
- Overview: **Files** card with totals, limit badges, the latest 5 files (each opens the Storage browser at that file), an Upload button (asks for instance and bucket only when there is a choice; default bucket `uploads`) and an "Add storage" call to action. Updates live.
- `GET /api/projects/:slug/storage-summary?limit=` (totals, instances, latest files, server caps). `GET /api/storage-presets` also returns `caps`. The instance response has `simulate` (the rows above with their native error).

### Changed
- Generic SMS / WhatsApp providers accept GET sends with the message in the query string. A GET counts as a send
  only when the query names a recipient (the configured To field, or `to`, `recipient`, `phone`, …); other GETs fall
  through as before.
- Storage refusals now use each provider's **real** error (see the table in GUIDE §5). Amazon S3, R2, Spaces, GCS, Azure and Supabase have no "storage full" error, so a quota or file-count refusal is their normal access-denied answer; MinIO, Wasabi and B2 use their own. Every refusal still carries `x-stubyard-reason` (for example `instance maxObjects=10`) and the reason in the traffic log.
- Scenario rules and real limits give identical responses: both go through the same per-provider error table.
- Dashboard uploads now follow scenario rules too; the file browser shows the real reason ("Limit reached: 10 files", or "Simulated Amazon S3 error: 403 AccessDenied — Access Denied").
- When several rules match, the "Simulate errors" rows win in list order, then other rules by position.
- The Storage page opens the file browser by itself when the project has one instance; `?instance=&bucket=&key=` deep links open a file.
- **Project Overview and Users are separate pages.** They showed the same screen before.
  - **Overview** (`/p/:slug`, the first screen) is a project dashboard: header with Connect your app, the four
    numbers (users, unread, providers, requests), a **Plan** card, the latest codes of the first pinned users,
    recent activity, the latest walkthroughs (when there are any) and Setup until every step is done.
  - The **Plan** card reads the Features board: counts by status (each opens the board filtered), a bar of done
    features, and the features in progress and planned next with priority and task progress. It updates live. A
    project without features shows "Plan this project" with a quick add (roles with `features.edit`).
  - A project without test users shows a short "No test users yet" bar with Add user and Generate test users.
  - **Users** (`/p/:slug/users`) holds the latest codes of all pinned users, the role filter, the users table and
    Add user / Generate users.
  - `g u` now opens Users, and the palette actions Add user and Generate users open the Users page.

## 0.16.0 — 2026-11-24

### Added
- **Sign-in (Single admin mode)**, off by default.
  - Turn it on with `STUBYARD_ADMIN_EMAIL` plus `STUBYARD_ADMIN_PASSWORD_HASH` (or `STUBYARD_ADMIN_PASSWORD`).
    Optional: `STUBYARD_SESSION_TTL_HOURS` (default 168) and `STUBYARD_COOKIE_SECURE` (default on when
    `STUBYARD_PUBLIC_URL` is https). The `DEVHUB_` names work too.
  - `node dist/access/hash-password.js` (in the image) and `npm run hash-password -w server` make a hash. The format
    is `scrypt:N:r:p:salt:hash`.
  - The dashboard gets a sign-in page, an account menu (signed in as, API tokens, sign out) and an **API tokens**
    page: create, name, copy once, revoke.
  - The API gains `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, and
    `GET/POST /api/auth/tokens` with `DELETE /api/auth/tokens/:id`.
  - With sign-in on, `/api/*`, `/mcp`, `/mailpit` and the event stream need the session cookie or
    `Authorization: Bearer <token>`.
    - Cookie requests that change data must also send `X-Stubyard-CSRF`.
    - App-facing endpoints stay open: `/mock`, `/hook`, `/auth`, `/pay`, `/storage`, `/llm`, `/push`, SMTP
      and APNs.
    - `GET /api/system` answers only `{name, version, authRequired}` without sign-in.
  - Failed sign-ins are limited (429 with `Retry-After`).
    - The admin e-mail is only slowed down: 2 to 60 s after 5 failures per address.
    - Other e-mails: 5 failures per e-mail and address, and 20 per address, in 15 minutes.
    - At most 2 password checks (async scrypt) run at once.
  - `STUBYARD_TRUST_PROXY` (off by default) takes the client address from `X-Forwarded-For` behind a reverse proxy.
  - The embedded Mailpit's UI and API get a random login that only stubyard uses (sign-in on only).
  - Password hashes are limited to 256 MiB of scrypt memory (128·N·r) and p ≤ 4; a larger one is refused at start.
  - stubyard warns at start when sign-in runs over plain HTTP to another machine.
  - Open mode (no admin configured) behaves exactly as before.
- **Database migration 29**: the `auth_sessions` and `api_tokens` tables.
- **Browser extension 0.6.0**:
  - Settings has an **API token** field. It is stored on this computer only (never synced) and shown masked.
  - The extension sends the token as Bearer to the hub, and loads screenshots with it.
  - A 401 shows "This hub needs a token: create one in the dashboard → API tokens".
- **@stubyard/client 0.9.0**:
  - Every helper takes an `apiToken` option; in Node the default is the `STUBYARD_TOKEN` environment variable.
  - The token is sent only to the hub's own origin.
  - `hubFetchFn()` is exported from `@stubyard/client/http`.
- **Features board**: a light plan per project (dashboard **Project → Features**, `g f`). Each feature has a key
  (`F-1`, `F-2`, … never reused), title, markdown details, status (Idea, Planned, In progress, Done), priority,
  images and an optional link to a storyboard, plus tasks with one level of subtasks (done, note, assignee). The page
  lists features grouped by status with a status filter, search, quick add (title, Enter; `n` focuses it), up / down
  reorder and a small board view; the drawer edits details (rendered markdown, paste or drop an image into the
  editor), shows an image gallery with a lightbox and edits tasks inline (checkbox, add, reorder, rename, delete).
  - **Images**: PNG, JPEG, WebP or GIF (type checked from the bytes), at most 5 MB each, 20 per feature and 200 MB per
    project; stored in the database, served with their own content type, `nosniff` and a sandbox CSP; deleted with
    the feature. Details show them with `![name](image:<id>)`.
  - **API**: `/api/projects/<p>/features` (list, create, reorder, get / patch / delete by key or id, `/tasks`,
    `/tasks/reorder`, `/tasks/<id>/toggle`, `/images` raw or data-URL upload); SSE event `features.changed`.
    `@stubyard/client/features` has the same calls. MCP: `list_features`, `get_feature`, `upsert_feature`,
    `delete_feature`, `add_task`, `update_task`, `delete_task`, `add_feature_image`.
  - Project export / import carries the board (images as data URLs; `GET /export?images=0` leaves them out). A
    project reset keeps it, like storyboards; deleting the project removes it.
  - **Migration 28**: tables `features`, `feature_counters`, `feature_tasks`, `feature_images`.
- **Chrome extension 0.5.1: filter the storyboard list** on the side panel's Home. A search box (title, slug,
  description and tags; case-insensitive, every word must match, instant) and a row of tag chips built from the
  project's tags, each with the number of shown storyboards that have it; selecting several tags shows storyboards
  with **all of** them. Each row shows up to 3 of its tags (+N); clicking one adds it to the filter. The header shows
  "x of y" while filtering, **Clear** resets it, and "No storyboards match" offers **Clear filters**. `/` focuses the
  search, Esc clears the text and then the tags. The filter is remembered per hub and project for the browser
  session (`chrome.storage.session`). No hub change: the storyboard list already carries the tags.
- **Teams mode** (sign-in for several people), off by default. `STUBYARD_DATABASE_URL=postgres://…` turns it on and
  needs the instance admin (`STUBYARD_ADMIN_EMAIL` + password) too. Without it, Open and Single admin mode work as
  before.
  - Postgres (its own container, pinned `pg` 8.23.1 driver) holds identity and access data only: users, project
    members, sessions, API tokens, invites and the audit log, in the schema `stubyard` with its own migrations. Project
    data stays in SQLite.
  - The env admin is bootstrapped as instance admin and always signs in with the env password. When
    `STUBYARD_ADMIN_EMAIL` changes, the previous one becomes a member and loses its sessions and tokens (audited).
  - **Users** (Team page, `/api/team/users`, instance admins): create with a temporary password (must be changed at
    the first sign-in), disable (sessions end and tokens are revoked at once), reset password (sessions end and API tokens are revoked), set the instance role.
    **Invite links** (`/invite#…`): single use, 7 days, only a hash is stored; the person sets their own password.
    Everyone can change their own password (`POST /api/auth/password`).
  - **Project members** (Project → Members, `/api/projects/:slug/members`) with 7 roles: instance admin, project
    admin, project manager, developer, designer, QA, viewer. Memberships follow project deletes and the factory reset.
  - The T1 permission table is enforced per project: project lists, `/api/logs`, messages, the event stream (filtered
    and closed when access goes), `/mcp` (tools list and every call), exports, lint and storyboard matching.
    Non-members get 404 as for a missing project, members without the permission 403. The MCP tools list shows only
    the tools the caller's roles can use in at least one project (composite tools included); Open and Single admin
    mode list every tool.
  - `/mailpit` is instance-admin only; members read mail through `/api/messages/:id/mail/{html,text,raw,detail}` and
    `…/mail/part/:part`, all sandboxed by CSP with `nosniff` (the HTML view may load remote images, sent with no Referer); raw is plain text and attachments download unless they are
    PNG, JPEG, GIF or WebP images.
  - stubyard's own in-process calls carry the acting user: MCP tools, schedules (run with the creator's current
    permissions; new column `schedules.created_by`, migration 30), AI chat tools (viewer in the chat's project) and
    the MCP tester's "this server" credential (developer in its project).
  - **API tokens** belong to a user and carry their roles; they can be narrowed to some projects and a highest role.
  - Audit rows for sign-ins (also failed), user, member, role, token and invite changes, project create / import /
    delete / reset, project and AI provider settings, maintenance and the factory reset.
  - Postgres health in `GET /api/system` (details for instance admins) and in the doctor.
  - Dashboard: Team page, Members page, a forced "choose a new password" step, Change password in the account menu,
    actions the role cannot use are hidden or disabled, assignee suggestions from project members on the features
    board, token narrowing on the API tokens page.
  - `./scripts/test-postgres.sh` runs the Postgres tests against a throwaway container; CI runs them with a postgres
    service.
- **Audit log pages and API** (Teams mode).
  - **System → Audit log** for instance admins: newest first, filters for person, action (single or a group such as
    "Members"), project, from / to dates and free text, active-filter chips, expandable rows with the details
    (changed setting names, roles, client address, via session / token), **Load older entries** and **Export CSV**.
    A stacked list on phones. In Open and Single admin mode the page explains that it needs Teams mode.
  - **Project → Settings → Audit log** for project admins: their project's entries since it was created (not those
    of an earlier project with the same slug), without client addresses.
  - API: `GET /api/audit` and `GET /api/projects/:slug/audit` with `user`, `project`, `action` (`member.*` for a
    group), `from`, `to`, `q`, `limit` and `before` (cursor, `nextBefore` in the answer); `format=csv` (at most
    50,000 rows, cells starting with `=`, `+`, `-`, `@` are quoted against spreadsheet formulas);
    `/actions` lists the actions present. 404 outside Teams mode.
  - `STUBYARD_AUDIT_RETENTION_DAYS` (default 365, `0` keeps everything): the automatic clean-up removes older
    entries and reports how many (`auditPurged`); System → Maintenance shows the setting.
  - New audit rows: `project.export` (with `detail.secrets`); `project.settings` and `system.ai_providers` record
    the names of the changed fields (never values); `project.import` records the mode; `project.create` without a
    slug in the body now records the slug stubyard chose.
- **Server compose file**: `deploy/docker-compose.server.yml` runs stubyard with `postgres:17-alpine` (own volume, not
  published, health-checked; stubyard starts once it is healthy) from a `.env` file; every variable is explained in
  `deploy/server.env.example`. Ports are bound to `0.0.0.0` on purpose (`STUBYARD_WEB_BIND=127.0.0.1` behind a
  reverse proxy). The local compose files are unchanged and stay the default.
- **docs/DEPLOY-SERVER.md**: host name, HTTPS (stubyard's CA or Caddy with `STUBYARD_TRUST_PROXY`), firewall, the
  admin password hash, first sign-in and adding people, backup and restore (with a test restore), upgrading from
  0.15.0, and moving from Single admin to Teams.
- **Storyboards: an email step can look back to an earlier step** with `since: "<stepId>"`. Its message window then
  starts where that step started, so a second mail sent by the same action as the first (a payment receipt and a
  confirmation) is still found. The id must name an earlier step (validation code `invalid_since`). The dashboard
  editor has a **Since step** field.
- **Storyboards: `{{vars.x}}` in selectors.** `target.selector`, `target.text`, a capture's `selector`,
  `assert.selector` and `assert.urlMatches` are rendered at resolve and checked by validation like other templates
  (`unknown_variable`, `var_not_captured`, `var_used_before_capture`). The resolved step has `target`
  (`{selector, text}` or null); the extension highlights that.
- **Moyasar invoice decline: Try again and Back to the merchant.** A declined card keeps the invoice page open with
  the error, **Try again** (the form stays) and **Back to the merchant**: `back_url` (else `success_url`) with
  `id`, `status=failed` and `message`, like Moyasar's own invoice page. As on Moyasar, each try is its own payment:
  a new payment id per try, webhooks carry that try's id, the invoice stays `initiated` after a decline and
  `GET /v1/invoices/:id` lists the declined tries in `payments[]` (also `GET /v1/payments/:id` and the payment list).
  Payments created with a card source stay final after a decline. **Back to the merchant** before any try cancels the
  invoice (its status becomes `canceled`).
- **The payment page preselects the test user** of the active walkthrough: the current step's actor of the
  walkthrough named in `metadata.stubyard_walkthrough`, else the one whose origin matches the payment's return URL,
  else, for a payment without URLs, the only active walkthrough. When several walkthroughs match, the most recently
  started one wins. Otherwise nothing is preselected. A user picked by hand is kept.
- **CA trust check**: the dashboard's HTTPS page checks whether this browser trusts the stubyard CA (a no-cors request)
  and shows what to do when it does not, with **Check again**, and says which address it checked: `STUBYARD_PUBLIC_URL`
  when it is https, else the HTTPS port when the page uses stubyard's own HTTP port, else (behind a port mapping such
  as 34000→4000) a guess with the same offset (34443) in a field you can change, remembered in this browser. The
  payments page shows a small banner when the CA is not trusted. `GET /api/https-guide` (signed in) has `publicUrl`.
- **Missing default password warning**: when a storyboard has fresh actors and the project has no default password,
  the extension's Start screen (`Password123!` would be used) and the dashboard's storyboard pages show a warning
  with a link to the project settings. Validation now always gives the `no_password` warning for fresh actors then.
- **Browser extension 0.6.1**: the resolved target for highlights, and the default password warning on Start.

### Fixed
- mada test cards that start with 4201 32 (Moyasar's `4201320111111010`) showed "visa" on the hosted pages. The
  card hint now uses the matching test card's own brand first, and 420132 is a mada BIN. The card hint line keeps its
  height, so the Pay button no longer moves while you type.
- The cross-site guard now also checks percent-encoded API paths (`/%61pi/projects` reached `/api/projects`
  unguarded).

## 0.15.0 — 2026-11-23

### Added
- **Walkthrough recording**: the Chrome extension can record a walkthrough so a reviewer can watch on the dashboard
  what the tester did. Turn it on per storyboard with `record` (`off` default, `dom` or `video`; storyboard editor
  **Record**) or per run (the extension's Start screen **Recording** select, `POST /walkthroughs {record?,
  maskAllInputs?}`, the client's `startWalkthrough`). Without an override, tracked runs follow the storyboard and
  quick tests are not recorded. Only the run's app pages are recorded (the run's origin and the project's app origins,
  top frame); the side panel and the on-page widget never are. A red dot with **Pause** / **Resume** shows in the side
  panel, the widget card and on the collapsed pill.
  - **Page recording** (`record: "dom"`, rrweb): DOM changes, mouse moves, clicks, scrolling and typing, one segment
    per page load (and per resume), with step markers. Typically under 10 KB per minute stored on simple pages; a page
    with a large DOM costs more at every load. Canvas drawings, video, cross-origin iframes and styles CSS-in-JS
    libraries add after load may be missing in the replay.
  - **Video mode** (`record: "video"`): a WebM video of the tab (VP9, else VP8; at most 1280 px wide, 8 fps, 500 kbps,
    no audio). Starting the run from the side panel starts the video; otherwise **Record video** in the run bar or the
    widget card, or **Alt+Shift+V**. It goes on across page loads, pauses while the tab shows a page outside the run,
    follows Pause / Resume and ends with the run or the tab. The step widget folds to its pill while it records.
    About 1 MB per minute on ordinary pages (2.4 MB on a page that animates all the time).
  - **Privacy**: in page recordings every input value is masked unless the storyboard lists the field in
    `recordPrivacy.unmaskSelectors`; fields that look like passwords (also after a show-password toggle), one-time
    codes, card numbers, IBANs or keys, the run's login and 2FA selectors, and fields the extension filled with a
    secret stay masked even then. Hidden inputs are left out; contenteditable text, `recordPrivacy.maskTextSelectors`
    and page text shaped like a secret (JWTs, provider keys, TOTP seeds and otpauth URLs, Luhn-valid card numbers,
    long hex, "key: value" labels) are starred; `recordPrivacy.blockSelectors` leaves areas out.
    `recordMaskAllInputs` (editor: "Mask all inputs and page text") masks every input and all page text. Query values,
    fragments and token-like path segments of recorded URLs become `*`. In a video, sensitive-looking fields show
    dots on screen, also while typed by hand; other fields and all page text are visible, and the run warns at start.
    Masking works by rules, not by knowing the app: watch one recording of a new app before sharing recordings of it.
  - **Replay** runs in a hub page (`…/recording/player`, sandboxed iframe) whose Content-Security-Policy runs no
    script and loads images, styles and fonts only from the run's app origins.
  - **Dashboard**: a **Recording** tab in the walkthrough drawer: segment list, player with a timeline of step markers,
    jump to a step, 1x / 2x / 4x, skip inactivity, Video and Page (DOM) tabs when a run has both, size against the
    cap, Pause / Resume / Record the rest while the run is active, and **Delete recording**.
  - **API**: `GET / PATCH / DELETE /api/projects/<p>/walkthroughs/<id>/recording` (list; `{paused?, mode?,
    maskAllInputs?}`; delete), `POST …/recording/chunks` (from the extension), `GET …/recording/segments/<no>` (DOM:
    NDJSON rrweb events, gzip when accepted; video: `video/webm` with Range requests), `GET …/recording/player`;
    `recording` on walkthrough views. Storyboard fields `record`, `recordMaskAllInputs`, `recordPrivacy`. MCP:
    `list_walkthrough_recordings`, `delete_walkthrough_recording`.
  - **Limits**: project setting `recordingMaxMb` (per walkthrough, default 50 MB stored; recording stops there with
    the reason on the run), plus 1000 segments per run, 32 MB uncompressed per segment and 10 × `recordingMaxMb`
    uncompressed per walkthrough; a page whose snapshot is over 7 MB is skipped with a note. Recordings are removed
    `recordingRetentionDays` after they end (default 14; 0 keeps them). They are stored in the database and are not
    part of bundle or project export.
  - **Migration 27**: `storyboards.record`, `storyboards.record_mask_all`, `storyboards.record_privacy`,
    `walkthroughs.record`, `walkthroughs.recording`, tables `walkthrough_recordings` and
    `walkthrough_recording_chunks`.
- **Chrome extension 0.5.0**: walkthrough recording (above). New permissions `tabCapture` and `offscreen` for video
  mode: Chrome asks to accept them (or disables the extension until you do) when you reload the updated unpacked
  extension. New shortcut **Alt+Shift+V** (record this tab as video). New dependencies, pinned and MIT: `@rrweb/record`
  2.2.2 (extension) and `rrweb-player` 2.2.2 (dashboard, loaded on first use).

### Known limits of recording
- Outside strict mode, page text is masked only when it matches a known secret shape.
- Link and image URLs inside the recorded DOM (`href` / `src` of the page's own elements) are not redacted; only the
  page URL is.
- A video masks nothing but sensitive-looking fields: other inputs and all page text are visible.
- A show-password toggle inside a shadow root or a same-origin iframe is not remembered (the password field itself is
  masked by its type).

## 0.14.0 — 2026-11-23

### Added
- **Storyboards**: manual test walkthroughs of business flows, stored per project. A storyboard has actors (existing
  test users by role, or fresh users created per walkthrough), inputs and ordered steps of 8 kinds: `open`, `login`,
  `logout`, `fill`, `email`, `instruction`, `capture`, `check`. Template variables (`{{user.email}}`, `{{unique}}`,
  `{{vars.x}}`, deterministic `{{fake.*}}`, `{{date.+7d}}`, …) are rendered by the server. Every write is validated
  with all issues listed by path and code (migration 24).
- **Login recipes** per role (login URL, field selectors, TOTP / email / SMS 2FA), **data sets** for form filling
  (entries matched by id, name, data-testid, label or placeholder; native and Radix widgets), **page snapshots** of
  scanned form fields, and **bundle import/export** (`stubyard-storyboards` v1 JSON, dry run, secrets masked).
- **Walkthroughs**: one person's run through a storyboard, with step status, notes, captured values, screenshots
  (stored in the database, capped), sign-off with a verdict, and a JSON / printable HTML summary.
- **Quick test runs**: any storyboard can run as a quick test (`POST /walkthroughs {mode: "quick"}`; default
  `tracked`). Same steps and automation (login, fill, email links, captured vars, fresh users), but no screenshots
  (409), no sign-off needed to finish, left out of `GET /walkthroughs` (unless `mode=quick` or `mode=all`) and of the
  storyboard's last walkthrough. Views and briefs carry `mode` (migration 25).
- **Test-data cleanup** (never automatic): a Clean up button in the side panel and on the dashboard's Storyboards page
  removes the fresh users a walkthrough created and their messages. Tracked runs keep their record and evidence; quick
  runs are removed once cleaned. Stubyard records which runs reuse another run's users (or declare it with `uses`) and
  warns before removing data another run still needs (Clean both / Keep those users). A **Keep** pin on a test user
  makes it a shared fixture that cleanup never deletes. Captured values are listed as "values in your app" and are not
  touched. API: `GET/POST /api/projects/<p>/cleanup` (with `dryRun`), `GET /walkthroughs/<id>/cleanup`,
  `…/cleanup/dismiss`, `…/cleanup/reopen`, `keep` on users; `cleanupStatus` / `cleanupAt` on walkthroughs;
  `DELETE /walkthroughs/<id>?users=1` follows the same rules (migration 26). Deleting a run that still has test data
  answers 409 unless `?users=1` or `?force=1` (and with `users=1`, 409 listing users other runs still need, unless
  `force=1`); a cleaned run cannot be reopened (409, start a new run). A quick run's record stays (cleaned, hidden)
  while a Keep-pinned user of it remains; un-pinning puts the run back to pending. Runs with nothing left to remove
  settle to cleaned by themselves, and older runs get their dependencies at startup.
- **`preferredMode`** on storyboards (`tracked` or `quick`): which start button the extension shows first. Editable
  in the dashboard editor, part of bundles, project export, the storyboard list and `upsert_storyboard`;
  `list_walkthroughs` takes `mode` (migration 25).
- **Chrome extension** 0.4.1 (`packages/extension`, load unpacked; host permission `<all_urls>`, which step
  screenshots need): a side panel that finds the project by the page
  origin, logs in as test users and fills the 2FA code, fills forms (Alt+Shift+F), waits for emails and opens their
  links, captures values, checks pages, takes screenshots and signs off. A Page data view scans a page into a data
  set or a snapshot. 0.2.0 adds **Quick test** runs: the same automation with no step verdicts, notes, screenshots
  or sign-off. 0.3.0 adds the Cleanup screen and "Clean up this run" after a run. 0.4.0 adds the on-page step
  widget (below). 0.4.1 has the new stubyard icons.
- **MCP authoring tools** (27): `describe_storyboards` (the ontology: objects, relations, build order, JSON Schemas,
  variables, validation codes), `storyboard_guide` (recipes by topic), and tools to set app origins, test users,
  login recipes, data sets, page snapshots, storyboards and bundles, plus read-only walkthrough results. Upserts are
  idempotent and report `created`, `updated` or `unchanged`. `docs/examples/classprovia-storyboards.json` is a
  complete example bundle.
- **Dashboard**: a Storyboards page (editor with live validation, data sets, login recipes, page snapshots,
  walkthroughs, import / export) and an **App origins** project setting.
- **@stubyard/client 0.7.0**: browser-safe helpers for users, messages, authenticators, the event stream,
  storyboards and walkthroughs (cleanup helpers and `uses`; `mode` on `startWalkthrough` / `listWalkthroughs`; `finishWalkthrough` without a
  sign-off for quick runs).
- **On-page step widget** (Chrome extension 0.4.0): while a walkthrough is open, the app's own pages (the run's
  origin and the project's app origins, top frame only) show a small card with the current step. The card and the side
  panel are two views of the same walkthrough and stay in sync, also across two tabs of one run.
  - Step actions in the card: Go, Highlight, Fill form, Capture, Run assertion. Tracked runs get Done / Skip / Fail
    with a note, a screenshot and Next; quick runs get Next ✓ and Finish. Sign-off and "Clean up this run" stay in the
    panel.
  - Login, 2FA and email in the card: the user, username and password with copy buttons and Fill login; after you
    click Log in, the card on the next page waits for the code field and fills the authenticator or email / SMS code.
    The wait is kept in the walkthrough's step data, so the panel and the card never both wait or fill ("Waiting for
    the 2FA code in the page widget", with Wait here instead). Wait for message runs in the card, also while it is
    collapsed; it lists up to 5 links of the message. Copy buttons fall back to selecting the text when the page
    blocks the clipboard.
  - Moving it: drag the bar to any corner (also with the arrow keys; double-click or Home puts it back); the place is
    remembered per site. Esc or the new **Alt+Shift+W** folds it into a round button with a progress ring.
    **Alt+Shift+F** fills in the card first, else in the panel. Under 480 px it is a bottom sheet. It steps aside when
    it would cover the highlighted element or the page's Submit button, and stops doing that once you move it.
  - It works above native modal `<dialog>`s, at 200% zoom, in light and dark and on right-to-left pages; screen
    readers hear step changes and waits; reduced motion is respected. When stubyard is unreachable it says so, counts
    down and recovers by itself (Retry now).
  - Turning it off: × hides it on a tab ("Show on this tab" in the panel brings it back while the tab stays on that
    site); Settings → On-page step widget turns it off everywhere, hides it on chosen sites and resets its position.
  - Screenshots leave the widget out.
  - Security: the card is an extension frame in a closed shadow root; a page cannot reach into it, restyle it or reuse
    its single-use token. While the page hides or covers the card its buttons do nothing ("Widget hidden by the page —
    use the panel"). Login, form and 2FA fills stay on the run's app origins; the panel asks before filling anywhere
    else. After an extension reload or update the old card removes itself (content-script contract 0.6.0).
- **Realistic payment pages**: every hosted page of the 14 gateways now comes in two views per payment provider.
  - **Realistic** follows the provider's own flow and screens in stubyard's neutral look (no logos, brand colours or
    fonts): Stripe Checkout (order summary, card form, 3-D Secure in a modal), Checkout.com (HPP and full-page ACS),
    PayTabs (including framed mode), Amazon Payment Services, Tap and MyFatoorah (method selection, simulated KNET /
    BENEFIT bank pages), Moyasar invoices, PayPal (log in → review → approve), Geidea (3-D Secure modal), HyperPay,
    Tabby (phone, SMS code, plan, card), Tamara (phone, code, terms, plan, card), JazzCash (Mobile Account with MPIN and
    OTP, card, voucher) and Easypaisa (Mobile Account, OTC voucher, card). Test shortcuts sit in a "Test controls"
    drawer; Pay, Decline and Cancel stay on the page. **Classic** is the earlier page with every test button in view.
  - New instances start realistic; existing and imported instances stay classic until switched under **Payments →
    Checkout pages** (one click per provider, with a fidelity table and a **Demo shop** link). Instance settings
    `experience`, `pageLocale` (English or Arabic, right to left), `pageTimings`, `pageDrawer`; per-payment URL
    overrides `?ui=`, `?stubyard_lang=`, `?stubyard_drawer=`.
  - Every page, popup, frame and SDK component shows "TEST · stubyard simulator · not a real payment, no money moves"
    and a `[TEST]` title. A hidden or cropped notice adds the lint `pay.test-notice-hidden`; it never blocks a payment.
  - Return URLs, return parameters and webhooks are the same in both views, and the classic `/complete` call keeps
    working on every payment.
  - `GET /api/payment-presets` lists each integration mode with its status and separate `api` / `screens` fidelity
    tags.
- **Fake payment SDKs** with the providers' real global, function and callback names, each with a demo shop at
  `<instance>/demo` (`?lang=ar`):
  - Moyasar Form (`Moyasar.init` with card + 3-D Secure, STC Pay OTP and a simulated Apple Pay sheet), GeideaCheckout
    (popup or drop-in, exactly one callback), PayPal Buttons (Pay Later with an offers screen), Card Fields and
    Messages.
  - Stripe: **PaymentIntents** (create / list / retrieve / update / confirm / capture / cancel, test PaymentMethods
    such as `pm_card_visa`, `next_action` for 3-D Secure, `payment_intent.*` and `charge.*` webhooks, publishable-key
    retrieve and confirm), **Embedded Checkout** sessions (`ui_mode=embedded_page`), and a fake **Stripe.js v3** at
    `<instance>/js.stripe.com/v3/` (Payment, Card, Address and Link Authentication Elements, `confirmPayment`,
    `confirmCardPayment`, `initEmbeddedCheckout`, 3-D Secure modal).
  - Checkout.com Flow (`CheckoutWebComponents`, `POST /payment-sessions`), Tap Card SDK v2 (`CardSDK.renderTapCard`),
    MyFatoorah `session.js` (`POST /v2/InitiateSession`), PayTabs managed form (`paylib.js`, `payment_token`) and the
    APS Merchant Page (`service_command=TOKENIZATION` in an iframe, then `paymentApi` with the token).
  - Promo widgets: TabbyPromo / TabbyCard, `<tamara-widget>` and `paypal.Messages`.
  - Card digits never reach the merchant page: frames pass card facts only. Messages use exact target origins (never
    `*` or `document.referrer`), checked against the instance's new `sdkOrigins` and the project's app origins. The
    Connect panel lists the script URLs (`STRIPE_JS_URL`, `CKO_WEB_COMPONENTS_URL`, `TAP_CARD_SDK_URL`,
    `MF_SESSION_JS_URL`, `PAYTABS_PAYLIB_URL`, `MOYASAR_FORM_JS`, `GEIDEA_CHECKOUT_JS`, `TABBY_PROMO_JS`,
    `TAMARA_WIDGET_JS`, …).
  - New lint checks: `pay.hpp-framed`, `pay.sdk-origin-unlisted`, `pay.sdk-origin-refused`,
    `pay.geidea-sdk-session`, `pay.stripe-raw-card-data`, `pay.test-notice-hidden`.
- **Sample data** (`samples/`): four seed projects (Brightpath consumer app, Ledgerline B2B SaaS, Souk Market shop,
  a near-empty Sandbox) that fill every dashboard page, and `samples/populate.mjs`, which sends traffic through
  stubyard's real endpoints (codes, duplicates, failed deliveries, replies, pushes, payments). `STUBYARD_DEV_SEED=1
  ./scripts/dev.sh` imports the seed at start; see `samples/README.md`.
- `scripts/dev.sh`: `STUBYARD_DEV_BIND=0.0.0.0` opens the dev ports to the network (default `127.0.0.1`), and
  `STUBYARD_PUBLIC_URL` is passed through so login and payment pages redirect to that address.

### Changed
- **Dashboard redesign ("Canvas").** The layout is new; every old URL still works.
  - **Navigation.** There is no sidebar. A 56 px top bar holds the brand, a project pill (switcher), five group tabs
    (Inbox, Simulate, Automate, Tools, Project), search, status, notifications, theme and the workspace menu. Under
    it, a sub-nav shows the pages of the current group as pills; in Inbox it also has a "Switch user" drop-down (with
    a filter) and up to six pinned users. On phones the group tabs become a bottom tab bar, and the menu button opens
    the full page list as a sheet.
  - **Ctrl/⌘+K palette** (also `/`). It finds pages, tabs, users and their latest codes, provider instances,
    projects and request ids, and runs actions (new user, generate users, new provider, mock, storyboard or webhook
    endpoint, theme, density).
  - **Shortcuts.** `?` lists them. `g` then o / u / t / p / y / s / , jumps to Overview, Users, Traffic log,
    Providers, Payments, Storyboards or Settings. 1–9 open pinned users.
  - **Look.** Neutral grey-green surfaces with a teal accent, in dark (the default) and light. Rounded cards, pill
    tabs and badges, and stat tiles. The default density is comfortable; Compact is in the workspace menu. All text
    meets AA contrast. New logo and favicon (a teal tile with code braces and a spark), also used by the
    server-rendered pages (hosted checkout pages, the `/favicon.ico` fallback) and the extension icons.
  - **Tabs in the URL.** Tabs now live in `?tab=` and turn into a select on phones.
    - **Settings** is split into General, Data, Checks & time and Danger zone.
    - **System** is split into Overview, AI providers, Maintenance and Danger zone.
    - **Storyboards** has 4 tabs (Storyboards, Walkthroughs, Library, Cleanup). Library holds data sets, login recipes
      and page snapshots, and Import / export is a header button.
    - **Payments** has a **Gateways** tab (the payment provider instances).
    - **Webhooks** has Receive / Send tabs.
  - **Page layouts.**
    - **Projects** is a card grid, with a "New project" tile.
    - **Project home** has latest-code cards for pinned users and a users table, with stat tiles, recent activity
      (repeats fold to "×n") and the setup status beside them. There is a new **Users** page at
      `/p/<project>/users`.
    - **User workspace** shows Messages, Scenario rules and Push as tabs (`?view=rules|push`), with the reply bar under
      the timeline.
    - **Traffic log** has a summary (requests, errors, median time), folds repeated requests ("× n") and puts the
      filters behind a Filters button.
    - **Payments** filters by status with stat tiles. **Checkout pages** is an accordion, with a Demo shop link per
      gateway.
    - **Storyboards** is a card grid with a Cards / List toggle.
  - **Accessibility.** Dialogs and drawers trap and restore focus, menus opened from the keyboard focus their first
    item, and a "Skip to content" link comes first.
- The API guard accepts write calls from `chrome-extension://` origins (`STUBYARD_EXTENSION_ORIGINS`, default
  `chrome-extension://*`; empty turns it off). Web pages are still refused.
- `GET /users/:id/latest` also returns `links` (every link of the message).
- Project settings take `appOrigins`. Project export / import covers login recipes, data sets and storyboards
  (walkthroughs and snapshots are not exported). Project reset deletes walkthroughs and page snapshots; retention
  purges finished and abandoned walkthroughs and old snapshots, but never a run whose test data is still to clean up.
- Payment pages: a retryable decline, a wrong OTP code and a form validation error (PayPal login, Tabby phone /
  card, Tamara terms) answer 200 with the message on the page instead of 402 / 400. After a decline the card form
  keeps what was typed except the CVC. The 3-D Secure modal's × cancels the authentication and keeps the payment open.
  The classic page and its done page follow the payment's language (Arabic, right to left). MyFatoorah and Geidea
  accept their documented sandbox cards (mada included) without the real-card warning. On the realistic OTP screens,
  three wrong codes decline the payment (`otp_failed`).

## 0.13.0 — 2026-11-20

### Added
- **AI personas**: test users whose replies an LLM writes, attached through auto-reply rules. A persona has a
  prompt, goals it closes with control lines, thread memory and limits on replies, tokens and daily model calls.
  Works with real providers or the keyless `mock:openai` / `mock:anthropic` (migration 23).
- **10 more payment gateways** (14 in total): Moyasar, Tap, Tabby, Tamara, Checkout.com, Amazon Payment Services,
  MyFatoorah, Geidea, JazzCash and Easypaisa, with hosted pages (KNET, Benefit, mada, buy-now-pay-later, wallets with
  OTP), their APIs, refunds and webhooks signed in each provider's format.
- **PayPal subscriptions and disputes**: Catalog Products, Billing Plans and Subscriptions v1 with scheduled billing
  on a per-subscription clock (`advance` to bill months in a second); Disputes v1 with buyer and merchant actions.

### Security
- Webhook secrets masked in responses and exported as secrets; limit on billing `advance`; caps on tokens and
  registries; constant-time signature checks; regex guard for saved-prompt expectations.

### Fixed
- Certificate serial encoding that made about 1 in 256 freshly generated CAs or leaf certificates unreadable by
  OpenSSL 3. Bad certificates are now detected and regenerated at start, and certificate files are written atomically.
- UI: OTP phone display, favicon, provider badge counts, active tab scrolling on phones.

## 0.12.0 — 2026-11-20

### Added
- **Scripted auto-replies**: rules make test users answer delivered email, SMS and WhatsApp messages (regex captures,
  OTP echo, delays through the scheduler, max uses, loop guards, run scoping, a "Try it" dry run) (migration 20).
- **AI chat extras**: model matrix (one prompt, 2–6 models), save a tool call as an MCP tester saved call or an LLM
  mock, "Explain this", keyless `mock:openai` / `mock:anthropic` providers (migration 21).
- **Push notifications**: fake FCM HTTP v1 (service-account OAuth, topics, conditions, Instance ID) and an APNs
  HTTP/2 listener on port **2197** (ES256 provider tokens, documented reason codes); devices on test users, push
  inbox, faults, wait API; `@stubyard/client/push` (client 0.6.0) (migration 22).

### Changed
- Retention also covers auto-reply fires and the push inbox. Port 2197 is exposed in the Dockerfile and compose files.

### Security
- Regex safety checks with a match time limit, prompt-injection isolation and broader redaction for "Explain this",
  APNs listener limits, matrix concurrency caps, FCM token store cap.

## 0.11.0 — 2026-11-20

First release under the name **stubyard**.

### Added
- **LLM API mocks**: fake OpenAI (chat completions, responses, embeddings) and Anthropic (messages) APIs with scripted
  replies and tool calls, faults, a call log, and record-to-mock with auto-stop limits (migrations 17, 19).
- **Payments 1b**: HyperPay COPYandPAY (mada, back office, encrypted webhooks), PayPal JS SDK Buttons and Card Fields,
  card + 3-D Secure, authorize / capture / void / reauthorize, Vault v3 (migration 18).
- Follow-ups: file storage section on the Runs page, traffic-log kind chips, attachments in email replies, Azure
  SharedKey verification, content-check re-run after settings change, MCP tester TLS and protocol 2025-11-25, clock
  offsets for login providers and API mocks, report tile grid.

### Changed
- Renamed from devhub to stubyard: `STUBYARD_*` environment variables (`DEVHUB_*` still honoured), `@stubyard/*`
  packages, image `ghcr.io/imibrar/stubyard`. Old storage keys, export files, the login cookie and chat tool names
  are still accepted. MIT license, new README, CI and multi-arch release workflows.

### Security
- Cross-site requests refused while a recording is on; credential headers redacted on `/llm` and `/pay`;
  SDK-scoped PayPal tokens; full-length GCM tags; guards against hijacked streams.

### Fixed
- PayPal traffic rows logged as 404, HyperPay demo host, responsive traffic log and Providers tabs.

## 0.10.0 — 2026-11-20 (devhub)

### Added
- **AI chat** (migration 15): global AI providers with write-only keys (environment keys preferred, egress pinned to
  the provider host, no redirects), project agents with MCP-tester tools and allowlisted read-only tools, streamed
  conversations, saved prompts with deterministic expectations, MCP tools.
- **Payments 1a** (migration 16): payment engine with outcome precedence, hosted outcome page, fake Stripe Checkout,
  PayTabs and PayPal Standard APIs, signed webhooks through the scheduler with retries, payment rules, integration
  checks, mada / STC Pay OTP / Apple Pay, Payments page, MCP tools.

### Security
- Credential and card-field redaction in `/pay` traffic, return-URL validation, CSP on hosted pages, stored key
  cleared when a provider's host changes.

## 0.9.0 — 2026-11-20 (devhub)

### Added
- **Scheduled actions** (migration 14): send webhooks, sequences and replies later or on repeat; timed rules and
  mock scenarios; Scheduled page, "Later" buttons, REST and MCP tools.
- **HTML run reports** (`report.html`, download) and **per-feature clock offsets** (totp, auth, verify, webhooks)
  per project or per run, with REST and MCP.
- Client run helpers: `startRun`, `withRun`, `stopRun`, `getRunReport` (client 0.5.0).

### Fixed
- Floating "Later" menu, composer wrapping, runs filter bar, badges.

## Earlier versions (devhub)

- **0.8.0** (2026-11-20): Providers page with Email / SMS / WhatsApp / Login tabs; **MCP tester** (Streamable HTTP and
  legacy SSE, tools / resources / prompts, JSON-RPC log, 20+ checks, saved calls) (migration 13).
- **0.7.0** (2026-11-19): Cloudinary, Google Cloud Storage, Azure Blob and Supabase Storage; **content checks** on
  outbound messages; **webhook security check**.
- **0.6.0** (2026-11-19): Twilio Verify and Vonage Verify; inbound email replies; WhatsApp media, buttons, lists and read
  receipts; **S3 storage** and S3-compatible presets (R2, Spaces, B2, MinIO, Wasabi).
- **0.5.0** (2026-11-19): **test runs** for parallel workers; **login providers** (Google, Microsoft, GitHub, Facebook,
  LinkedIn, Apple, X, Discord, GitLab, Slack, generic OIDC); responsive dashboard.
- **0.4.0** (2026-11-19): hardening: wait cursors and count / none assertions, better OTP extraction, outbound
  allowlist, seeding at start, CI recipe, doctor, agent guide at `/api/agent-guide`, real-SDK conformance tests.
- **0.3.1** (2026-11-19): fixed a SendGrid snippet that sent mail to the real SendGrid; Twilio responses echo the SID.
- **0.3.0** (2026-11-19): webhooks (receive with JSON Schema, send signed templates, sequences, replay); SendGrid,
  Mailgun, SES and generic email APIs; API mocks; retention, resets and export / import.
- **0.2.0** (2026-11-19): foundation (projects, test users, SMTP capture, OTP extraction, TOTP, traffic log, local
  HTTPS CA) plus the user-centric dashboard, SMS / WhatsApp simulators, scenario rules, wait API and the MCP server.
