import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import ToggleButton from '@mui/material/ToggleButton';
import { useForkRef } from '@mui/material/utils';
import type { RefObject } from 'react';
import type { Formation, PlacedMember } from '../../domain/types';
import { FormationStageSvg } from '../parts/FormationStageSvg';

interface FormationListItemProps {
  formation: Formation;
  number: number;
  selected: boolean;
  members: PlacedMember[];
  selectedItemRef: RefObject<HTMLButtonElement | null>;
}

/**
 * フォーメーションリストの項目（1.5 フォーメーション名前変更・並び替えのドラッグでの
 * 並び替え）。`useSortable` でドラッグ対象にする。`attributes`（role・tabIndex など）は
 * 渡さず、`ToggleButtonGroup` の roving tabindex とボタンとしての意味付けを保つ。
 */
export function FormationListItem({
  formation,
  number,
  selected,
  members,
  selectedItemRef,
}: FormationListItemProps) {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({
    id: formation.id,
  });
  const ref = useForkRef(setNodeRef, selected ? selectedItemRef : undefined);

  return (
    <ToggleButton
      value={formation.id}
      aria-label={`フォーメーション${number}`}
      ref={ref}
      className={
        isDragging
          ? 'formation-list-bar__item formation-list-bar__item--dragging'
          : 'formation-list-bar__item'
      }
      style={{ transform: CSS.Transform.toString(transform), transition: transition ?? undefined }}
      {...listeners}
    >
      <span className="formation-list-bar__title">
        <span className="formation-list-bar__number">{number}</span>
        <span className="formation-list-bar__name">{formation.name}</span>
      </span>
      <FormationStageSvg members={members} className="formation-list-bar__thumbnail" minimal />
    </ToggleButton>
  );
}
