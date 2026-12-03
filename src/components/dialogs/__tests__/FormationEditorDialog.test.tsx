import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FormationEditorDialog } from '../FormationEditorDialog';
import { AppStateProvider } from '../../../state/AppStateContext';
import { useAppDispatch, useAppState } from '../../../state/useAppState';
import type { FormationStorage } from '../../../application/ports';

function noopStorage(json: string | null = null): FormationStorage {
  return { save: vi.fn(), load: vi.fn().mockReturnValue(json) };
}

function OpenEditorOnMount() {
  const dispatch = useAppDispatch();
  useEffect(() => {
    dispatch({ type: 'OPEN_EDITOR' });
  }, [dispatch]);
  return null;
}

type SelectFormationOnMountProps = {
  formationId: string;
};

function SelectFormationOnMount({ formationId }: SelectFormationOnMountProps) {
  const dispatch = useAppDispatch();
  useEffect(() => {
    dispatch({ type: 'SELECT_FORMATION', formationId });
  }, [dispatch, formationId]);
  return null;
}

function IsEditorOpenProbe() {
  const state = useAppState();
  return <p data-testid="is-editor-open">{String(state.isEditorOpen)}</p>;
}

function ShowMemberCountProbe() {
  const state = useAppState();
  return <p data-testid="show-member-count">{state.show.members.length}</p>;
}

function ConditionalFormationEditorDialog() {
  const state = useAppState();
  return state.isEditorOpen ? <FormationEditorDialog /> : null;
}

function renderDialogSelecting(json: string, formationId: string) {
  return render(
    <AppStateProvider storage={noopStorage(json)}>
      <SelectFormationOnMount formationId={formationId} />
      <OpenEditorOnMount />
      <IsEditorOpenProbe />
      <ShowMemberCountProbe />
      <ConditionalFormationEditorDialog />
    </AppStateProvider>,
  );
}

function renderDialog(json: string | null = null) {
  return render(
    <AppStateProvider storage={noopStorage(json)}>
      <OpenEditorOnMount />
      <IsEditorOpenProbe />
      <ShowMemberCountProbe />
      <FormationEditorDialog />
    </AppStateProvider>,
  );
}

function clickBackdrop() {
  const backdrop = document.querySelector('.MuiModal-backdrop');
  if (backdrop === null) {
    throw new Error('backdrop element not found');
  }
  return userEvent.click(backdrop);
}

function showJsonWithOneMember() {
  return JSON.stringify({
    version: 2,
    members: [{ id: 'id-1', name: 'メンバー1', color: '#4a7dff', height: 160 }],
    formations: [{ id: 'f-1', name: 'フォーメーション1', positions: { 'id-1': { x: 0, y: 0 } } }],
  });
}

function showJsonWithOneMemberAndTwoFormations() {
  return JSON.stringify({
    version: 2,
    members: [{ id: 'id-1', name: 'メンバー1', color: '#4a7dff', height: 160 }],
    formations: [
      { id: 'f-1', name: 'フォーメーション1', positions: { 'id-1': { x: 0, y: 0 } } },
      { id: 'f-2', name: 'フォーメーション2', positions: { 'id-1': { x: 1, y: 1 } } },
    ],
  });
}

function showJsonWithTwoMembers() {
  return JSON.stringify({
    version: 2,
    members: [
      { id: 'id-1', name: 'メンバー1', color: '#4a7dff', height: 160 },
      { id: 'id-2', name: 'メンバー2', color: '#4a7dff', height: 160 },
    ],
    formations: [
      {
        id: 'f-1',
        name: 'フォーメーション1',
        positions: { 'id-1': { x: 0, y: 0 }, 'id-2': { x: 1, y: 1 } },
      },
    ],
  });
}

