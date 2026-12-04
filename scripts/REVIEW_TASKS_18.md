# PDF review implementation — Android 18.0.0 (18)

## Deployment follow-up — 1 December 2026

- Applied `202612010001_review_security_and_releases.sql` to linked project `yokonoqfgorybetdgciv`; all earlier migrations were already applied.
- Deployed `verify-dealer-identity` as active function version 5.
- Confirmed verification protection trigger enabled, release-table RLS enabled, authenticated clients lack release INSERT permission, and zero sandbox verified badges remain.
- Release metadata remains empty until the corresponding store release is downloadable.
- Inspected remote Auth configuration: phone authentication is disabled and all supported SMS provider credential fields are empty. Supabase administrative access works, but SMS delivery still needs provider credentials.
- Existing Dojah secret digest confirms sandbox mode. Live verification still needs confirmed live provider credentials.
- Updated native iOS version and Expo iOS build number to 18.0.0 (18) for the requested signed release.
- Signed iOS archive and App Store IPA export succeeded. IPA saved at `ios/build/releases/BStokunbo-18.0.0-18.ipa` (ignored build artifact); SHA-256 `37aaf3960566cee2fe81046457eb08e3f91920f4b0acd54a0668c710e1e1456f`.
- Xcode confirmed `Upload succeeded` and `Uploaded BStokunbpo` for App Store Connect. Uploading does not submit the app for review or publish it.
- Apple upload warnings: missing dSYMs for bundled React, ReactNativeDependencies and Hermes frameworks; future iOS 27 SDK requirement starting April 2027. These did not block this upload.
- Repeated TypeScript, lint, all three regression scripts, and whitespace validation successfully.

The original implementation and validation record below describes the state before this deployment follow-up.

Review date: 1 December 2026. Source: `BSTOKUNBO APP – MARKETING, TECHNICAL REVIEW & REQUIRED IMPROVEMENTS.pdf`.

The PDF's 12 numbered requests are the acceptance criteria. Existing workspace changes were preserved. This report distinguishes new work, existing functionality checked, and work requiring a deployed backend or people/devices. Local implementation does not establish production readiness.

1. **NIN verification — strengthened; live rollout pending.** The existing server function checks the NIN with Dojah, compares the returned legal name and any supplied birth date, and records the attempt. Added a safeguard so sandbox results cannot mark real dealers verified. Marketplace badges now require both verified status and live mode. Added a database trigger preventing client-written verification status/reference/timestamps and resetting verification when identity details change. Existing sandbox badges are cleared by the migration. Deploy the function/migration and configure live Dojah credentials; run invalid, valid/matching, mismatched-name, provider-failure and direct-client status-change checks before accepting this task in production. Eleven digits alone is only input validation.

2. **Authentication — SMS option implemented; delivery setup pending.** Added `/phone-auth` with normalized Nigerian/international numbers, SMS OTP request/verification, resend cooldown, readable errors, change-number/back behavior and email fallback. Accessible from the welcome screen and email form. SMS sessions use the normal Auth provider; verified Auth phone numbers fill missing profile phone numbers. Existing email delivery/recovery regression checks passed. Supabase Phone Auth and an SMS provider must be enabled/configured; live SMS delivery was not tested. SMS registration creates an individual account. A different phone from an existing email account may create a separate account; the screen explains this and does not automatically merge accounts.

3. **Login/access structure — implemented.** Replaced the unconditional root redirect with a welcome gateway offering login, individual registration, explicit individual browsing, dealer registration/login and phone verification. Existing authenticated users proceed to Home. Email/dealer links select the intended mode and account type. Pending email confirmation now hides the registration form; stage changes scroll to the top. Public vehicle advertising links remain directly accessible; browsing does not grant publishing permissions.

4. **Individual registration — implemented.** Email/password remain the account credentials; mobile is captured and validated during registration and synced to the profile. Name is now optional for individuals and remains required as a legal name for dealers. Existing mobile validation/metadata regression checks passed. Name, account choice and mobile are on the registration form; there is no separate profile-edit requirement.

5. **Dealer registration — simplified.** Removed optional DOB, gender, address, state/city, CAC, selfie, business document, car-lot photo, utility bill and banking inputs from the signup UI. Retained legal name, required mobile, business name, dealer type, NIN, email and password. Existing backend fields remain compatible with previous accounts. NIN explanation distinguishes registration from provider verification. NIN is no longer persisted in the local registration draft. Successful signup does not itself award a verified badge.

6. **Chassis/VIN — existing streamlined implementation checked.** The listing flow already supports a single optional VIN/chassis identifier rather than requiring both. Existing `202611180001_optional_vehicle_identity.sql` removes mandatory identification while retaining uniqueness checks for supplied identifiers. Preserve photo duplicate checks. This task's single-identifier UI/migration predates this turn; confirm that migration is applied to the target backend.

7. **Update notifications — implemented; release publishing pending.** Added an app-open/foreground update notice using the new public read-only `app_releases` table. It compares Android version code/iOS build number, offers Update now/Later, restricts links to app-store HTTPS URLs and reports store-link failure. Missing metadata/network failures leave app access available. Apply the migration and publish metadata only when that release is actually downloadable. Older binaries without this component cannot acquire the prompt until they install this version. Update availability requires connectivity.

