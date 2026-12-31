import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FormationListBar } from '../FormationListBar';
import { AppStateProvider } from '../../../state/AppStateContext';
import { useAppState } from '../../../state/useAppState';
import type { FormationStorage } from '../../../application/ports';

const ADD_LABEL = 'フォーメーションを追加';
const MENU_LABEL = 'フォーメーションの操作';

function noopStorage(json: string | null = null): FormationStorage {
  return { save: vi.fn(), load: vi.fn().mockReturnValue(json) };
}

function showJsonWithFormations(names: string[]) {
  return JSON.stringify({
    version: 2,
    members: [],
    formations: names.map((name, index) => ({
      id: `f-${index + 1}`,
      name,
      positions: {},
    })),
  });
}

function formationButtons() {
  return screen
    .getAllByRole('button')
    .filter((button) => /^フォーメーション\d+$/.test(button.getAttribute('aria-label') ?? ''));
}

function SelectedFormationNameProbe() {
  const state = useAppState();
  const selected = state.show.formations.find(
    (formation) => formation.id === state.selectedFormationId,
  );
  return <p data-testid="selected-formation-name">{selected?.name}</p>;
}

function FormationCountProbe() {
  const state = useAppState();
  return <p data-testid="formation-count">{state.show.formations.length}</p>;
}

function IsDirtyProbe() {
  const state = useAppState();
  return <p data-testid="is-dirty">{String(state.isDirty)}</p>;
}

function renderBar(json: string | null = null) {
  return render(
    <AppStateProvider storage={noopStorage(json)}>
      <FormationListBar />
      <SelectedFormationNameProbe />
      <FormationCountProbe />
      <IsDirtyProbe />
    </AppStateProvider>,
  );
}

