import { defineConfig, devices } from '@playwright/test';

const ci = !!process.env.CI;

// Aplikacija mora že teči. Lokalno je to `npm start` v frontendu (:4200, /api gre prek proxyja),
// v CI pa zgrajen frontend iz artefakta in backend jar (glej job E2E v .github/workflows/ci-cd.yml).
export default defineConfig({
  testDir: './testi',
  // Testi si podatke pripravijo sami z enoličnimi oznakami, zato so neodvisni. En delavec, da se
  // zapisi v bazo ne prepletajo in je posnetek padlega testa enak ob vsakem zagonu.
  workers: 1,
  forbidOnly: ci,
  // Brez ponovnih poskusov: test, ki pade, mora podreti preverjanje.
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'porocilo' }],
    ['json', { outputFile: 'rezultati.json' }],
  ],
  // Posnetki in sledi padlih testov (artefakt e2e-posnetki v CI)
  outputDir: 'rezultati',
  use: {
    baseURL: process.env.E2E_URL ?? 'http://localhost:4200',
    locale: 'sl-SI',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
