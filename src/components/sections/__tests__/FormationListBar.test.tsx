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
    .filter((button) => button.textContent?.startsWith('フォーメーション'));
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

    expect(formationButtons().map((button) => button.textContent)).toEqual([
      'フォーメーション1',
      'フォーメーション2',
    ]);
    expect(screen.getByRole('button', { name: 'フォーメーション1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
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
      expect(formationButtons().map((button) => button.textContent)).toEqual([
        'フォーメーション1',
        'フォーメーション3',
        'フォーメーション2',
      ]);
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
});
