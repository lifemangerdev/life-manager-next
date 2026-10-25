import type { CapacitorConfig } from '@capacitor/cli';

// The Android app wraps the static build in out/ (npm run build:mobile); data stays on the phone, like in the browser.
const config: CapacitorConfig = {
  appId: 'com.lifemanager.app',
  appName: 'Life Manager',
  webDir: 'out',
  android: { allowMixedContent: false },
};

export default config;
