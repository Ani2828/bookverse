import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.bookverse.reader',
  appName: 'BOOKVERSE',
  webDir: 'capacitor-web',
  server: {
    url: 'https://bookverse-alpha-henna.vercel.app',
    cleartext: false,
  },
};

export default config;
