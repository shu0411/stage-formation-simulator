import { useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import AddIcon from '@mui/icons-material/Add';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';
import type { DragEndEvent, Modifier } from '@dnd-kit/core';
import { DndContext, MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import {
  duplicateFormation,
  moveFormation,
  moveFormationTo,
  removeFormation,
  renameFormation,
  selectionAfterRemoval,
} from '../../domain/formationOperations';
import { getPlacedMembers } from '../../domain/show';
import { useAppDispatch, useAppState } from '../../state/useAppState';
import { FormationListItem } from './FormationListItem';
import './FormationListBar.css';

const ADD_FORMATION_LABEL = 'フォーメーションを追加';
const FORMATION_MENU_LABEL = 'フォーメーションの操作';
const RENAME_PROMPT_MESSAGE = '新しいフォーメーション名を入力してください';

/**
 * ドラッグ中の項目をポインターに合わせて横方向にだけ動かす（帯の
 * `overflow-y: hidden` で項目が縦に切れるのを防ぐ。仕様: ドラッグでの並び替え）。
 */
const restrictToHorizontalAxis: Modifier = ({ transform }) => ({ ...transform, y: 0 });

/**
 * フォーメーションリストの帯（1.4 画面構成、1.5 フォーメーション作成・選択・削除）。
 * `app-layout__viewport` と `OperationsBar` の間に配置する。項目が帯に収まらない
 * 場合は項目の並びだけを横スクロールし、選択中の項目が変わると見える位置まで
 * 自動でスクロールする。
 */
export function FormationListBar() {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const [menuAnchorEl, setMenuAnchorEl] = useState<HTMLElement | null>(null);
  const selectedItemRef = useRef<HTMLButtonElement | null>(null);

  const mouseSensor = useSensor(MouseSensor, { activationConstraint: { distance: 6 } });
  const touchSensor = useSensor(TouchSensor, {
    activationConstraint: { delay: 250, tolerance: 5 },
  });
  const sensors = useSensors(mouseSensor, touchSensor);

  const { formations } = state.show;
  const selectedIndex = formations.findIndex(
    (formation) => formation.id === state.selectedFormationId,
  );
  const selectedFormation = formations[selectedIndex] ?? formations[0];

  useEffect(() => {
    selectedItemRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [state.selectedFormationId, formations.length, selectedIndex]);

  const handleSelect = (_event: MouseEvent<HTMLElement>, formationId: string | null) => {
    if (formationId !== null) {
      dispatch({ type: 'SELECT_FORMATION', formationId });
    }
  };

  const handleAdd = () => {
    const newId = crypto.randomUUID();
    const show = duplicateFormation(state.show, selectedFormation.id, newId);
    dispatch({ type: 'REPLACE_SHOW', show, selectedFormationId: newId });
  };

  const handleOpenMenu = (event: MouseEvent<HTMLElement>) => {
    setMenuAnchorEl(event.currentTarget);
  };

  const handleCloseMenu = () => {
    setMenuAnchorEl(null);
  };

  const handleDelete = () => {
    handleCloseMenu();
    if (!window.confirm(`「${selectedFormation.name}」を削除しますか？`)) {
      return;
    }
    const selectedFormationId = selectionAfterRemoval(state.show, selectedFormation.id);
    const show = removeFormation(state.show, selectedFormation.id);
    dispatch({ type: 'REPLACE_SHOW', show, selectedFormationId });
  };

  const handleRename = () => {
    handleCloseMenu();
    const name = window.prompt(RENAME_PROMPT_MESSAGE, selectedFormation.name);
    if (name === null || name === '') {
      return;
    }
    const show = renameFormation(state.show, selectedFormation.id, name);
    dispatch({ type: 'REPLACE_SHOW', show });
  };

  const handleMove = (direction: 'left' | 'right') => {
    handleCloseMenu();
    const show = moveFormation(state.show, selectedFormation.id, direction);
    dispatch({ type: 'REPLACE_SHOW', show });
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (over === null) {
      return;
    }
    const draggedId = String(active.id);
    const toIndex = formations.findIndex((formation) => formation.id === over.id);
    const show = moveFormationTo(state.show, draggedId, toIndex);
    if (show === state.show) {
      dispatch({ type: 'SELECT_FORMATION', formationId: draggedId });
      return;
    }
    dispatch({ type: 'REPLACE_SHOW', show, selectedFormationId: draggedId });
  };

  return (
    <div className="formation-list-bar">
      <div className="formation-list-bar__scroll">
        <DndContext
          sensors={sensors}
          modifiers={[restrictToHorizontalAxis]}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={formations.map((formation) => formation.id)}
            strategy={horizontalListSortingStrategy}
          >
            <ToggleButtonGroup
              exclusive
              value={state.selectedFormationId}
              onChange={handleSelect}
              className="formation-list-bar__group"
            >
              {formations.map((formation, index) => (
                <FormationListItem
                  key={formation.id}
                  formation={formation}
                  number={index + 1}
                  selected={formation.id === state.selectedFormationId}
                  members={getPlacedMembers(state.show, formation.id)}
                  selectedItemRef={selectedItemRef}
                />
              ))}
            </ToggleButtonGroup>
          </SortableContext>
        </DndContext>
      </div>
      <div className="formation-list-bar__actions">
        <Tooltip title={ADD_FORMATION_LABEL}>
          <IconButton onClick={handleAdd} aria-label={ADD_FORMATION_LABEL}>
            <AddIcon />
          </IconButton>
        </Tooltip>
        <IconButton onClick={handleOpenMenu} aria-label={FORMATION_MENU_LABEL}>
          <MoreVertIcon />
        </IconButton>
        <Menu anchorEl={menuAnchorEl} open={menuAnchorEl !== null} onClose={handleCloseMenu}>
          <MenuItem onClick={handleRename}>名前を変更</MenuItem>
          <MenuItem onClick={() => handleMove('left')} disabled={selectedIndex <= 0}>
            左へ移動
          </MenuItem>
          <MenuItem
            onClick={() => handleMove('right')}
            disabled={selectedIndex >= formations.length - 1}
          >
            右へ移動
          </MenuItem>
          <MenuItem onClick={handleDelete} disabled={formations.length <= 1}>
            削除
          </MenuItem>
        </Menu>
      </div>
    </div>
  );
}
