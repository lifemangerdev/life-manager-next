import type { CapacitorConfig } from '@capacitor/cli';

// The Android app wraps the static build in out/ (npm run build:mobile); data is saved to Supabase, like the website.
const config: CapacitorConfig = {
  appId: 'com.lifemanager.app',
  appName: 'Life Manager',
  webDir: 'out',
  android: { allowMixedContent: false },
};

export default config;
