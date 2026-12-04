# Seller account and cancellation checks

Applied `202610310002_require_seller_account.sql` to the linked BSTOKUNBO database on 31 October 2026. The migration adds restrictive policies for listing insert/update and vehicle-media insert/update. Public browsing remains available. Registered-account ownership and storage-folder checks continue to apply. Anonymous Supabase sessions are explicitly excluded.

The `my-listings` route layout waits for authentication initialization and redirects guests to `/auth`, including direct links to create/edit. Client listing mutations and native/web media uploads also reject anonymous sessions. Release the updated Android/iOS app for the form guard and Cancel controls to reach installed users.

The listing form has a fixed Cancel control plus a bottom Cancel action. Unchanged forms close directly; unsaved changes prompt Keep editing / Discard. The same navigation guard covers Android Back and iOS navigation removal. Leaving is blocked while publication is in progress; successful publication bypasses the discard guard.

Validation: ESLint, native iOS/Android bundle export, `node scripts/check-marketplace.cjs` and disposable-PostgreSQL checks in `scripts/check-seller-account.sql` passed. The SQL tests require a disposable schema with fixture auth users or auth.uid()/auth.jwt() test stubs. Full-project TypeScript checking still reports unrelated pre-existing errors. Physical-device interaction checks remain necessary.
