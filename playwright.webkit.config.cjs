const { defineConfig, devices } = require('@playwright/test');

module.exports=defineConfig({
  testDir:'./tests',
  testMatch:['i18n.spec.cjs','webkit-touch-smoke.spec.cjs'],
  timeout:60_000,
  workers:1,
  use:{baseURL:'http://127.0.0.1:3002'},
  projects:[{name:'iphone-webkit',use:{...devices['iPhone 13'],browserName:'webkit'}}],
  webServer:{
    command:'node scripts/build.mjs --preview',
    url:'http://127.0.0.1:3002',
    reuseExistingServer:false,
  },
});
