const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  timeout: 45_000,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:3002',
    // Existing gameplay QA fixtures use the original English labels. The
    // dedicated locale spec overrides this to exercise fresh Korean default.
    storageState: {cookies:[],origins:[{origin:'http://127.0.0.1:3002',localStorage:[{name:'santajump.language.v1',value:'en'}]}]},
    launchOptions: {
      executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
      args: ['--disable-dev-shm-usage'],
    },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'mobile-emulation', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' } },
  ],
  webServer: {
    command: 'node scripts/build.mjs --preview',
    url: 'http://127.0.0.1:3002',
    reuseExistingServer: false,
  },
});
