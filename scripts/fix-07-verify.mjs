import { chromium } from 'playwright';

const URL = 'http://127.0.0.1:4173/';
const browser = await chromium.launch();

const fresh = async () => {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(700);
  return page;
};

const resetFocus = async (page) => {
  await page.evaluate(() => { document.activeElement?.blur(); document.body.focus(); });
  await page.waitForTimeout(200);
};

const active = (page) =>
  page.evaluate(() => {
    const a = document.activeElement;
    return {
      isEditor: a?.classList?.contains('code-editor') === true,
      isProgram: a?.classList?.contains('program-item') === true,
      presetId: a?.getAttribute?.('data-preset-id') ?? null,
      label: (a?.getAttribute?.('aria-label') || a?.textContent || '').trim().slice(0, 36),
      cls: String(a?.className ?? '').slice(0, 50),
    };
  });

const code = (page) => page.evaluate(() => document.querySelector('.code-editor').value);

const tabToEditor = async (page, max = 80) => {
  for (let i = 1; i <= max; i += 1) {
    await page.keyboard.press('Tab');
    if ((await active(page)).isEditor) return i;
  }
  return null;
};

// ── 1. Tab до редактора, 3 попытки ────────────────────────────────
const tabCounts = [];
for (let i = 0; i < 3; i += 1) {
  const page = await fresh();
  await resetFocus(page);
  tabCounts.push(await tabToEditor(page));
  await page.close();
}
console.log('Tab до редактора (3 попытки):', JSON.stringify(tabCounts));

// ── 2. Список = одна позиция в Tab ────────────────────────────────
{
  const page = await fresh();
  const info = await page.evaluate(() => {
    const items = [...document.querySelectorAll('.program-item')];
    return { total: items.length, inTabOrder: items.filter((el) => el.tabIndex >= 0).length };
  });
  console.log('Программ в Tab-порядке:', JSON.stringify(info));
  await page.close();
}

// ── 3. Стрелки + Home/End, 3 попытки ──────────────────────────────
for (let i = 0; i < 3; i += 1) {
  const page = await fresh();
  await page.locator('.program-item').first().focus();
  await page.waitForTimeout(150);
  const first = await active(page);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(150);
  const down = await active(page);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(150);
  const down2 = await active(page);
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(150);
  const up = await active(page);
  await page.keyboard.press('End');
  await page.waitForTimeout(150);
  const end = await active(page);
  await page.keyboard.press('Home');
  await page.waitForTimeout(150);
  const home = await active(page);
  // Tab из списка дальше
  await page.keyboard.press('End');
  await page.waitForTimeout(150);
  let tabOut = null;
  for (let k = 1; k <= 10; k += 1) {
    await page.keyboard.press('Tab');
    const a = await active(page);
    if (a.isEditor) { tabOut = k; break; }
    if (!a.isProgram) { tabOut = `не редактор, а «${a.label}» (${a.cls})`; break; }
  }
  console.log(
    `Попытка ${i + 1}: старт «${first.label}» →↓ «${down.label}» →↓ «${down2.label}» →↑ «${up.label}» →End «${end.label}» →Home «${home.label}»; Tab после End → ${tabOut}`,
  );
  await page.close();
}

// ── 4. Enter и Space выбирают программу ───────────────────────────
for (let i = 0; i < 3; i += 1) {
  const page = await fresh();
  const before = await code(page);
  await page.locator('.program-item').nth(2).focus();
  await page.waitForTimeout(150);
  const focused = await active(page);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);
  const afterEnter = await code(page);
  const enterOk = before !== afterEnter;

  // Space на другой программе
  await page.locator('.program-item').nth(6).focus();
  await page.waitForTimeout(150);
  const f2 = await active(page);
  await page.keyboard.press('Space');
  await page.waitForTimeout(700);
  const afterSpace = await code(page);
  const spaceOk = afterSpace !== afterEnter;
  console.log(`Enter-попытка ${i + 1}: Enter на «${focused.label}» → изменился ${enterOk}; Space на «${f2.label}» → изменился ${spaceOk}`);
  await page.close();
}

// ── 5. Клик мышью ────────────────────────────────────────────────
for (let i = 0; i < 3; i += 1) {
  const page = await fresh();
  const before = await code(page);
  await page.locator('.program-item').nth(4).click();
  await page.waitForTimeout(700);
  const after = await code(page);
  const activeCount = await page.locator('.program-item.is-active').count();
  const activeLabel = await page.locator('.program-item.is-active').first().textContent();
  // подсветка видима?
  const visible = await page.locator('.program-item.is-active').first().isVisible();
  console.log(`Клик-попытка ${i + 1}: код изменился ${before !== after}, .is-active=${activeCount}, видим=${visible}, «${activeLabel?.trim().slice(0, 30)}»`);
  await page.close();
}

// ── 6. Поиск ─────────────────────────────────────────────────────
for (let i = 0; i < 3; i += 1) {
  const page = await fresh();
  const all = await page.locator('.program-item').count();
  await page.locator('.rail-search input').fill('Евклид');
  await page.waitForTimeout(500);
  const filtered = await page.locator('.program-item').count();
  const tabbableAfterFilter = await page.evaluate(() =>
    [...document.querySelectorAll('.program-item')].filter((el) => el.tabIndex >= 0).length,
  );
  await page.locator('.rail-search input').fill('');
  await page.waitForTimeout(400);
  const restored = await page.locator('.program-item').count();
  console.log(`Поиск-попытка ${i + 1}: ${all} → «Евклид» ${filtered} (в Tab ${tabbableAfterFilter}) → очистка ${restored}`);
  await page.close();
}

// ── 7. Фокус-обводка видна ───────────────────────────────────────
{
  const page = await fresh();
  await page.locator('.program-item').nth(1).focus();
  await page.waitForTimeout(150);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(250);
  const style = await page.evaluate(() => {
    const a = document.activeElement;
    const cs = getComputedStyle(a);
    return { cls: a.className, outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, outlineColor: cs.outlineColor, boxShadow: cs.boxShadow };
  });
  console.log('Обводка под фокусом:', JSON.stringify(style));
  await page.close();
}

await browser.close();
