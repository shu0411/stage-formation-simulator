import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

async function labelCenterX(page: import('@playwright/test').Page) {
  const box = await page.locator('.person-model__label').first().boundingBox();
  if (!box) {
    throw new Error('label not visible');
  }
  return box.x + box.width / 2;
}

async function addMemberAndConfirm(page: import('@playwright/test').Page) {
  await page.getByLabel('2D編集ポップアップを開く').click();
  await page.getByRole('button', { name: 'メンバーを追加' }).click();
  await page.getByRole('button', { name: '確定' }).click();
}

test.describe('フォーメーションリスト', () => {
  test('初期状態では「フォーメーション1」が選択されている', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('button', { name: 'フォーメーション1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('追加→編集→切り替えで、サムネイル・3Dビューの表示が切り替えたフォーメーションのものになる', async ({
    page,
  }) => {
    await page.goto('/');
    await addMemberAndConfirm(page);
    const originalCenterX = await labelCenterX(page);

    await page.getByLabel('フォーメーションを追加').click();
    await expect(page.getByRole('button', { name: 'フォーメーション2' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // 新しいフォーメーションは複製元と同じ立ち位置のため、ラベル位置は変わらない
    expect(await labelCenterX(page)).toBeCloseTo(originalCenterX, 0);

    await page.getByLabel('2D編集ポップアップを開く').click();
    await page.getByRole('dialog').locator('[data-testid^="member-"]').click();
    const input = page.getByLabel('左右');
    await input.fill('4');
    await input.blur();
    await page.getByRole('button', { name: '確定' }).click();

    const thumbnailMemberAfterEdit = await page
      .locator('.formation-thumbnail [data-testid^="member-"]')
      .getAttribute('cx');

    await expect
      .poll(async () => Math.abs((await labelCenterX(page)) - originalCenterX))
      .toBeGreaterThan(5);

    // フォーメーション1に切り替えると、サムネイル・3Dビューが元の立ち位置に戻る
    await page.getByRole('button', { name: 'フォーメーション1' }).click();

    await expect
      .poll(async () => Math.abs((await labelCenterX(page)) - originalCenterX))
      .toBeLessThanOrEqual(2);
    const thumbnailMemberAfterSwitch = await page
      .locator('.formation-thumbnail [data-testid^="member-"]')
      .getAttribute('cx');
    expect(thumbnailMemberAfterSwitch).not.toBe(thumbnailMemberAfterEdit);
  });

  test('削除の確認ダイアログでキャンセルすると削除されない', async ({ page }) => {
    await page.goto('/');
    await addMemberAndConfirm(page);
    await page.getByLabel('フォーメーションを追加').click();
    await expect(page.getByRole('button', { name: 'フォーメーション2' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    page.once('dialog', (dialog) => dialog.dismiss());
    await page.getByLabel('フォーメーションの操作').click();
    await page.getByRole('menuitem', { name: '削除' }).click();

    await expect(page.getByRole('button', { name: 'フォーメーション2' })).toBeVisible();
  });

  test('削除の確認ダイアログで承認すると削除され、隣のフォーメーションが選択中になる', async ({
    page,
  }) => {
    await page.goto('/');
    await addMemberAndConfirm(page);
    await page.getByLabel('フォーメーションを追加').click();
    await expect(page.getByRole('button', { name: 'フォーメーション2' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    let dialogMessage: string | null = null;
    page.once('dialog', (dialog) => {
      dialogMessage = dialog.message();
      dialog.accept();
    });
    await page.getByLabel('フォーメーションの操作').click();
    await page.getByRole('menuitem', { name: '削除' }).click();

    await expect(page.getByRole('button', { name: 'フォーメーション2' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'フォーメーション1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(dialogMessage).toBe('「フォーメーション2」を削除しますか？');
  });

  test('フォーメーションが1つのときは削除を選べない', async ({ page }) => {
    await page.goto('/');

    await page.getByLabel('フォーメーションの操作').click();

    await expect(page.getByRole('menuitem', { name: '削除' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  test('複数のフォーメーションを保存して再読み込みすると、すべて復元され先頭が選択されている', async ({
    page,
  }) => {
    await page.goto('/');
    await addMemberAndConfirm(page);
    await page.getByLabel('フォーメーションを追加').click();
    await page.getByLabel('フォーメーションを追加').click();
    await page.getByRole('button', { name: '保存' }).click();

    await page.reload();

    await expect(page.getByRole('button', { name: 'フォーメーション1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('button', { name: 'フォーメーション2' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'フォーメーション3' })).toBeVisible();
  });

  test('複数のフォーメーションをエクスポート→インポートすると同じ状態が再現され、先頭が選択されている', async ({
    page,
  }) => {
    await page.goto('/');
    await addMemberAndConfirm(page);
    await page.getByLabel('フォーメーションを追加').click();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'エクスポート' }).click();
    const download = await downloadPromise;
    const exportedPath = await download.path();
    const exportedContent = readFileSync(exportedPath!, 'utf-8');
    expect(JSON.parse(exportedContent).formations).toHaveLength(2);

    await page.reload();
    await page.getByLabel('インポート').setInputFiles({
      name: 'formation.json',
      mimeType: 'application/json',
      buffer: Buffer.from(exportedContent),
    });

    await expect(page.getByRole('button', { name: 'フォーメーション1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('button', { name: 'フォーメーション2' })).toBeVisible();
  });

  test('名前を変更すると入力ダイアログが現在の名前を初期値として表示され、リストに反映される', async ({
    page,
  }) => {
    await page.goto('/');

    let dialogDefault: string | null = null;
    page.once('dialog', (dialog) => {
      dialogDefault = dialog.defaultValue();
      dialog.accept('オープニング');
    });
    await page.getByLabel('フォーメーションの操作').click();
    await page.getByRole('menuitem', { name: '名前を変更' }).click();

    expect(dialogDefault).toBe('フォーメーション1');
    await expect(page.getByRole('button', { name: 'フォーメーション1' })).toHaveText(
      /オープニング/,
    );
  });

  test('名前を変更・並び替えをして保存→再読み込みすると、名前と並び順が再現される', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByLabel('フォーメーションを追加').click();
    await page.getByLabel('フォーメーションを追加').click();

    page.once('dialog', (dialog) => dialog.accept('オープニング'));
    await page.getByRole('button', { name: 'フォーメーション1' }).click();
    await page.getByLabel('フォーメーションの操作').click();
    await page.getByRole('menuitem', { name: '名前を変更' }).click();

    await page.getByLabel('フォーメーションの操作').click();
    await page.getByRole('menuitem', { name: '右へ移動' }).click();
    await expect(page.getByRole('button', { name: 'フォーメーション2' })).toHaveText(
      /オープニング/,
    );

    await page.getByRole('button', { name: '保存' }).click();
    await page.reload();

    await expect(page.getByRole('button', { name: 'フォーメーション2' })).toHaveText(
      /オープニング/,
    );
    await expect(page.getByRole('button', { name: 'フォーメーション1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('名前を変更・並び替えをしてエクスポート→インポートすると、名前と並び順が再現される', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByLabel('フォーメーションを追加').click();

    page.once('dialog', (dialog) => dialog.accept('エンディング'));
    await page.getByLabel('フォーメーションの操作').click();
    await page.getByRole('menuitem', { name: '名前を変更' }).click();
    await page.getByLabel('フォーメーションの操作').click();
    await page.getByRole('menuitem', { name: '左へ移動' }).click();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'エクスポート' }).click();
    const download = await downloadPromise;
    const exportedPath = await download.path();
    const exportedContent = readFileSync(exportedPath!, 'utf-8');
    expect(JSON.parse(exportedContent).formations.map((f: { name: string }) => f.name)).toEqual([
      'エンディング',
      'フォーメーション1',
    ]);

    await page.reload();
    await page.getByLabel('インポート').setInputFiles({
      name: 'formation.json',
      mimeType: 'application/json',
      buffer: Buffer.from(exportedContent),
    });

    await expect(page.getByRole('button', { name: 'フォーメーション1' })).toHaveText(
      /エンディング/,
    );
  });

  test('先頭では左へ移動、末尾では右へ移動が選べない', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('フォーメーションを追加').click();

    await page.getByRole('button', { name: 'フォーメーション1' }).click();
    await page.getByLabel('フォーメーションの操作').click();
    await expect(page.getByRole('menuitem', { name: '左へ移動' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'フォーメーション2' }).click();
    await page.getByLabel('フォーメーションの操作').click();
    await expect(page.getByRole('menuitem', { name: '右へ移動' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  test('項目が多い場合、ページ全体は横スクロールせず帯の中だけが横スクロールし、追加した項目が見える位置に表示される', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    for (let i = 0; i < 10; i += 1) {
      await page.getByLabel('フォーメーションを追加').click();
    }

    const hasHorizontalScroll = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasHorizontalScroll).toBe(false);

    const lastButton = page.getByRole('button', { name: 'フォーメーション11' });
    await expect(lastButton).toHaveAttribute('aria-pressed', 'true');
    const barBox = await page.locator('.formation-list-bar__scroll').boundingBox();
    const buttonBox = await lastButton.boundingBox();
    expect(barBox).not.toBeNull();
    expect(buttonBox).not.toBeNull();
    if (barBox && buttonBox) {
      expect(buttonBox.x).toBeGreaterThanOrEqual(barBox.x - 1);
      expect(buttonBox.x + buttonBox.width).toBeLessThanOrEqual(barBox.x + barBox.width + 1);
    }
  });
});
