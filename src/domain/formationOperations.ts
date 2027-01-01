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

/** 指定したIDのフォーメーションの名前を更新する（1.5 フォーメーション名前変更）。空文字の場合は変更しない。 */
export function renameFormation(show: Show, id: string, name: string): Show {
  if (name === '') {
    return show;
  }
  return {
    ...show,
    formations: show.formations.map((formation) =>
      formation.id === id ? { ...formation, name } : formation,
    ),
  };
}

/**
 * 指定したIDのフォーメーションを並び順で1つ左（前）／右（後）へ移動する
 * （1.5 フォーメーション並び替え）。先頭でのleft・末尾でのrightなど範囲外になる場合は変更しない。
 */
export function moveFormation(show: Show, id: string, direction: 'left' | 'right'): Show {
  const index = show.formations.findIndex((formation) => formation.id === id);
  if (index === -1) {
    return show;
  }
  return moveFormationTo(show, id, direction === 'left' ? index - 1 : index + 1);
}

/**
 * 指定したIDのフォーメーションを取り除き、toIndexの位置へ挿入する
 * （1.5 フォーメーション名前変更・並び替えのドラッグでの並び替え）。
 * idが存在しない・toIndexが範囲外・現在と同じ位置の場合は、同じ参照のshowを返す。
 */
export function moveFormationTo(show: Show, id: string, toIndex: number): Show {
  const fromIndex = show.formations.findIndex((formation) => formation.id === id);
  if (fromIndex === -1 || toIndex < 0 || toIndex >= show.formations.length) {
    return show;
  }
  if (toIndex === fromIndex) {
    return show;
  }
  const formations = [...show.formations];
  const [moved] = formations.splice(fromIndex, 1);
  formations.splice(toIndex, 0, moved);
  return { ...show, formations };
}
