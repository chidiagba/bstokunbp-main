# Vehicle duplicate protection

Update, 18 November 2026: `202611180001_optional_vehicle_identity.sql` removes the VIN/chassis requirement. The listing form no longer collects identifiers, and listings can be created or edited without one. Previously supplied identifiers remain private and unique; older clients that submit identifiers still receive format and duplicate checks. Listings without an identifier do not receive VIN-based duplicate protection. The description below records the original October behavior, superseded by this update. `check-optional-vehicle-identity.sql` checks inserts and edits using only temporary rows and rolls back.

Applied `supabase/migrations/202610310001_unique_vehicle_identity.sql` to the linked BSTOKUNBO project on 31 October 2026. Verified migration history, enabled trigger, global unique constraint, identifier RLS and restricted grants. All 421 existing listings were preserved; 421 await seller-supplied identifiers. No identifiers were fabricated or backfilled.

Release the updated Android/iOS app: older versions cannot create new listings without an identifier now that the migration is active.

New listings require a VIN or chassis number. Spaces and hyphens are ignored, and letters are normalized to uppercase. A database unique constraint covers all sellers and serializes simultaneous inserts. An authenticated availability check gives feedback before media uploads. The public input column is cleared before persistence; identifiers are readable only by their listing's seller through RLS.

An existing listing without an identity remains readable; the next edit requires the identifier. Existing inventory needs backfilling from seller-supplied identifiers to receive duplicate protection. Deleting a listing releases its identifier so a later seller can list the vehicle. Conflicting listings require the existing listing to be removed first.

This matches supplied identifiers; it does not verify ownership or detect a deliberately false/different identifier, reused photos, or legacy listings without identifiers.

Validation: `scripts/check-vehicle-duplicates.sql` covers normalization, cross-account conflicts, edit exclusion, private reads, invalid/missing identifiers, direct-write denial, identity replacement rollback and deletion. Run only in a disposable PostgreSQL database with two fixture auth users matching the UUIDs in the script (or a minimal auth.uid() test stub). The tests roll back their fixtures. Simultaneous inserts were also tested in a local PostgreSQL instance.
