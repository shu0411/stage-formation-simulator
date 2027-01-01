import { describe, expect, it } from 'vitest';
import {
  duplicateFormation,
  moveFormation,
  moveFormationTo,
  removeFormation,
  renameFormation,
  selectionAfterRemoval,
} from '../formationOperations';
import type { Show } from '../types';

/** フォーメーションが3つある演目（2.2 技術設計 テスト計画）。 */
function showWithThreeFormations(): Show {
  return {
    members: [{ id: 'id-1', name: 'メンバー1', color: '#ff0000', height: 170 }],
    formations: [
      { id: 'f-1', name: 'フォーメーション1', positions: { 'id-1': { x: 0, y: 0 } } },
      { id: 'f-2', name: 'フォーメーション2', positions: { 'id-1': { x: 1, y: 1 } } },
      { id: 'f-3', name: 'フォーメーション3', positions: { 'id-1': { x: 2, y: 2 } } },
    ],
  };
}

describe('duplicateFormation', () => {
  it('指定したフォーメーションのpositionsを複製し、直後に挿入する', () => {
    const show = showWithThreeFormations();

    const next = duplicateFormation(show, 'f-1', 'f-new');

    expect(next.formations.map((formation) => formation.id)).toEqual([
      'f-1',
      'f-new',
      'f-2',
      'f-3',
    ]);
    expect(next.formations[1].positions).toEqual({ 'id-1': { x: 0, y: 0 } });
  });

  it('末尾のフォーメーションを複製した場合は末尾に挿入する', () => {
    const show = showWithThreeFormations();

    const next = duplicateFormation(show, 'f-3', 'f-new');

    expect(next.formations.map((formation) => formation.id)).toEqual([
      'f-1',
      'f-2',
      'f-3',
      'f-new',
    ]);
  });

  it('名前は「フォーメーションN」（N=追加後のフォーメーション数）になる', () => {
    const show = showWithThreeFormations();

    const next = duplicateFormation(show, 'f-1', 'f-new');

    expect(next.formations[1].name).toBe('フォーメーション4');
  });

  it('複製元のpositionsは複製後も変化しない（参照を共有しない）', () => {
    const show = showWithThreeFormations();

    const next = duplicateFormation(show, 'f-1', 'f-new');

    expect(next.formations[1].positions).not.toBe(show.formations[0].positions);
  });
});

describe('removeFormation', () => {
  it('指定したIDのフォーメーションを削除する', () => {
    const show = showWithThreeFormations();

    const next = removeFormation(show, 'f-2');

    expect(next.formations.map((formation) => formation.id)).toEqual(['f-1', 'f-3']);
  });

  it('フォーメーションが1つしかない場合は変化しない', () => {
    const show: Show = {
      members: [],
      formations: [{ id: 'f-1', name: 'フォーメーション1', positions: {} }],
    };

    const next = removeFormation(show, 'f-1');

    expect(next).toEqual(show);
  });
});

describe('selectionAfterRemoval', () => {
  it('削除対象が先頭・中間のときは次のフォーメーションのIDを返す', () => {
    const show = showWithThreeFormations();

    expect(selectionAfterRemoval(show, 'f-1')).toBe('f-2');
    expect(selectionAfterRemoval(show, 'f-2')).toBe('f-3');
  });

  it('削除対象が末尾のときは1つ前のフォーメーションのIDを返す', () => {
    const show = showWithThreeFormations();

    expect(selectionAfterRemoval(show, 'f-3')).toBe('f-2');
  });
});

describe('renameFormation', () => {
  it('指定したIDのフォーメーションの名前を更新する', () => {
    const show = showWithThreeFormations();

    const next = renameFormation(show, 'f-2', 'オープニング');

    expect(next.formations.map((formation) => formation.name)).toEqual([
      'フォーメーション1',
      'オープニング',
      'フォーメーション3',
    ]);
  });

  it('空文字の場合は変更しない', () => {
    const show = showWithThreeFormations();

    const next = renameFormation(show, 'f-2', '');

    expect(next).toEqual(show);
  });
});

describe('moveFormation', () => {
  it('leftで1つ左へ移動する', () => {
    const show = showWithThreeFormations();

    const next = moveFormation(show, 'f-2', 'left');

    expect(next.formations.map((formation) => formation.id)).toEqual(['f-2', 'f-1', 'f-3']);
  });

  it('rightで1つ右へ移動する', () => {
    const show = showWithThreeFormations();

    const next = moveFormation(show, 'f-2', 'right');

    expect(next.formations.map((formation) => formation.id)).toEqual(['f-1', 'f-3', 'f-2']);
  });

  it('先頭をleftした場合は変化しない', () => {
    const show = showWithThreeFormations();

    const next = moveFormation(show, 'f-1', 'left');

    expect(next).toEqual(show);
  });

  it('末尾をrightした場合は変化しない', () => {
    const show = showWithThreeFormations();

    const next = moveFormation(show, 'f-3', 'right');

    expect(next).toEqual(show);
  });

  it('フォーメーションが1つしかない場合はleft・rightいずれも変化しない', () => {
    const show: Show = {
      members: [],
      formations: [{ id: 'f-1', name: 'フォーメーション1', positions: {} }],
    };

    expect(moveFormation(show, 'f-1', 'left')).toEqual(show);
    expect(moveFormation(show, 'f-1', 'right')).toEqual(show);
  });
});

describe('moveFormationTo', () => {
  it('前方のインデックスへ移動する', () => {
    const show = showWithThreeFormations();

    const next = moveFormationTo(show, 'f-3', 0);

    expect(next.formations.map((formation) => formation.id)).toEqual(['f-3', 'f-1', 'f-2']);
  });

  it('後方のインデックスへ移動する', () => {
    const show = showWithThreeFormations();

    const next = moveFormationTo(show, 'f-1', 2);

    expect(next.formations.map((formation) => formation.id)).toEqual(['f-2', 'f-3', 'f-1']);
  });

  it('先頭へ移動する', () => {
    const show = showWithThreeFormations();

    const next = moveFormationTo(show, 'f-3', 0);

    expect(next.formations[0].id).toBe('f-3');
  });

  it('末尾へ移動する', () => {
    const show = showWithThreeFormations();

    const next = moveFormationTo(show, 'f-1', 2);

    expect(next.formations[next.formations.length - 1].id).toBe('f-1');
  });

  it('範囲外のインデックスの場合は同じ参照を返す', () => {
    const show = showWithThreeFormations();

    expect(moveFormationTo(show, 'f-1', -1)).toBe(show);
    expect(moveFormationTo(show, 'f-1', 3)).toBe(show);
  });

  it('現在と同じ位置への移動の場合は同じ参照を返す', () => {
    const show = showWithThreeFormations();

    expect(moveFormationTo(show, 'f-2', 1)).toBe(show);
  });

  it('存在しないIDの場合は同じ参照を返す', () => {
    const show = showWithThreeFormations();

    expect(moveFormationTo(show, 'f-unknown', 0)).toBe(show);
  });
});