describe('FormationEditorDialog', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('isEditorOpenがfalseのときは何も表示しない(1.5 2Dエディター表示)', () => {
    render(
      <AppStateProvider storage={noopStorage()}>
        <FormationEditorDialog />
      </AppStateProvider>,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('確定ボタンを押すと編集内容がアプリ全体の状態へ反映され、ダイアログが閉じる(2.3 編集セッションと確定・破棄)', async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole('button', { name: 'メンバーを追加' }));
    await user.click(screen.getByRole('button', { name: '確定' }));

    expect(screen.getByTestId('is-editor-open').textContent).toBe('false');
    expect(screen.getByTestId('show-member-count').textContent).toBe('1');
  });

  describe('キャンセル・ダイアログ外クリック・Escapeキーでの破棄(2.3 編集セッションと確定・破棄)', () => {
    it('編集していない状態でキャンセルボタンを押すと、確認なしに閉じる', async () => {
      const confirmSpy = vi.spyOn(window, 'confirm');
      const user = userEvent.setup();
      renderDialog();

      await user.click(screen.getByRole('button', { name: 'キャンセル' }));

      expect(confirmSpy).not.toHaveBeenCalled();
      expect(screen.getByTestId('is-editor-open').textContent).toBe('false');
    });

    it('編集した状態でキャンセルボタンを押すと確認ダイアログが表示され、承認すると反映せずに閉じる', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      const user = userEvent.setup();
      renderDialog();

      await user.click(screen.getByRole('button', { name: 'メンバーを追加' }));
      await user.click(screen.getByRole('button', { name: 'キャンセル' }));

      expect(screen.getByTestId('is-editor-open').textContent).toBe('false');
      expect(screen.getByTestId('show-member-count').textContent).toBe('0');
    });

    it('編集した状態でキャンセルボタンを押し、確認ダイアログでキャンセルすると、ダイアログは閉じず編集内容も保持される', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(false);
      const user = userEvent.setup();
      renderDialog();

      await user.click(screen.getByRole('button', { name: 'メンバーを追加' }));
      await user.click(screen.getByRole('button', { name: 'キャンセル' }));

      expect(screen.getByTestId('is-editor-open').textContent).toBe('true');
      expect(screen.getByTestId(/^member-/)).toBeInTheDocument();
    });

    it('編集していない状態でダイアログ外をクリックすると、確認なしに閉じる', async () => {
      const confirmSpy = vi.spyOn(window, 'confirm');
      renderDialog();

      await clickBackdrop();

      expect(confirmSpy).not.toHaveBeenCalled();
      expect(screen.getByTestId('is-editor-open').textContent).toBe('false');
    });

    it('編集した状態でダイアログ外をクリックすると確認ダイアログが表示され、承認すると反映せずに閉じる', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      const user = userEvent.setup();
      renderDialog();

      await user.click(screen.getByRole('button', { name: 'メンバーを追加' }));
      await clickBackdrop();

      expect(screen.getByTestId('is-editor-open').textContent).toBe('false');
      expect(screen.getByTestId('show-member-count').textContent).toBe('0');
    });

    it('確認ダイアログでキャンセルすると、ダイアログは閉じず編集内容も保持される', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(false);
      const user = userEvent.setup();
      renderDialog();

      await user.click(screen.getByRole('button', { name: 'メンバーを追加' }));
      await clickBackdrop();

      expect(screen.getByTestId('is-editor-open').textContent).toBe('true');
      expect(screen.getByTestId(/^member-/)).toBeInTheDocument();
    });

    it('編集した状態でEscapeキーを押すと、ダイアログ外クリックと同様に確認のうえ閉じる', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      const user = userEvent.setup();
      renderDialog();

      await user.click(screen.getByRole('button', { name: 'メンバーを追加' }));
      await user.keyboard('{Escape}');

      expect(screen.getByTestId('is-editor-open').textContent).toBe('false');
      expect(screen.getByTestId('show-member-count').textContent).toBe('0');
    });
  });

  describe('編集対象のフォーメーション(1.5 フォーメーション作成・選択・削除)', () => {
    function showJsonWithTwoFormations() {
      return JSON.stringify({
        version: 2,
        members: [{ id: 'id-1', name: 'メンバー1', color: '#4a7dff', height: 160 }],
        formations: [
          { id: 'f-1', name: 'フォーメーション1', positions: { 'id-1': { x: 0, y: 0 } } },
          { id: 'f-2', name: 'フォーメーション2', positions: { 'id-1': { x: 2, y: 2 } } },
        ],
      });
    }

    it('開いた時点で選択中のフォーメーションを編集対象にする', async () => {
      renderDialogSelecting(showJsonWithTwoFormations(), 'f-2');

      await screen.findByTestId('member-id-1');
      await userEvent.setup().click(screen.getByTestId('member-id-1'));

      expect(screen.getByLabelText('左右')).toHaveValue('2');
      expect(screen.getByLabelText('前後')).toHaveValue('2');
    });

    it('確定すると編集対象のフォーメーションだけの立ち位置が変わり、他のフォーメーションは変わらない', async () => {
      const user = userEvent.setup();
      function TargetFormationPositionProbe() {
        const state = useAppState();
        const position = state.show.formations.find((f) => f.id === 'f-1')?.positions['id-1'];
        return <p data-testid="f1-position">{JSON.stringify(position)}</p>;
      }
      render(
        <AppStateProvider storage={noopStorage(showJsonWithTwoFormations())}>
          <SelectFormationOnMount formationId="f-2" />
          <OpenEditorOnMount />
          <TargetFormationPositionProbe />
          <ConditionalFormationEditorDialog />
        </AppStateProvider>,
      );

      await screen.findByTestId('member-id-1');
      await user.click(screen.getByTestId('member-id-1'));
      const input = screen.getByLabelText('左右');
      await user.clear(input);
      await user.type(input, '4');
      await user.tab();
      await user.click(screen.getByRole('button', { name: '確定' }));

      expect(screen.getByTestId('f1-position').textContent).toBe('{"x":0,"y":0}');
    });
  });

  describe('メンバー追加', () => {
    it('メンバーが0人のとき、追加操作で原点に「メンバー1」が1人配置される', async () => {
      const user = userEvent.setup();
      renderDialog();

      await user.click(screen.getByRole('button', { name: 'メンバーを追加' }));

      expect(screen.getByTestId(/^member-/)).toBeInTheDocument();
    });

    it('追加したメンバーが選択状態になり、原点の座標がフォームに表示される(1.6 メンバーの選択)', async () => {
      const user = userEvent.setup();
      renderDialog();

      await user.click(screen.getByRole('button', { name: 'メンバーを追加' }));

      expect(screen.getByLabelText('メンバー名')).toHaveValue('メンバー1');
      expect(screen.getByLabelText('左右')).toHaveValue('0');
      expect(screen.getByLabelText('前後')).toHaveValue('0');
      expect(screen.getByLabelText('カラー')).toHaveValue('#4a7dff');
      expect(screen.getByLabelText('身長(cm)')).toHaveValue('160');
    });
  });

  describe('メンバー選択(プルダウン)', () => {
    it('メンバーがいないとき、プルダウンは無効化される', () => {
      renderDialog();

      expect(screen.getByLabelText('メンバーを選択')).toHaveAttribute('aria-disabled', 'true');
    });

    it('プルダウンでメンバーを選ぶと、そのメンバーが選択状態になる(1.6 メンバーの選択)', async () => {
      const user = userEvent.setup();
      renderDialog(showJsonWithTwoMembers());

      await user.click(screen.getByLabelText('メンバーを選択'));
      await user.click(screen.getByRole('option', { name: 'メンバー2' }));

      expect(screen.getByLabelText('メンバー名')).toHaveValue('メンバー2');
      expect(screen.getByLabelText('左右')).toHaveValue('1');
      expect(screen.getByLabelText('前後')).toHaveValue('1');
    });
  });

  describe('メンバー削除', () => {
    it('どのメンバーも選択していないとき、削除操作は実行できない', () => {
      renderDialog(showJsonWithOneMember());

      expect(screen.getByRole('button', { name: '削除' })).toBeDisabled();
    });

    it('確認ダイアログで承認すると、選択中のメンバーが削除される', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      const user = userEvent.setup();
      renderDialog(showJsonWithOneMember());

      await user.click(screen.getByTestId('member-id-1'));
      await user.click(screen.getByRole('button', { name: '削除' }));

      expect(screen.queryByTestId('member-id-1')).not.toBeInTheDocument();
    });

    it('確認ダイアログでキャンセルすると、メンバーは削除されない', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(false);
      const user = userEvent.setup();
      renderDialog(showJsonWithOneMember());

      await user.click(screen.getByTestId('member-id-1'));
      await user.click(screen.getByRole('button', { name: '削除' }));

      expect(screen.getByTestId('member-id-1')).toBeInTheDocument();
    });

    it('フォーメーションが1つのときの確認メッセージは「すべてのフォーメーションから削除されます」を含まない', async () => {
      const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
      const user = userEvent.setup();
      renderDialog(showJsonWithOneMember());

      await user.click(screen.getByTestId('member-id-1'));
      await user.click(screen.getByRole('button', { name: '削除' }));

      expect(confirmSpy).toHaveBeenCalledWith('「メンバー1」を削除しますか？');
    });

    it('フォーメーションが2つ以上のときの確認メッセージは「すべてのフォーメーションから削除されます」を含む(1.5 フォーメーション作成・選択・削除のメンバー操作の影響)', async () => {
      const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
      const user = userEvent.setup();
      renderDialog(showJsonWithOneMemberAndTwoFormations());

      await user.click(screen.getByTestId('member-id-1'));
      await user.click(screen.getByRole('button', { name: '削除' }));

      expect(confirmSpy).toHaveBeenCalledWith(
        '「メンバー1」を削除しますか？（すべてのフォーメーションから削除されます）',
      );
    });
  });

  describe('メンバー名編集', () => {
    it('メンバーを選択して名前を入力・確定すると、名前表示が新しい名前になる', async () => {
      const user = userEvent.setup();
      renderDialog(showJsonWithOneMember());

      await user.click(screen.getByTestId('member-id-1'));
      const input = screen.getByLabelText('メンバー名');
      await user.clear(input);
      await user.type(input, 'あいり');
      await user.tab();

      expect(screen.getByLabelText('メンバー名')).toHaveValue('あいり');
    });

    it('名前を空文字で確定すると、名前は変更されず元のままになる', async () => {
      const user = userEvent.setup();
      renderDialog(showJsonWithOneMember());

      await user.click(screen.getByTestId('member-id-1'));
      const input = screen.getByLabelText('メンバー名');
      await user.clear(input);
      await user.tab();

      expect(screen.getByLabelText('メンバー名')).toHaveValue('メンバー1');
    });
  });

  describe('立ち位置変更(数値入力)', () => {
    it('メンバーが未選択のとき、座標の数値入力欄は無効化される', () => {
      renderDialog(showJsonWithOneMember());

      expect(screen.getByLabelText('左右')).toBeDisabled();
      expect(screen.getByLabelText('前後')).toBeDisabled();
    });

    it('メンバーを選択すると、数値入力欄にそのメンバーの現在の座標が表示される', async () => {
      const user = userEvent.setup();
      renderDialog(showJsonWithOneMember());

      await user.click(screen.getByTestId('member-id-1'));

      expect(screen.getByLabelText('左右')).toHaveValue('0');
      expect(screen.getByLabelText('前後')).toHaveValue('0');
    });

    it('数値入力欄に値を入力して確定すると、2Dエディター内の座標が変わる', async () => {
      const user = userEvent.setup();
      renderDialog(showJsonWithOneMember());

      await user.click(screen.getByTestId('member-id-1'));
      const input = screen.getByLabelText('左右');
      await user.clear(input);
      await user.type(input, '3');
      await user.tab();

      expect(screen.getByLabelText('左右')).toHaveValue('3');
    });

    it('数値入力欄に不正な値(空文字)を入力して確定すると、座標は変更されず元の値のままになる', async () => {
      const user = userEvent.setup();
      renderDialog(showJsonWithOneMember());

      await user.click(screen.getByTestId('member-id-1'));
      const input = screen.getByLabelText('左右');
      await user.clear(input);
      await user.tab();

      expect(screen.getByLabelText('左右')).toHaveValue('0');
    });

    it('数値入力欄の増加ボタンをクリックすると、クリックのたびに座標が反映される', async () => {
      const user = userEvent.setup();
      renderDialog(showJsonWithOneMember());

      await user.click(screen.getByTestId('member-id-1'));
      await user.click(screen.getByRole('button', { name: '上手へ' }));

      expect(screen.getByLabelText('左右')).toHaveValue('0.05');
    });
  });

  describe('メンバーカラー編集', () => {
    it('メンバーが未選択のとき、カラー欄は無効化される', () => {
      renderDialog(showJsonWithOneMember());

      expect(screen.getByLabelText('カラー')).toBeDisabled();
    });

    it('メンバーを選択すると、カラー欄にそのメンバーの現在のカラーが表示される', async () => {
      const user = userEvent.setup();
      renderDialog(showJsonWithOneMember());

      await user.click(screen.getByTestId('member-id-1'));

      expect(screen.getByLabelText('カラー')).toHaveValue('#4a7dff');
    });

    it('カラー欄でカラーを変更すると、2Dエディター内の円の色が変わる', async () => {
      const user = userEvent.setup();
      renderDialog(showJsonWithOneMember());

      await user.click(screen.getByTestId('member-id-1'));
      fireEvent.change(screen.getByLabelText('カラー'), { target: { value: '#ff0000' } });

      expect(screen.getByTestId('member-id-1')).toHaveStyle({ fill: '#ff0000' });
    });
  });

  describe('メンバー身長編集', () => {
    it('メンバーが未選択のとき、身長入力欄は無効化される', () => {
      renderDialog(showJsonWithOneMember());

      expect(screen.getByLabelText('身長(cm)')).toBeDisabled();
    });

    it('メンバーを選択すると、身長入力欄にそのメンバーの現在の身長が表示される', async () => {
      const user = userEvent.setup();
      renderDialog(showJsonWithOneMember());

      await user.click(screen.getByTestId('member-id-1'));

      expect(screen.getByLabelText('身長(cm)')).toHaveValue('160');
    });

    it('身長入力欄に値を入力して確定すると、身長が変わる', async () => {
      const user = userEvent.setup();
      renderDialog(showJsonWithOneMember());

      await user.click(screen.getByTestId('member-id-1'));
      const input = screen.getByLabelText('身長(cm)');
      await user.clear(input);
      await user.type(input, '175');
      await user.tab();

      expect(screen.getByLabelText('身長(cm)')).toHaveValue('175');
    });

    it('身長入力欄に200cmを超える値を入力して確定すると、200cmに丸められる', async () => {
      const user = userEvent.setup();
      renderDialog(showJsonWithOneMember());

      await user.click(screen.getByTestId('member-id-1'));
      const input = screen.getByLabelText('身長(cm)');
      await user.clear(input);
      await user.type(input, '250');
      await user.tab();

      expect(screen.getByLabelText('身長(cm)')).toHaveValue('200');
    });
  });
});