describe('FormationListBar', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('全フォーメーションが並び順どおりに表示され、初期状態では先頭が選択されている(1.5 フォーメーション作成・選択・削除)', () => {
    renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

    expect(formationButtons().map((button) => button.getAttribute('aria-label'))).toEqual([
      'フォーメーション1',
      'フォーメーション2',
    ]);
    expect(screen.getByRole('button', { name: 'フォーメーション1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('各項目に並び順の番号(1始まり)と名前が表示される', () => {
    renderBar(showJsonWithFormations(['オープニング', 'エンディング']));

    const buttons = formationButtons();
    expect(buttons[0].textContent).toContain('1');
    expect(buttons[0].textContent).toContain('オープニング');
    expect(buttons[1].textContent).toContain('2');
    expect(buttons[1].textContent).toContain('エンディング');
  });

  it('項目のaria-labelはフォーメーション名に依存せず番号から決まる', () => {
    renderBar(showJsonWithFormations(['オープニング', 'エンディング']));

    expect(screen.getByRole('button', { name: 'フォーメーション1' })).toHaveTextContent(
      'オープニング',
    );
    expect(screen.getByRole('button', { name: 'フォーメーション2' })).toHaveTextContent(
      'エンディング',
    );
  });

  it('各項目にそのフォーメーションの立ち位置のサムネイルが表示される', () => {
    renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

    const images = screen.getAllByRole('img', { name: 'ステージの俯瞰図' });
    expect(images.length).toBe(2);
  });

  it('項目をクリックするとそのフォーメーションが選択される(選択)', async () => {
    const user = userEvent.setup();
    renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

    await user.click(screen.getByRole('button', { name: 'フォーメーション2' }));

    expect(screen.getByTestId('selected-formation-name').textContent).toBe('フォーメーション2');
    expect(screen.getByRole('button', { name: 'フォーメーション2' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('選択の切り替えはisDirtyを変更しない(選択)', async () => {
    const user = userEvent.setup();
    renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

    await user.click(screen.getByRole('button', { name: 'フォーメーション2' }));

    expect(screen.getByTestId('is-dirty').textContent).toBe('false');
  });

  it('選択中の項目を再度クリックしても選択は解除されない(選択)', async () => {
    const user = userEvent.setup();
    renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

    await user.click(screen.getByRole('button', { name: 'フォーメーション1' }));

    expect(screen.getByTestId('selected-formation-name').textContent).toBe('フォーメーション1');
  });

  describe('フォーメーションを追加', () => {
    it('選択中フォーメーションの直後に同じ立ち位置のフォーメーションが追加され、選択中になる(作成)', async () => {
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

      await user.click(screen.getByRole('button', { name: ADD_LABEL }));

      expect(screen.getByTestId('formation-count').textContent).toBe('3');
      expect(screen.getByTestId('selected-formation-name').textContent).toBe('フォーメーション3');
      expect(formationButtons().map((button) => button.getAttribute('aria-label'))).toEqual([
        'フォーメーション1',
        'フォーメーション2',
        'フォーメーション3',
      ]);
    });

    it('追加すると並び順の番号が振り直される(番号はデータとして保存されない)', async () => {
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['オープニング', 'エンディング']));

      await user.click(screen.getByRole('button', { name: ADD_LABEL }));

      const buttons = formationButtons();
      expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
        'フォーメーション1',
        'フォーメーション2',
        'フォーメーション3',
      ]);
      expect(buttons[1].textContent).toContain('2');
    });

    it('追加は未保存の変更として扱われる(作成)', async () => {
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['フォーメーション1']));

      await user.click(screen.getByRole('button', { name: ADD_LABEL }));

      expect(screen.getByTestId('is-dirty').textContent).toBe('true');
    });
  });

  describe('削除', () => {
    it('フォーメーションが1つしかないときは削除を選べない', async () => {
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['フォーメーション1']));

      await user.click(screen.getByRole('button', { name: MENU_LABEL }));

      expect(screen.getByRole('menuitem', { name: '削除' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    });

    it('確認ダイアログで承認すると削除され、隣のフォーメーションが選択中になる', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

      await user.click(screen.getByRole('button', { name: MENU_LABEL }));
      await user.click(screen.getByRole('menuitem', { name: '削除' }));

      expect(screen.getByTestId('formation-count').textContent).toBe('1');
      expect(screen.getByTestId('selected-formation-name').textContent).toBe('フォーメーション2');
      expect(screen.getByTestId('is-dirty').textContent).toBe('true');
    });

    it('削除すると並び順の番号が振り直される', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['オープニング', '中間', 'エンディング']));

      await user.click(screen.getByRole('button', { name: MENU_LABEL }));
      await user.click(screen.getByRole('menuitem', { name: '削除' }));

      expect(formationButtons().map((button) => button.getAttribute('aria-label'))).toEqual([
        'フォーメーション1',
        'フォーメーション2',
      ]);
    });

    it('確認ダイアログでキャンセルすると削除されない', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(false);
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

      await user.click(screen.getByRole('button', { name: MENU_LABEL }));
      await user.click(screen.getByRole('menuitem', { name: '削除' }));

      expect(screen.getByTestId('formation-count').textContent).toBe('2');
    });

    it('確認ダイアログのメッセージに選択中フォーメーションの名前を含む', async () => {
      const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

      await user.click(screen.getByRole('button', { name: MENU_LABEL }));
      await user.click(screen.getByRole('menuitem', { name: '削除' }));

      expect(confirmSpy).toHaveBeenCalledWith('「フォーメーション1」を削除しますか？');
    });
  });

  describe('名前を変更', () => {
    it('入力ダイアログが現在の名前を初期値として表示され、入力した名前がリストに反映される', async () => {
      const promptSpy = vi.spyOn(window, 'prompt').mockReturnValue('オープニング');
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

      await user.click(screen.getByRole('button', { name: MENU_LABEL }));
      await user.click(screen.getByRole('menuitem', { name: '名前を変更' }));

      expect(promptSpy).toHaveBeenCalledWith(
        '新しいフォーメーション名を入力してください',
        'フォーメーション1',
      );
      expect(screen.getByRole('button', { name: 'フォーメーション1' })).toHaveTextContent(
        'オープニング',
      );
    });

    it('名前を変更すると未保存の変更として扱われる', async () => {
      vi.spyOn(window, 'prompt').mockReturnValue('オープニング');
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

      await user.click(screen.getByRole('button', { name: MENU_LABEL }));
      await user.click(screen.getByRole('menuitem', { name: '名前を変更' }));

      expect(screen.getByTestId('is-dirty').textContent).toBe('true');
    });

    it('空文字でOKすると名前は変わらない', async () => {
      vi.spyOn(window, 'prompt').mockReturnValue('');
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

      await user.click(screen.getByRole('button', { name: MENU_LABEL }));
      await user.click(screen.getByRole('menuitem', { name: '名前を変更' }));

      expect(screen.getByRole('button', { name: 'フォーメーション1' })).toHaveTextContent(
        'フォーメーション1',
      );
      expect(screen.getByTestId('is-dirty').textContent).toBe('false');
    });

    it('キャンセルすると名前は変わらない', async () => {
      vi.spyOn(window, 'prompt').mockReturnValue(null);
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

      await user.click(screen.getByRole('button', { name: MENU_LABEL }));
      await user.click(screen.getByRole('menuitem', { name: '名前を変更' }));

      expect(screen.getByRole('button', { name: 'フォーメーション1' })).toHaveTextContent(
        'フォーメーション1',
      );
      expect(screen.getByTestId('is-dirty').textContent).toBe('false');
    });
  });

  describe('左へ移動・右へ移動', () => {
    it('右へ移動で選択中フォーメーションの位置が1つ後ろになり、選択は維持される', async () => {
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

      await user.click(screen.getByRole('button', { name: MENU_LABEL }));
      await user.click(screen.getByRole('menuitem', { name: '右へ移動' }));

      expect(formationButtons().map((button) => button.getAttribute('aria-label'))).toEqual([
        'フォーメーション1',
        'フォーメーション2',
      ]);
      expect(screen.getByRole('button', { name: 'フォーメーション2' })).toHaveTextContent(
        'フォーメーション1',
      );
      expect(screen.getByTestId('selected-formation-name').textContent).toBe('フォーメーション1');
      expect(screen.getByRole('button', { name: 'フォーメーション2' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    it('左へ移動で選択中フォーメーションの位置が1つ前になり、選択は維持される', async () => {
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

      await user.click(screen.getByRole('button', { name: 'フォーメーション2' }));
      await user.click(screen.getByRole('button', { name: MENU_LABEL }));
      await user.click(screen.getByRole('menuitem', { name: '左へ移動' }));

      expect(screen.getByRole('button', { name: 'フォーメーション1' })).toHaveTextContent(
        'フォーメーション2',
      );
      expect(screen.getByTestId('selected-formation-name').textContent).toBe('フォーメーション2');
      expect(screen.getByRole('button', { name: 'フォーメーション1' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    it('移動後、選択中の項目が見える位置まで自動でスクロールする', async () => {
      const scrollIntoViewSpy = vi.spyOn(Element.prototype, 'scrollIntoView');
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));
      scrollIntoViewSpy.mockClear();

      await user.click(screen.getByRole('button', { name: MENU_LABEL }));
      await user.click(screen.getByRole('menuitem', { name: '右へ移動' }));

      expect(scrollIntoViewSpy).toHaveBeenCalled();
    });

    it('移動すると未保存の変更として扱われる', async () => {
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

      await user.click(screen.getByRole('button', { name: MENU_LABEL }));
      await user.click(screen.getByRole('menuitem', { name: '右へ移動' }));

      expect(screen.getByTestId('is-dirty').textContent).toBe('true');
    });

    it('先頭のときは左へ移動を選べない', async () => {
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

      await user.click(screen.getByRole('button', { name: MENU_LABEL }));

      expect(screen.getByRole('menuitem', { name: '左へ移動' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    });

    it('末尾のときは右へ移動を選べない', async () => {
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['フォーメーション1', 'フォーメーション2']));

      await user.click(screen.getByRole('button', { name: 'フォーメーション2' }));
      await user.click(screen.getByRole('button', { name: MENU_LABEL }));

      expect(screen.getByRole('menuitem', { name: '右へ移動' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    });

    it('フォーメーションが1つのときは右へ移動（かつ左へ移動）を選べない', async () => {
      const user = userEvent.setup();
      renderBar(showJsonWithFormations(['フォーメーション1']));

      await user.click(screen.getByRole('button', { name: MENU_LABEL }));

      expect(screen.getByRole('menuitem', { name: '左へ移動' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect(screen.getByRole('menuitem', { name: '右へ移動' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    });
  });
});
