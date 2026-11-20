import type { CapacitorConfig } from '@capacitor/cli';

// The Android app opens the live website (so every update reaches the phone by itself, with no new APK), with the
// phone's features (spoken reminders, alarms, text to speech) still available to it. Offline, the site's service worker
// (public/sw.js) serves the copy it last loaded, and the data from the phone's own copy (lib/offline). If it has never
// loaded, offline.html (bundled from out/) says so and tries again. A new APK is only needed when native code changes.
const APP_URL = 'https://life-manager-next.vercel.app';
const config: CapacitorConfig = {
  appId: 'com.lifemanager.app',
  appName: 'Life Manager',
  webDir: 'out',
  server: { url: APP_URL, cleartext: false, errorPath: 'offline.html' },
  // useLegacyBridge: location updates keep coming after 5 minutes in the background (📍 Location history)
  android: { allowMixedContent: false, useLegacyBridge: true },
};

export default config;
