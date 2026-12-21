import type { CapacitorConfig } from '@capacitor/cli';

const sub = 'bek-ai-omega';
const config: CapacitorConfig = {
  appId: 'uz.bekai.app',
  appName: 'BEK AI',
  webDir: 'dist',
  server: {
    url: `https://${sub}.vercel.app`,
    cleartext: true,
    androidScheme: 'https',
  },
};

export default config;
