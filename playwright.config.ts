import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts',
  fullyParallel: true,
  // CIでは描画が遅く、ゲーム内の時間が実際の数分の1の速さでしか進まないことがある
  timeout: 90_000,
  use: { baseURL: 'http://127.0.0.1:5197' },
  projects: [
    { name: 'pc-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'android-chromium', use: { ...devices['Pixel 7'] } },
    { name: 'iphone-webkit', use: { ...devices['iPhone 15'] } },
  ],
  webServer: {
    command: 'npx vite --port 5197 --strictPort --host 127.0.0.1',
    url: 'http://127.0.0.1:5197',
    reuseExistingServer: true,
  },
});
