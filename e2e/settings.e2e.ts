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
  const color = () => page.locator('h1').evaluate(e => getComputedStyle(e).color);
  const before = await color();
  await button(page, '設定').click();
  await pick(page, '背景', '夕日と海岸');
  await button(page, 'もどる').click();
  expect(before).toBe('rgb(49, 84, 75)');
  expect(await color()).toBe('rgb(107, 47, 69)');
});
