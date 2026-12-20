import { withHouse } from '../scripts/browser.js';
await withHouse(
  async (page) => {
    const snap = async (n) => {
      await page.waitForTimeout(400);
      await page.screenshot({ path: '/tmp/view' + n + '.jpg', quality: 85 });
    };
    await snap(0);
    await page.click('#exterior');
    await snap(3);
    await page.selectOption('#destination', '22');
    await page.click('#third');
    await snap(1);
    await page.keyboard.press('Escape');
    await page.click('#endWalk');
    await page.click('#orb');
    await snap(2);
  },
  { viewport: { width: 1240, height: 800 } },
);
