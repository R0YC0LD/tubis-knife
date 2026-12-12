import { defineConfig, devices } from '@playwright/test';

const CI = !!process.env.CI;
const PORT = 4173;

export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  retries: CI ? 1 : 0,
  reporter: CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/tubis-knife/`,
    // Locally the installed Edge is used so no browser download is needed; CI installs Chromium.
    channel: CI ? undefined : 'msedge',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], channel: CI ? undefined : 'msedge' } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/tubis-knife/`,
    reuseExistingServer: !CI,
  },
});
