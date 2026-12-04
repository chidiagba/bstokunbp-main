# Marketplace fixes — release checks

Local changes include password visibility, native sharing, Nigerian phone normalization,
full-screen photos and fraud warnings, upload validation and native binary transfer,
video previews/playback, live counts, combined-term search, and simplified dealer verification.

## Backend rollout

Review and apply `supabase/migrations/202609210001_marketplace_media_and_counts.sql`
to the intended project. It installs a public aggregate count function (no personal data),
sets image/video bucket limits to 10/100 MiB, accepts common camera formats including
MOV, and restricts new uploads to the signed-in user's storage folder. The app uses exact
REST counts until the aggregate function is installed.

Deploy the updated `verify-dealer-identity` function. It requires name, 11-digit NIN,
and business name; CAC is optional. Birth date is compared only when supplied. Provider
credentials and live mode must already be configured. This change does not bypass provider
verification or approve dealers merely because they supplied fields.

The code changes and migration have not been deployed by this task. The read-only live
check on 2026-09-21 returned 116 listings and 5 dealers; the aggregate RPC was not yet
installed. Anonymous bucket listing does not reveal storage quota or bucket configuration.
Check project storage capacity and configured global file-size limit in the Supabase dashboard.

## Validation

- `node scripts/check-marketplace.cjs`
- `npx tsc --noEmit`
- `npx expo export --platform web`
- On iOS and Android: select multiple gallery photos, take a camera photo, select/record
  an MP4/MOV video, preview, remove, and publish. Confirm uploaded images/videos open.
- Reject oversized photos (>10 MiB) and videos (>100 MiB) with a readable message.
- Interrupt connectivity during upload and retry: completed files should not upload again;
  the publish button should remain disabled while submitting.
- Tap photos in cards, listing detail, and the listing form; close full screen using the
  Close button or Android Back. Check the warning remains readable in each view.
- Toggle visibility in sign-in, registration, reset password, and password confirmation.
- Share a listing on both native platforms; open its link. Test the web clipboard fallback.
- Contact a seller whose saved phone number starts with 080/081/070/090/091, without +234.
- Search `2014 Mercedes Benz`, change the year, and return from Home with a new search.
- Register a dealer with name, NIN, business name and no CAC/physical office/documents.
  Use provider test credentials for verification; do not use real identity data for testing.

Implementation references: [Expo SDK 54 ImagePicker](https://docs.expo.dev/versions/v54.0.0/sdk/imagepicker/),
[Supabase standard uploads](https://supabase.com/docs/guides/storage/uploads/standard-uploads).
Large uploads currently use sequential native binary transfer; a failed transfer retries
that file from the start, not from a byte offset. Physical-device upload and live identity
verification still need the release checks above.

Local results: regression script and lint passed; web export passed. The repository-wide
TypeScript check still reports existing errors in `contexts/FavoritesContext.tsx`, missing
`sellerId` values in `mocks/vehicles.ts`, and Deno imports/globals included by the Expo
TypeScript configuration. No errors were reported in the changed app components/helpers.
The final web export and both Android/iOS JavaScript/Hermes bundle exports also completed
successfully. These are bundle checks, not signed store builds or physical-device tests.
