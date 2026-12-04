# Android release 16

Package: `com.bstokunbo`; version name: `16.0.0`; version code: `16`.

Gallery selection uses Expo ImagePicker's Android system photo picker for vehicle
photos, videos, dealer documents and selfies. Android no longer requests broad
gallery access before opening the picker. Camera and microphone permissions remain
available for capturing listing media. Selected files still use the existing
validated, sequential upload flow.

Both the native manifest and Expo `android.blockedPermissions` remove
`READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO`, `READ_MEDIA_VISUAL_USER_SELECTED`,
`READ_EXTERNAL_STORAGE` and `WRITE_EXTERNAL_STORAGE`, including declarations
contributed by dependencies.

Build with the existing release keystore:

```sh
cd android
JAVA_HOME=/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home ./gradlew :app:bundleRelease --offline
```

Artifact: `android/app/build/outputs/bundle/release/app-release.aab`.

Built successfully on 3 November 2026 (56.9 MiB). JAR signature verification
passed using the existing release certificate. The final AAB manifest contains
`com.bstokunbo`, version `16.0.0`, and none of the five blocked permissions;
the merged release manifest confirms version code `16`. ESLint and
`node scripts/check-marketplace.cjs` passed. Physical-device upload testing
has not been performed. Upload to Play Console was omitted at the user's request.

SHA-256: `b6a07542c2f8c1036a74ca5985fa78d925ddefacb8ea807f2f90fb0de1fc094b`.

Before submission, verify the finished bundle's version, signature and permissions.
On an Android device, select and upload multiple photos and a video, cancel the
picker, and take a photo/record a video. Device upload validation requires a signed-in
seller account and a unique VIN/chassis number.

In Play Console, replace affected bundles in every active track identified by the
photo/video policy issue, not just production. Remove older affected bundles from
the submission. Check Publishing overview for any remaining blockers before
sending changes for review. A locally built bundle alone does not clear the console
issue or guarantee review approval.
