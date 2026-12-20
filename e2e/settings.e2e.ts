import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const choices = (page: Page, title: string) => page.getByRole('group', { name: title });
const pick = (page: Page, title: string, name: string) => choices(page, title).getByRole('button', { name }).click();
const level = (page: Page, name: string) => page.locator('.level', { hasText: name });
const app = (page: Page) => page.locator('#app');
const look = (page: Page) =>
  app(page).evaluate(({ dataset: { person, animal, back } }) => [person, animal, back].join(' '));
/** 難易度選択へ戻った直後は、難易度ボタンが反応しない */
const startEasy = async (page: Page) => {
  await page.waitForTimeout(600);
  await expect(async () => {
    await level(page, 'easy').click({ timeout: 500 });
    await expect(page.locator('.pause')).toBeVisible({ timeout: 500 });
  }).toPass();
};

let errors: string[];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/');
});
test.afterEach(() => expect(errors).toEqual([]));

test('選んだ見た目がゲームに反映され、開き直しても残る', async ({ page }) => {
  expect(await look(page)).toBe('farmer cat wall');
  await button(page, '設定').click();
  await pick(page, 'キャラクター', 'ばあば');
  await pick(page, '動物', 'パンダ');
  await pick(page, '背景', '夕日と海岸');
  await expect(choices(page, '動物').getByRole('button', { pressed: true })).toHaveText('パンダ');
  await button(page, 'もどる').click();
  await startEasy(page);
  expect(await look(page)).toBe('grandma panda beach');

  await page.reload();
  await expect(page.locator('.title')).toBeVisible();
  expect(await look(page)).toBe('grandma panda beach');
  await button(page, '設定').click();
  await expect(choices(page, 'キャラクター').getByRole('button', { pressed: true })).toHaveText('ばあば');
});

test('おまかせは「最初から」で必ず変わり、一時停止と再開では変わらない', async ({ page }) => {
  await button(page, '設定').click();
  for (const title of ['キャラクター', '動物', '背景']) await pick(page, title, 'おまかせ');
  await button(page, 'もどる').click();
  await startEasy(page);
  const first = (await look(page)).split(' ');
  await page.locator('.pause').click();
  await button(page, 'つづける').click();
  await expect(page.locator('.countdown')).toBeVisible();
  expect((await look(page)).split(' ')).toEqual(first);
  await page.locator('.pause').click();
  await button(page, '最初から').click();
  await expect(page.locator('.pause')).toBeVisible();
  const second = (await look(page)).split(' ');
  second.forEach((value, i) => expect(value).not.toBe(first[i]));
});

test('幅320pxでも、横にはみ出さず最後の項目まで選べる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await button(page, '設定').click();
  await pick(page, '背景', '朝の山と草原');
  await page.getByRole('button', { name: '音: オフ' }).click();
  await expect(page.getByRole('button', { name: '音: オン' })).toBeVisible();
  expect(await page.locator('.settings').evaluate(e => e.scrollWidth - e.clientWidth)).toBe(0);
  expect(await app(page).getAttribute('data-back')).toBe('meadow');
  // 下まで見た後も、上に戻らずに閉じられる
  await expect(button(page, 'もどる')).toBeInViewport({ ratio: 1 });
});

test('「もどる」を連打しても、ゲームも設定も始まらない', async ({ page }) => {
  await button(page, '設定').click();
  const box = (await button(page, 'もどる').boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.click(x, y);
  await page.waitForTimeout(100);
  await page.mouse.click(x, y);
  await page.waitForTimeout(100);
  await expect(page.locator('.title')).toBeVisible();
});

test('Escで設定からタイトルへ戻る', async ({ page }) => {
  await button(page, '設定').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.title')).toBeVisible();
});

test('背景に合わせて文字の色が変わる', async ({ page }) => {
  await expect(page.locator('h1')).toHaveCSS('color', 'rgb(49, 84, 75)');
  await button(page, '設定').click();
  await pick(page, '背景', '夕日と海岸');
  await button(page, 'もどる').click();
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('h1')).toHaveCSS('color', 'rgb(107, 47, 69)');
});

test('設定を開いた直後のタップでは、選んだ見た目が変わらない', async ({ page }) => {
  const panda = choices(page, '動物').getByRole('button', { name: 'パンダ' });
  // テスト側の遅れに左右されないよう、表示された瞬間にページの中で押す
  await page.evaluate(() => new Promise<void>(done => {
    document.querySelector<HTMLElement>('.open-settings')!.click();
    const tapWhenShown = () => {
      if (document.querySelector<HTMLElement>('.settings')!.hidden) return requestAnimationFrame(tapWhenShown);
      const all = [...document.querySelectorAll<HTMLElement>('.choices-animal .choice')];
      all.find(e => e.textContent === 'パンダ')!.click();
      done();
    };
    tapWhenShown();
  }));
  expect(await look(page)).toBe('farmer cat wall');
  await panda.click();
  expect(await look(page)).toBe('farmer panda wall');
});

test('設定を下まで動かしても、見出しの上に隙間ができない', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await button(page, '設定').click();
  await expect(page.locator('.settings h2')).toBeFocused();
  await page.locator('.settings').evaluate(e => e.scrollTo(0, e.scrollHeight));
  expect((await page.locator('.settings header').boundingBox())!.y).toBe(0);
});

test('別のタブで変えた見た目が混ざっても、選んだとおりに表示される', async ({ page, context }) => {
  await button(page, '設定').click();
  const other = await context.newPage();
  await other.goto('/');
  await button(other, '設定').click();
  await pick(other, '動物', 'パンダ');
  await other.close();
  await pick(page, 'キャラクター', 'ばあば');
  expect(await look(page)).toBe('grandma panda wall');
  await pick(page, '動物', '猫');
  expect(await look(page)).toBe('grandma cat wall');
});

test('キーボードのフォーカスが、設定の開閉で失われない', async ({ page }) => {
  await button(page, '設定').click();
  await expect(page.locator('.settings h2')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.title')).toBeVisible();
  await expect(button(page, '設定')).toBeFocused();
});

test('タイトルの足場も、背景に合わせた色になる', async ({ page }) => {
  const ledge = page.locator('.title-animals');
  await expect(ledge).toHaveCSS('border-bottom-color', 'rgb(217, 199, 174)');
  await button(page, '設定').click();
  await pick(page, '背景', '夕日と海岸');
  await button(page, 'もどる').click();
  await expect(ledge).toBeVisible();
  await expect(ledge).toHaveCSS('border-bottom-color', 'rgb(181, 127, 112)');
});

test('最初のフレームを描く前から、タイトル以外の画面は押せない', async ({ page }) => {
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await page.reload();
  await expect(page.locator('.title')).toBeVisible();
  await expect(page.locator('.settings')).toBeHidden();
  await expect(page.locator('.dim:visible')).toHaveCount(0);
});
