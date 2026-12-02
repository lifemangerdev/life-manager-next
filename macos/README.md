# Life Manager App Usage for macOS

This menu bar companion records time in the frontmost Mac app while it is running. It pauses after five minutes without input and during screen sleep, system sleep, and inactive user sessions. It uses app names and elapsed time. Local totals are stored in `~/Library/Application Support/Life Manager App Usage/usage.json`.

1. Extract the ZIP and move **Life Manager App Usage.app** into Applications.
2. Open the app and click the bar chart in the menu bar.
3. Select **Today** or **Yesterday** to see apps ranked by time. Use **Pause tracking** or **Quit App Usage** to stop tracking.

Tracking starts when the companion opens. To start it at sign-in, add it to **System Settings → General → Login Items & Extensions**. It does not require Accessibility or Screen Recording permission.

## Sync to Life Manager

Open **Life Manager** from the companion’s menu, sign in, and choose **Sync this Mac** in **Time Tracker → App usage**. The companion updates the account while it is running, including when the Life Manager window is closed. Look for **Mac app usage** in the same tab on other devices. **Stop syncing this Mac** stops future updates from the companion.

## Build

On a Mac with the Xcode command-line tools, run `./macos/build.sh /path/to/output`. The app supports Intel and Apple silicon on macOS 12 and later. This build is ad hoc signed for local use. Public distribution requires Developer ID signing and notarization.
