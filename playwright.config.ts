import { existsSync } from 'node:fs';
import { chromium, defineConfig, devices } from '@playwright/test';

// Repli local : navigateur préinstallé si celui de la version du projet est absent.
const systemChromium = '/opt/pw-browsers/chromium';
const useSystemChromium = !existsSync(chromium.executablePath()) && existsSync(systemChromium);

export default defineConfig({
  testDir: 'e2e',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'off',
    launchOptions: useSystemChromium ? { executablePath: systemChromium } : {},
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: false,
  },
});
