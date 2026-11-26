import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
await page.goto('file:///' + process.cwd().replace(/\\/g, '/') + '/scripts/icon-source.html');
await page.waitForTimeout(300);
await page.screenshot({ path: 'src-tauri/app-icon.png', omitBackground: true });
await browser.close();
console.log('icon written');
