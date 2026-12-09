# FloofQuest Android app

A fullscreen portrait app: one WebView that runs the game from files packed inside the APK, so it plays offline.
The game files are copied in from the repo when you build (`copyGame` in `app/build.gradle`); nothing here needs
editing when the game changes. Just rebuild. The app's version comes from `FG.VERSION` in `data/alpha.js`.

## Build

Needs JDK 17+, Gradle 8.9+ and the Android SDK (platform 35, build tools 35).

1. `android/local.properties`: `sdk.dir=/path/to/android-sdk`
2. `android/keystore.properties` (never commit it, nor the `.jks` file):
   ```
   storeFile=/path/to/floofquest-release.jks
   storePassword=...
   keyAlias=floofquest
   keyPassword=...
   ```
3. From `android/`: `gradle assembleRelease`, which writes `app/build/outputs/apk/release/app-release.apk`.

**Keep the same key for every build.** Android only installs an update over the old app when both are signed
with the same key. A different key means uninstalling first, which deletes the saves (Gauntlet runs, scores).
Without `keystore.properties` the build uses a throwaway debug key.

## Install on a phone

Copy the APK to the phone and open it. Android asks to allow installs from that app (Files, Chrome, Discord...):
allow it once. Play Protect may warn about an unknown developer, because it isn't from the Play Store: tap "Install anyway".

## Notes

- The phone's Back button calls `FG.backButton()` (`js/main.js`). It closes what is open, or goes to the title screen.
  It never leaves a fight. On the title screen it puts the app in the background.
- The service worker is not used inside the app (it already has every file).
- "Export log" saves through `window.FloofApp.saveFile` (MainActivity's Bridge): to Downloads on Android 10+, the share sheet on older phones.
- For the Play Store later: build an `.aab` with `gradle bundleRelease`, using the same key.