8. **Back/scroll behavior — targeted fixes implemented.** Auth Back now returns from PIN confirmation to registration and walks backward through password recovery. Android hardware Back uses the same behavior while Auth is focused. Stage changes scroll into view; keyboard-aware forms remain in place. Vehicle detail opened from an external advertisement now returns Home when there is no navigation history. Existing listing form back/cancel behavior was preserved. Complete physical-device checks for all modals, keyboard states, editing, draft recovery and retry; this is not a claim that every navigation path has been manually tested.

9. **Upload date — implemented.** Added labeled upload dates to vehicle detail, offer cards and all three VehicleCard layouts. Dates use the saved listing creation date, formatted for Nigerian readers.

10. **Listings/landing variety — implemented.** Home now starts with 12 recent vehicles, adds 12 near the scroll end and provides a Load more action. It no longer stops at six. The existing data hook retrieves server rows in 500-row pages; Home progressively renders those results (this is not server-side cursor pagination). Discovery images are selected from a randomized ordering of available vehicles on each Home mount, capped at 12; loading/error/retry states were added. Very large inventories may still benefit from migrating the shared hook to server-side filtered pagination.

11. **Website/advertisement experience — layout changes implemented; visual acceptance pending.** Web Home uses a centered width up to 1200px. Vehicle pages use up to 1120px, a responsive hero up to 520px tall, larger content padding and upload-date context. Hero paging width follows viewport resizing. Advertisement detail routes still open directly and have a safe Back fallback. Web export passed; desktop/mobile browser visual and social-link acceptance checks remain. The website has not been deployed.

12. **Collective testing — automated portion performed; team test pending.** Added the acceptance checklist below. Local regression scripts passed for marketplace behavior, email PINs and signup retry isolation. Type checking and bundle results are recorded at the end. A collective human test cannot be completed in this workspace; do it with the release candidate before the market push.

## Backend/release rollout

Apply `supabase/migrations/202612010001_review_security_and_releases.sql` after the repository's earlier migrations, and deploy `supabase/functions/verify-dealer-identity`. Configure live Dojah credentials server-side. Enable Supabase Phone Auth with the intended SMS provider and delivery/rate limits. No provider secrets belong in the client.

After version 18 is available in Google Play, publish metadata using an administrator connection:

```sql
insert into public.app_releases (platform, version_code, version_name, store_url)
values ('android', 18, '18.0.0', 'https://play.google.com/store/apps/details?id=com.bstokunbo')
on conflict (platform) do update set
  version_code = excluded.version_code, version_name = excluded.version_name,
  store_url = excluded.store_url, updated_at = now();
```

This row advertises 18 to future update-capable versions below 18; version 18 should not prompt itself. Later releases need a larger version code. iOS release numbering was preserved; add iOS metadata only for a separately available iOS release.

Android version is updated in both `android/app/build.gradle` and `app.json`, from 17/17.0.0 to 18/18.0.0. No store upload, backend deployment or signed release build was performed in this task.

## Collective acceptance checklist

Record tester, device/OS/browser, result and evidence for each numbered case:

1. NIN: invalid input, provider rejection, valid matching live identity, wrong legal name, unavailable provider, sandbox and unauthorized status writes; only a genuine live check earns a badge. Changing identity invalidates the badge.
2. Email/SMS: signup, login, correct/wrong/expired OTP, resend, rate limits, offline recovery, email password reset; ensure no duplicate accounts are accidentally created.
3. Fresh install: all gateway choices; returning session; logout; direct vehicle link; restricted publishing/favorites when unsigned.
4. Individual registration: required email/password/mobile, optional name, invalid mobile and saved profile phone after confirmation.
5. Dealer signup: required fields, no optional clutter, interrupted signup and NIN verification after account confirmation.
6. Publish with no identifier, only chassis, only VIN, duplicate supplied identifier and duplicate photo. Confirm backend migration state.
7. Release metadata above/equal/below installed version; app foreground; Later; valid store link; offline/missing row; no prompt for an unreleased build.
8. Back on every auth stage, Android hardware Back, keyboard open, cancel, listing editor, gallery, external detail, interrupted upload and restored draft.
9. Verify dates on every card variant/detail against database creation dates.
10. Scroll past 6, 12, 24 and 36 vehicles; load-more fallback; randomized discovery on remount; empty/error states and retry.
11. Open advertised links on small phone, tablet and desktop widths; resize hero; inspect spacing, photos, price, call/WhatsApp/share and Home fallback.
12. Have marketing, a buyer, a dealer and a developer complete the entire journey; log failures and retest fixes before sign-off.

## Local validation results

- `npx tsc --noEmit`: passed after regenerating Expo route declarations for the new screen. Also fixed the existing Favorites query cast and missing mock seller IDs that initially prevented type checking.
- `npx expo lint`: passed.
- `node scripts/check-marketplace.cjs`: passed.
- `node scripts/check-email-pin.cjs`: passed.
- `node scripts/check-signup-pin-retry.cjs`: passed.
- Web production export: passed, including the final auth/date/spacing changes; output `/tmp/bstokunbo-review-web-final`.
- Android JavaScript/Hermes export: passed; output `/tmp/bstokunbo-review-android`. This is a bundle validation, not a signed APK/AAB or device test.
- `git diff --check`: passed.
- SQL migration, live Dojah, real email/SMS delivery, website deployment and collective/device acceptance: not executed.
