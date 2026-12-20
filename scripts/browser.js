import { chromium } from 'playwright';
import { serve } from './server.js';
import { existsSync } from 'node:fs';
export async function withHouse(fn, options = {}) {
  const server = await serve();
  let browser;
  try {
    browser = await chromium.launch({
      channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
      args: ['--enable-unsafe-swiftshader'],
    });
    const page = await browser.newPage(options);
    const errors = [];
    page.on('pageerror', (err) => {
      errors.push(err);
      console.error(err);
    });
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(new Error(m.text()));
    });
    const download = async (selector) => {
      const [file] = await Promise.all([
        page.waitForEvent('download'),
        page.locator(selector).evaluate((el) => el.click()),
      ]);
      return file;
    };
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [] }),
    );
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.waitForSelector('#walk');
    await fn(page, download);
    if (errors.length) throw errors[0];
  } finally {
    await browser?.close();
    server.close();
  }
}
