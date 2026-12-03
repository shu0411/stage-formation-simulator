import { DEFAULT_FORMATION_NAME_PREFIX } from './types';
import type { Formation, Show } from './types';

/**
 * 選択中フォーメーションの立ち位置を複製した新しいフォーメーションを、
 * 選択中フォーメーションの直後に挿入する（1.5 フォーメーション作成・選択・削除の作成）。
 * id は呼び出し側で採番する。名前は「フォーメーションN」（N = 追加後のフォーメーション数）。
 */
export function duplicateFormation(show: Show, sourceId: string, newId: string): Show {
  const sourceIndex = show.formations.findIndex((formation) => formation.id === sourceId);
  if (sourceIndex === -1) {
    return show;
  }
  const duplicated: Formation = {
    id: newId,
    name: `${DEFAULT_FORMATION_NAME_PREFIX}${show.formations.length + 1}`,
    positions: { ...show.formations[sourceIndex].positions },
  };
  const formations = [...show.formations];
  formations.splice(sourceIndex + 1, 0, duplicated);
  return { ...show, formations };
}

/**
 * 指定したIDのフォーメーションを削除する（1.5 フォーメーション作成・選択・削除の削除）。
 * フォーメーションが1つしかない場合は変化しない。
 */
export function removeFormation(show: Show, id: string): Show {
  if (show.formations.length <= 1) {
    return show;
  }
  return { ...show, formations: show.formations.filter((formation) => formation.id !== id) };
}

/**
 * 削除前のshowを受け取り、削除後に選択すべきフォーメーションIDを返す
 * （次、末尾なら1つ前。1.5 フォーメーション作成・選択・削除の削除）。
 */
export function selectionAfterRemoval(show: Show, id: string): string {
  const index = show.formations.findIndex((formation) => formation.id === id);
  const fallbackIndex = index === show.formations.length - 1 ? index - 1 : index + 1;
  return show.formations[fallbackIndex].id;
}
