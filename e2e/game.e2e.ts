import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) => page.getByRole('button', { name });
const level = (page: Page, name: string) => page.locator('.level', { hasText: name });
const pause = (page: Page) => page.locator('.pause');
const countdown = (page: Page) => page.locator('.countdown');
const fire = (page: Page, type: 'blur' | 'focus') =>
  page.evaluate(t => void window.dispatchEvent(new Event(t)), type);

let errors: string[];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  // 乱数を固定すると、うんちは必ず左端の列に落ちる
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.goto('/');
});
test.afterEach(() => expect(errors).toEqual([]));

test('1回で始まり、拾った記録が難易度ごとに残り、もう一回遊べる', async ({ page }) => {
  await level(page, 'easy').click();
  await expect(pause(page)).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('poo-sweeper:v1')), { timeout: 30_000 })
    .toContain('"easy":1');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText('★ 自己ベスト更新！')).toBeVisible({ timeout: 40_000 });
  await button(page, 'もう一回').click();
  await expect(pause(page)).toBeVisible();

  await page.reload();
  await expect(level(page, 'easy')).toContainText(/ベスト \d/);
  await expect(level(page, 'hell')).toContainText('ベスト -');
});

test('「難易度選択へ」を連打しても、ゲームは始まらない', async ({ page }) => {
  await level(page, 'easy').click();
  await pause(page).click();
  const box = (await button(page, '難易度選択へ').boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.click(x, y);
  await page.waitForTimeout(100);
  await page.mouse.click(x, y);
  await page.waitForTimeout(100);
  await expect(page.locator('.title')).toBeVisible();
});

test('画面を離れると止まり、戻ると自動で数え始める', async ({ page }) => {
  await level(page, 'easy').click();
  await fire(page, 'blur');
  await expect(button(page, 'つづける')).toBeVisible();
  await fire(page, 'focus');
  await expect(countdown(page)).toHaveText('3');
  await expect(countdown(page)).toBeHidden({ timeout: 20_000 });
  await expect(pause(page)).toBeVisible();
});

test('戻るときのクリックが、そのままボタンに効く', async ({ page }) => {
  await level(page, 'easy').click();
  await fire(page, 'blur');
  // テスト側の操作が遅れても結果が変わらないよう、戻った直後の押下はページの中で起こす
  await button(page, '難易度選択へ').evaluate(node => {
    window.dispatchEvent(new Event('focus'));
    setTimeout(() => node.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), 50);
  });
  await page.waitForTimeout(500);
  await button(page, '難易度選択へ').click({ timeout: 5_000 });
  await expect(page.locator('.title')).toBeVisible();
});

test('PCでは、別のアプリを使っている間に再開しない', async ({ page }, info) => {
  test.skip(info.project.name !== 'pc-chromium', 'スマホでは表示に戻った時点で再開する');
  await level(page, 'easy').click();
  await fire(page, 'blur');
  await page.evaluate(() => {
    document.hasFocus = () => false;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(500);
  await expect(button(page, 'つづける')).toBeVisible();
});

test('スマホでは、フォーカスの通知がなくても表示に戻れば再開する', async ({ page }, info) => {
  test.skip(info.project.name === 'pc-chromium');
  await level(page, 'easy').click();
  await fire(page, 'blur');
  await page.evaluate(() => {
    document.hasFocus = () => false;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(countdown(page)).toBeVisible();
});

test('大きさが変わった瞬間も、プレイ画面が空白にならない', async ({ page }) => {
  await level(page, 'easy').click();
  await expect(pause(page)).toBeVisible(); // 最初の描画が済むまで待つ
  await page.evaluate(() => {
    const w = window as unknown as { alphas: number[] };
    w.alphas = [];
    const canvas = document.querySelector('canvas')!;
    new ResizeObserver(() => {
      const pixel = canvas.getContext('2d')!.getImageData(canvas.width / 2, canvas.height / 2, 1, 1);
      w.alphas.push(pixel.data[3]!);
    }).observe(document.querySelector('#app')!);
  });
  await page.waitForTimeout(100);
  await page.setViewportSize({ width: 700, height: 400 });
  await page.waitForTimeout(200);
  const alphas = await page.evaluate(() => (window as unknown as { alphas: number[] }).alphas);
  expect(alphas.length).toBeGreaterThan(1);
  expect(alphas.every(a => a === 255)).toBe(true);
});

test('ノッチのある端末でも、暗い背景が画面全体を覆う', async ({ page }, info) => {
  test.skip(info.project.name !== 'android-chromium', 'ノッチを再現できるのはChromiumだけ');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34 } });
  await level(page, 'easy').click();
  // 余白の再現が効いていることの確認
  expect((await page.locator('#app').boundingBox())!.y).toBe(47);
  await pause(page).click();
  const { width, height } = page.viewportSize()!;
  expect(await page.locator('.dim:visible').boundingBox()).toEqual({ x: 0, y: 0, width, height });
});

test('タイトルは「うんちキャッチャー」で、幅320pxでも1行に収まる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await expect(page).toHaveTitle('うんちキャッチャー');
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toHaveText('うんちキャッチャー');
  const { lines, overflow } = await heading.evaluate(e => {
    const range = document.createRange();
    range.selectNodeContents(e);
    return { lines: range.getClientRects().length, overflow: e.scrollWidth - e.clientWidth };
  });
  expect([lines, overflow]).toEqual([1, 0]);
});

test('コピーライトは、タイトル画面の一番下にだけ出る', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const footer = page.getByRole('contentinfo');
  await expect(footer).toHaveText('© 2026 work-furukawa');
  await expect(footer).toBeInViewport({ ratio: 1 });
  const settings = (await page.getByRole('button', { name: '設定' }).boundingBox())!;
  expect((await footer.boundingBox())!.y).toBeGreaterThanOrEqual(settings.y + settings.height);

  // 高さが足りない横向きでも、動かせば読める
  await page.setViewportSize({ width: 568, height: 320 });
  await footer.scrollIntoViewIfNeeded();
  await expect(footer).toBeInViewport({ ratio: 1 });

  await page.getByRole('button', { name: /easy/ }).click();
  await expect(footer).toBeHidden();
});
