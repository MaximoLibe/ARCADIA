const { defineConfig, devices } = require('@playwright/test');

const PUERTO = 4173;

module.exports = defineConfig({
  testDir: './pruebas',
  // El juego dibuja en 3D sin placa de video en GitHub Actions: es lento, así que una prueba por vez y con margen.
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 30_000 },
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1024, height: 640 },
    baseURL: `http://127.0.0.1:${PUERTO}`,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  webServer: {
    command: `npx http-server . -p ${PUERTO} -a 127.0.0.1 -c-1 --silent`,
    url: `http://127.0.0.1:${PUERTO}/index.html`,
    reuseExistingServer: !process.env.CI,
  },
});
