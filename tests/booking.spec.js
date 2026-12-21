import {test, expect} from '@playwright/test';

test('Черновик восстанавливается после F5, guard не пускает на шаг 4', async ({page}) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.removeItem('spacebook:draft:v1'));

  await page.goto('/booking/2/4');
  await expect(page).toHaveURL(/\/booking\/2\/2$/);

  const meta = await page.request.get('/api/meta').then(r => r.json());
  const today = meta.today;

  await page.getByLabel('Дата').fill(today);
  await page.getByLabel('Начало (час)').fill('9');
  await page.getByLabel('Продолжительность (ч)').fill('2');
  await page.getByLabel('Количество участников').fill('2');

  await page.getByRole('button', {name: 'Продолжить'}).click();
  await expect(page).toHaveURL(/\/booking\/2\/3$/);

  await page.reload();
  await expect(page).toHaveURL(/\/booking\/2\/3$/);
  await expect(page.getByRole('heading', {name: 'Дополнительные услуги'})).toBeVisible();

  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem('spacebook:draft:v1')));
  expect(draft.date).toBe(today);
  expect(draft.hours).toBe(2);
});

test('Конфликт 409 сохраняет черновик и возвращает на шаг 2', async ({page}) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.removeItem('spacebook:draft:v1'));

  const meta = await page.request.get('/api/meta').then(r => r.json());
  const weekday = meta.fixtureDates.weekday;

  await page.goto('/booking/2/2');

  await page.getByLabel('Дата').fill(weekday);
  await page.getByLabel('Начало (час)').fill('12');
  await page.getByLabel('Продолжительность (ч)').fill('2');
  await page.getByLabel('Количество участников').fill('2');

  await page.getByRole('button', {name: 'Продолжить'}).click();
  await expect(page).toHaveURL(/\/booking\/2\/3$/);

  await page.getByRole('button', {name: 'Продолжить'}).click();
  await expect(page).toHaveURL(/\/booking\/2\/4$/);

  await page.getByRole('button', {name: 'Подтвердить'}).click();

  await expect(page).toHaveURL(/\/booking\/2\/2$/);
  await expect(page.getByText(/уже занято/i)).toBeVisible();

  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem('spacebook:draft:v1')));
  expect(draft.spaceId).toBe(2);
  expect(draft.date).toBe(weekday);
});