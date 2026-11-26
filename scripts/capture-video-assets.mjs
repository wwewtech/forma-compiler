import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const OUT = 'videos/forma-tour/assets';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();

async function shoot(name, { width = 1920, height = 1080, theme = 'light', prepare, scale = 2 } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
  });
  const page = await context.newPage();
  await page.addInitScript((mode) => {
    localStorage.setItem('forma.settings.v1', JSON.stringify({
      theme: mode, fontSize: 14, lineNumbers: true, wordWrap: false,
      minimap: true, activeLineHighlight: true, autoRun: false,
      showPipelineStatus: true, indentSize: 2, tabSize: 2,
    }));
    localStorage.removeItem('forma.workspace.v1');
  }, theme);

  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(700);

  if (prepare) await prepare(page);

  // Убираем всплывающие уведомления и фокус-обводки — кадр должен быть чистым.
  await page.evaluate(() => {
    document.querySelectorAll('.toast').forEach((el) => el.remove());
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  await page.waitForTimeout(350);

  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log('captured', name);
  await context.close();
}

// 1. Главный экран, лексер, светлая тема
await shoot('ui-light-lexer', {
  prepare: async (page) => {
    await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
    await page.waitForTimeout(400);
  },
});

// 2. Тёмная тема, отладчик
await shoot('ui-dark-interpreter', {
  theme: 'dark',
  prepare: async (page) => {
    await page.locator('.stage-tab', { hasText: /Выполнение/ }).click();
    await page.waitForTimeout(600);
  },
});

// 3. Дерево разбора
await shoot('ui-syntax-tree', {
  prepare: async (page) => {
    await page.locator('.stage-tab', { hasText: /Синтаксис/ }).click();
    await page.waitForTimeout(400);
    await page.locator('.toolbar-controls .text-button', { hasText: 'Развернуть' }).click();
    await page.waitForTimeout(600);
  },
});

// 4. Таблицы лексера
await shoot('ui-tables', {
  prepare: async (page) => {
    await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
    await page.waitForTimeout(300);
    await page.locator('.segmented-tabs button', { hasText: 'Таблицы' }).click();
    await page.waitForTimeout(600);
  },
});

// 5. Семантика
await shoot('ui-semantic', {
  prepare: async (page) => {
    await page.locator('.stage-tab', { hasText: /Семантика/ }).click();
    await page.waitForTimeout(500);
  },
});

// 6. ПОЛИЗ
await shoot('ui-poliz', {
  prepare: async (page) => {
    await page.locator('.stage-tab', { hasText: /ПОЛИЗ/ }).click();
    await page.waitForTimeout(500);
  },
});

// 7. Ошибка компиляции
await shoot('ui-error', {
  prepare: async (page) => {
    await page.locator('[data-preset-id="err-sem-type-mismatch"]').click();
    await page.waitForTimeout(900);
  },
});

// 8. Настройки
await shoot('ui-settings', {
  prepare: async (page) => {
    await page.keyboard.press('Control+,');
    await page.waitForTimeout(700);
  },
});

// 9. Библиотека крупным планом (только сайдбар + часть)
await shoot('ui-library', {
  prepare: async (page) => {
    await page.evaluate(() => {
      document.querySelector('.desktop-rail')?.style.setProperty('width', '380px');
    });
    await page.waitForTimeout(400);
  },
});

await browser.close();
console.log('done');
