'use client';

import { useRef, useState } from 'react';
import {
  Circle,
  Plus,
  RectangleHorizontal,
  RotateCcw,
  Save,
  Square,
  Trash2,
} from 'lucide-react';
import { LayoutObject, LayoutObjectType, RestaurantTable, TableShape } from '@/types';
import { usePos } from '@/providers/PosProvider';
import {
  MAX_FLOOR_HEIGHT,
  MAX_FLOOR_WIDTH,
  MIN_FLOOR_HEIGHT,
  MIN_FLOOR_WIDTH,
  MIN_OBJECT_SIZE,
  MIN_TABLE_SIZE,
} from '@/lib/defaults';
import { itemStyle } from '@/components/TableMap';
import { OBJECT_TYPE_META, OBJECT_TYPES } from '@/lib/layoutObjects';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { uid } from '@/lib/utils';

const SHAPES: { shape: TableShape; label: string; icon: typeof Square }[] = [
  { shape: 'square', label: 'Kare', icon: Square },
  { shape: 'rect', label: 'Dikdörtgen', icon: RectangleHorizontal },
  { shape: 'circle', label: 'Yuvarlak', icon: Circle },
];

type Selected = { kind: 'table' | 'object'; id: string } | null;

interface MoveDrag {
  kind: 'table' | 'object';
  id: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  moved: boolean;
  x: number;
  y: number;
}

interface ResizeDrag {
  kind: 'table' | 'object';
  id: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  origWidth: number;
  origHeight: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
      <input
        type="number"
        value={Math.round(value)}
        onChange={(e) => {
          const v = parseFloat(e.target.value);
          if (!isNaN(v)) onChange(v);
        }}
        className="mt-0.5 w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-blue-500 focus:outline-none p-2.5 text-sm tabular-nums text-slate-900 dark:text-white"
      />
    </label>
  );
}

interface DraggableBoxProps {
  x: number;
  y: number;
  width: number;
  height: number;
  floorW: number;
  floorH: number;
  className: string;
  selected: boolean;
  children: React.ReactNode;
  onMoveDown: (e: React.PointerEvent) => void;
  onMoveMove: (e: React.PointerEvent) => void;
  onMoveUp: (e: React.PointerEvent) => void;
  onResizeDown: (e: React.PointerEvent) => void;
  onResizeMove: (e: React.PointerEvent) => void;
  onResizeUp: (e: React.PointerEvent) => void;
}

function DraggableBox({
  x,
  y,
  width,
  height,
  floorW,
  floorH,
  className,
  selected,
  children,
  onMoveDown,
  onMoveMove,
  onMoveUp,
  onResizeDown,
  onResizeMove,
  onResizeUp,
}: DraggableBoxProps) {
  return (
    <div
      style={itemStyle({ x, y, width, height }, floorW, floorH)}
      onPointerDown={onMoveDown}
      onPointerMove={onMoveMove}
      onPointerUp={onMoveUp}
      onPointerCancel={onMoveUp}
      className={`absolute cursor-grab touch-none select-none transition-shadow ${className} ${
        selected ? 'ring-4 ring-blue-400 dark:ring-blue-500/60 z-30' : ''
      }`}
    >
      {children}
      {selected && (
        <div
          onPointerDown={onResizeDown}
          onPointerMove={onResizeMove}
          onPointerUp={onResizeUp}
          onPointerCancel={onResizeUp}
          className="absolute -right-3 -bottom-3 flex h-7 w-7 cursor-nwse-resize touch-none items-center justify-center rounded-full border-2 border-white bg-blue-600 shadow-md dark:border-slate-900"
        >
          <span className="h-2 w-2 rounded-sm border-2 border-white" />
        </div>
      )}
    </div>
  );
}

export function TableLayoutEditor() {
  const { layout, setLayout, resetLayout, openOrders } = usePos();
  const floorRef = useRef<HTMLDivElement>(null);

  const [selected, setSelected] = useState<Selected>(null);
  const [moveDrag, setMoveDrag] = useState<MoveDrag | null>(null);
  const [resizeDrag, setResizeDrag] = useState<ResizeDrag | null>(null);

  const [deleteTableTarget, setDeleteTableTarget] = useState<RestaurantTable | null>(null);
  const [blockedDeleteTarget, setBlockedDeleteTarget] = useState<RestaurantTable | null>(null);
  const [deleteObjectTarget, setDeleteObjectTarget] = useState<LayoutObject | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [objectPicker, setObjectPicker] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  const selectedTable =
    selected?.kind === 'table' ? layout.tables.find((t) => t.id === selected.id) ?? null : null;
  const selectedObject =
    selected?.kind === 'object' ? layout.objects.find((o) => o.id === selected.id) ?? null : null;

  // ── generic box clamping ─────────────────────────────────────

  function clampPosition(x: number, y: number, width: number, height: number) {
    return {
      x: Math.min(Math.max(x, 0), layout.width - width),
      y: Math.min(Math.max(y, 0), layout.height - height),
    };
  }

  function clampBox<T extends { x: number; y: number; width: number; height: number }>(
    item: T,
    minSize: number
  ): T {
    const width = Math.min(Math.max(item.width, minSize), layout.width);
    const height = Math.min(Math.max(item.height, minSize), layout.height);
    const { x, y } = clampPosition(item.x, item.y, width, height);
    return { ...item, x, y, width, height };
  }

  // ── move drag ────────────────────────────────────────────────

  function startMove(e: React.PointerEvent, kind: 'table' | 'object', item: { id: string; x: number; y: number }) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setMoveDrag({
      kind,
      id: item.id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: item.x,
      origY: item.y,
      moved: false,
      x: item.x,
      y: item.y,
    });
  }

  function moveMove(
    e: React.PointerEvent,
    kind: 'table' | 'object',
    item: { id: string; width: number; height: number }
  ) {
    if (!moveDrag || moveDrag.kind !== kind || moveDrag.id !== item.id || moveDrag.pointerId !== e.pointerId)
      return;
    const rect = floorRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = ((e.clientX - moveDrag.startClientX) / rect.width) * layout.width;
    const dy = ((e.clientY - moveDrag.startClientY) / rect.height) * layout.height;
    const { x, y } = clampPosition(moveDrag.origX + dx, moveDrag.origY + dy, item.width, item.height);
    const moved =
      moveDrag.moved ||
      Math.abs(e.clientX - moveDrag.startClientX) > 6 ||
      Math.abs(e.clientY - moveDrag.startClientY) > 6;
    setMoveDrag({ ...moveDrag, x, y, moved });
  }

  function moveUp(e: React.PointerEvent, kind: 'table' | 'object', item: { id: string }) {
    if (!moveDrag || moveDrag.kind !== kind || moveDrag.id !== item.id || moveDrag.pointerId !== e.pointerId)
      return;
    if (moveDrag.moved) {
      if (kind === 'table') updateTable(item.id, { x: moveDrag.x, y: moveDrag.y });
      else updateObject(item.id, { x: moveDrag.x, y: moveDrag.y });
      setSelected({ kind, id: item.id });
    } else {
      setSelected((prev) => (prev && prev.kind === kind && prev.id === item.id ? null : { kind, id: item.id }));
    }
    setMoveDrag(null);
  }

  // ── resize drag ──────────────────────────────────────────────

  function startResize(
    e: React.PointerEvent,
    kind: 'table' | 'object',
    item: { id: string; x: number; y: number; width: number; height: number }
  ) {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setResizeDrag({
      kind,
      id: item.id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origWidth: item.width,
      origHeight: item.height,
      x: item.x,
      y: item.y,
      width: item.width,
      height: item.height,
    });
  }

  function resizeMove(e: React.PointerEvent, kind: 'table' | 'object', item: { id: string }) {
    if (!resizeDrag || resizeDrag.kind !== kind || resizeDrag.id !== item.id || resizeDrag.pointerId !== e.pointerId)
      return;
    e.stopPropagation();
    const rect = floorRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = ((e.clientX - resizeDrag.startClientX) / rect.width) * layout.width;
    const dy = ((e.clientY - resizeDrag.startClientY) / rect.height) * layout.height;
    const minSize = kind === 'table' ? MIN_TABLE_SIZE : MIN_OBJECT_SIZE;
    const maxW = layout.width - resizeDrag.x;
    const maxH = layout.height - resizeDrag.y;
    const width = Math.min(Math.max(resizeDrag.origWidth + dx, minSize), maxW);
    const height = Math.min(Math.max(resizeDrag.origHeight + dy, minSize), maxH);
    setResizeDrag({ ...resizeDrag, width, height });
  }

  function resizeUp(e: React.PointerEvent, kind: 'table' | 'object', item: { id: string }) {
    if (!resizeDrag || resizeDrag.kind !== kind || resizeDrag.id !== item.id || resizeDrag.pointerId !== e.pointerId)
      return;
    e.stopPropagation();
    if (kind === 'table') updateTable(item.id, { width: resizeDrag.width, height: resizeDrag.height });
    else updateObject(item.id, { width: resizeDrag.width, height: resizeDrag.height });
    setResizeDrag(null);
  }

  // ── table / object CRUD ──────────────────────────────────────

  function updateTable(id: string, patch: Partial<RestaurantTable>) {
    setLayout({ ...layout, tables: layout.tables.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  }

  function updateObject(id: string, patch: Partial<LayoutObject>) {
    setLayout({ ...layout, objects: layout.objects.map((o) => (o.id === id ? { ...o, ...patch } : o)) });
  }

  /** Cascades new items diagonally from center so they don't stack exactly on an existing one. */
  function spawnPosition(width: number, height: number, existingCount: number) {
    const step = 24;
    const offset = (existingCount % 8) * step;
    return clampPosition(
      (layout.width - width) / 2 + offset,
      (layout.height - height) / 2 + offset,
      width,
      height
    );
  }

  function addTable() {
    const width = 150;
    const height = 150;
    const { x, y } = spawnPosition(width, height, layout.tables.length);
    const table: RestaurantTable = {
      id: uid(),
      name: `Masa ${layout.tables.length + 1}`,
      x,
      y,
      width,
      height,
      shape: 'square',
    };
    setLayout({ ...layout, tables: [...layout.tables, table] });
    setSelected({ kind: 'table', id: table.id });
  }

  function requestDeleteTable(table: RestaurantTable) {
    const order = openOrders[table.id];
    if (order && order.items.length > 0) setBlockedDeleteTarget(table);
    else setDeleteTableTarget(table);
  }

  function confirmDeleteTable(table: RestaurantTable) {
    setLayout({ ...layout, tables: layout.tables.filter((t) => t.id !== table.id) });
    if (selected?.id === table.id) setSelected(null);
  }

  function addObject(type: LayoutObjectType) {
    const meta = OBJECT_TYPE_META[type];
    const width = meta.defaultWidth;
    const height = meta.defaultHeight;
    const { x, y } = spawnPosition(width, height, layout.objects.length);
    const obj: LayoutObject = {
      id: uid(),
      name: meta.label,
      type,
      x,
      y,
      width,
      height,
    };
    setLayout({ ...layout, objects: [...layout.objects, obj] });
    setSelected({ kind: 'object', id: obj.id });
    setObjectPicker(false);
  }

  function confirmDeleteObject(obj: LayoutObject) {
    setLayout({ ...layout, objects: layout.objects.filter((o) => o.id !== obj.id) });
    if (selected?.id === obj.id) setSelected(null);
  }

  function setFloorSize(width: number, height: number) {
    const w = Math.min(Math.max(Math.round(width), MIN_FLOOR_WIDTH), MAX_FLOOR_WIDTH);
    const h = Math.min(Math.max(Math.round(height), MIN_FLOOR_HEIGHT), MAX_FLOOR_HEIGHT);
    const nextLayout = { ...layout, width: w, height: h };
    setLayout({
      ...nextLayout,
      tables: layout.tables.map((t) => clampToBounds(t, w, h, MIN_TABLE_SIZE)),
      objects: layout.objects.map((o) => clampToBounds(o, w, h, MIN_OBJECT_SIZE)),
    });
  }

  function clampToBounds<T extends { x: number; y: number; width: number; height: number }>(
    item: T,
    w: number,
    h: number,
    minSize: number
  ): T {
    const width = Math.min(Math.max(item.width, minSize), w);
    const height = Math.min(Math.max(item.height, minSize), h);
    const x = Math.min(Math.max(item.x, 0), w - width);
    const y = Math.min(Math.max(item.y, 0), h - height);
    return { ...item, x, y, width, height };
  }

  function handleSave() {
    setLayout(layout);
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1500);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Masa Düzeni Editörü</h2>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400 px-1">
        Masaları ve nesneleri sürükleyerek taşıyın, seçince sağ alttaki tutamaçtan yeniden boyutlandırın.
      </p>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        {/* Floor editor column */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <NumberField label="Alan genişliği" value={layout.width} onChange={(v) => setFloorSize(v, layout.height)} />
            <NumberField label="Alan yüksekliği" value={layout.height} onChange={(v) => setFloorSize(layout.width, v)} />
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 px-1">
            Min {MIN_FLOOR_WIDTH}×{MIN_FLOOR_HEIGHT}, Maks {MAX_FLOOR_WIDTH}×{MAX_FLOOR_HEIGHT}
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={addTable}
              className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2.5 text-sm font-bold text-white active:scale-95 transition-transform"
            >
              <Plus size={16} />
              Masa Ekle
            </button>
            <button
              onClick={() => setObjectPicker(true)}
              className="flex items-center gap-1.5 rounded-xl bg-slate-700 px-3 py-2.5 text-sm font-bold text-white active:scale-95 transition-transform"
            >
              <Plus size={16} />
              Nesne Ekle
            </button>
            <button
              onClick={() => setConfirmReset(true)}
              className="flex items-center gap-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 px-3 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-300 active:scale-95 transition-transform"
            >
              <RotateCcw size={16} />
              Sıfırla
            </button>
            <button
              onClick={handleSave}
              className="flex items-center gap-1.5 rounded-xl bg-green-600 px-3 py-2.5 text-sm font-bold text-white active:scale-95 transition-transform"
            >
              <Save size={16} />
              Kaydet
            </button>
            {savedFlash && (
              <span className="flex items-center text-sm font-semibold text-green-600 dark:text-green-400">
                Kaydedildi ✓
              </span>
            )}
          </div>

          {/* Floor plan */}
          <div
            ref={floorRef}
            className="relative w-full overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-200/60 dark:bg-slate-900/60 touch-none select-none"
            style={{ aspectRatio: `${layout.width} / ${layout.height}` }}
          >
            {layout.objects.map((obj) => {
              const isDraggingMove = moveDrag?.kind === 'object' && moveDrag.id === obj.id;
              const isDraggingResize = resizeDrag?.kind === 'object' && resizeDrag.id === obj.id;
              const pos = isDraggingMove
                ? { ...obj, x: moveDrag.x, y: moveDrag.y }
                : isDraggingResize
                  ? { ...obj, width: resizeDrag.width, height: resizeDrag.height }
                  : obj;
              const isSel = selected?.kind === 'object' && selected.id === obj.id;
              return (
                <DraggableBox
                  key={obj.id}
                  x={pos.x}
                  y={pos.y}
                  width={pos.width}
                  height={pos.height}
                  floorW={layout.width}
                  floorH={layout.height}
                  selected={isSel}
                  className={`z-0 flex items-center justify-center rounded-md ${OBJECT_TYPE_META[obj.type].colorClass}`}
                  onMoveDown={(e) => startMove(e, 'object', obj)}
                  onMoveMove={(e) => moveMove(e, 'object', obj)}
                  onMoveUp={(e) => moveUp(e, 'object', obj)}
                  onResizeDown={(e) => startResize(e, 'object', obj)}
                  onResizeMove={(e) => resizeMove(e, 'object', obj)}
                  onResizeUp={(e) => resizeUp(e, 'object', obj)}
                >
                  <span className="pointer-events-none truncate px-1 text-center text-[10px] font-bold text-white/90">
                    {obj.name}
                  </span>
                </DraggableBox>
              );
            })}

            {layout.tables.map((table) => {
              const isDraggingMove = moveDrag?.kind === 'table' && moveDrag.id === table.id;
              const isDraggingResize = resizeDrag?.kind === 'table' && resizeDrag.id === table.id;
              const pos = isDraggingMove
                ? { ...table, x: moveDrag.x, y: moveDrag.y }
                : isDraggingResize
                  ? { ...table, width: resizeDrag.width, height: resizeDrag.height }
                  : table;
              const isSel = selected?.kind === 'table' && selected.id === table.id;
              return (
                <DraggableBox
                  key={table.id}
                  x={pos.x}
                  y={pos.y}
                  width={pos.width}
                  height={pos.height}
                  floorW={layout.width}
                  floorH={layout.height}
                  selected={isSel}
                  className={`z-10 flex items-center justify-center shadow-md ${
                    table.shape === 'circle' ? 'rounded-full' : 'rounded-xl'
                  } ${
                    isSel
                      ? 'bg-blue-600 text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-2 border-slate-300 dark:border-slate-600'
                  }`}
                  onMoveDown={(e) => startMove(e, 'table', table)}
                  onMoveMove={(e) => moveMove(e, 'table', table)}
                  onMoveUp={(e) => moveUp(e, 'table', table)}
                  onResizeDown={(e) => startResize(e, 'table', table)}
                  onResizeMove={(e) => resizeMove(e, 'table', table)}
                  onResizeUp={(e) => resizeUp(e, 'table', table)}
                >
                  <span className="pointer-events-none max-w-full truncate px-1 text-center text-sm font-extrabold">
                    {table.name}
                  </span>
                </DraggableBox>
              );
            })}
          </div>
        </div>

        {/* Inspector column */}
        <div className="space-y-3 lg:sticky lg:top-4 lg:self-start">
          {selectedTable && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">Masa Ayarları</h3>
              <label className="block">
                <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">Masa Adı</span>
                <input
                  type="text"
                  value={selectedTable.name}
                  onChange={(e) => updateTable(selectedTable.id, { name: e.target.value })}
                  className="mt-1 w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-blue-500 focus:outline-none p-3 text-base text-slate-900 dark:text-white"
                />
              </label>

              <div>
                <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">Şekil</span>
                <div className="mt-1 flex gap-2">
                  {SHAPES.map(({ shape, label, icon: Icon }) => (
                    <button
                      key={shape}
                      onClick={() => updateTable(selectedTable.id, { shape })}
                      className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold transition-colors ${
                        selectedTable.shape === shape
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Icon size={16} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <NumberField
                  label="X"
                  value={selectedTable.x}
                  onChange={(v) => updateTable(selectedTable.id, clampBox({ ...selectedTable, x: v }, MIN_TABLE_SIZE))}
                />
                <NumberField
                  label="Y"
                  value={selectedTable.y}
                  onChange={(v) => updateTable(selectedTable.id, clampBox({ ...selectedTable, y: v }, MIN_TABLE_SIZE))}
                />
                <NumberField
                  label="Genişlik"
                  value={selectedTable.width}
                  onChange={(v) =>
                    updateTable(selectedTable.id, clampBox({ ...selectedTable, width: v }, MIN_TABLE_SIZE))
                  }
                />
                <NumberField
                  label="Yükseklik"
                  value={selectedTable.height}
                  onChange={(v) =>
                    updateTable(selectedTable.id, clampBox({ ...selectedTable, height: v }, MIN_TABLE_SIZE))
                  }
                />
              </div>

              <button
                onClick={() => requestDeleteTable(selectedTable)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-50 dark:bg-red-500/10 py-3 font-bold text-red-600 dark:text-red-400 active:scale-95 transition-transform"
              >
                <Trash2 size={18} />
                Masayı Sil
              </button>
            </div>
          )}

          {selectedObject && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">Nesne Ayarları</h3>
              <label className="block">
                <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">Ad</span>
                <input
                  type="text"
                  value={selectedObject.name}
                  onChange={(e) => updateObject(selectedObject.id, { name: e.target.value })}
                  className="mt-1 w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-blue-500 focus:outline-none p-3 text-base text-slate-900 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">Tip</span>
                <select
                  value={selectedObject.type}
                  onChange={(e) =>
                    updateObject(selectedObject.id, { type: e.target.value as LayoutObjectType })
                  }
                  className="mt-1 w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-blue-500 focus:outline-none p-3 text-base text-slate-900 dark:text-white"
                >
                  {OBJECT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {OBJECT_TYPE_META[t].label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <NumberField
                  label="X"
                  value={selectedObject.x}
                  onChange={(v) => updateObject(selectedObject.id, clampBox({ ...selectedObject, x: v }, MIN_OBJECT_SIZE))}
                />
                <NumberField
                  label="Y"
                  value={selectedObject.y}
                  onChange={(v) => updateObject(selectedObject.id, clampBox({ ...selectedObject, y: v }, MIN_OBJECT_SIZE))}
                />
                <NumberField
                  label="Genişlik"
                  value={selectedObject.width}
                  onChange={(v) =>
                    updateObject(selectedObject.id, clampBox({ ...selectedObject, width: v }, MIN_OBJECT_SIZE))
                  }
                />
                <NumberField
                  label="Yükseklik"
                  value={selectedObject.height}
                  onChange={(v) =>
                    updateObject(selectedObject.id, clampBox({ ...selectedObject, height: v }, MIN_OBJECT_SIZE))
                  }
                />
              </div>

              <button
                onClick={() => setDeleteObjectTarget(selectedObject)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-50 dark:bg-red-500/10 py-3 font-bold text-red-600 dark:text-red-400 active:scale-95 transition-transform"
              >
                <Trash2 size={18} />
                Nesneyi Sil
              </button>
            </div>
          )}

          {!selectedTable && !selectedObject && (
            <div className="rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 p-6 text-center text-sm text-slate-400 dark:text-slate-500">
              Düzenlemek için bir masa veya nesne seçin.
            </div>
          )}
        </div>
      </div>

      {/* Object type picker sheet */}
      {objectPicker && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 animate-fade-in"
          onClick={() => setObjectPicker(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl bg-white dark:bg-slate-900 p-4 pb-8 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-3">Nesne Türü Seç</h3>
            <div className="grid grid-cols-2 gap-2">
              {OBJECT_TYPES.map((type) => (
                <button
                  key={type}
                  onClick={() => addObject(type)}
                  className="flex items-center gap-2 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-4 font-bold text-slate-900 dark:text-white active:scale-95 active:border-blue-500 transition-all"
                >
                  <span className={`h-4 w-4 shrink-0 rounded ${OBJECT_TYPE_META[type].colorClass}`} />
                  {OBJECT_TYPE_META[type].label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTableTarget}
        title="Masayı Sil"
        message={`"${deleteTableTarget?.name}" düzenden kaldırılacak. Bu işlem geri alınamaz.`}
        confirmLabel="Sil"
        danger
        onConfirm={() => {
          if (deleteTableTarget) confirmDeleteTable(deleteTableTarget);
          setDeleteTableTarget(null);
        }}
        onCancel={() => setDeleteTableTarget(null)}
      />

      <ConfirmDialog
        open={!!blockedDeleteTarget}
        title="Silinemez"
        message="Bu masada açık sipariş var. Önce hesabı kapatın."
        confirmLabel="Tamam"
        alertOnly
        onConfirm={() => setBlockedDeleteTarget(null)}
        onCancel={() => setBlockedDeleteTarget(null)}
      />

      <ConfirmDialog
        open={!!deleteObjectTarget}
        title="Nesneyi Sil"
        message={`"${deleteObjectTarget?.name}" düzenden kaldırılacak.`}
        confirmLabel="Sil"
        danger
        onConfirm={() => {
          if (deleteObjectTarget) confirmDeleteObject(deleteObjectTarget);
          setDeleteObjectTarget(null);
        }}
        onCancel={() => setDeleteObjectTarget(null)}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Masa Düzenini Sıfırla"
        message="Alan boyutu, masalar ve nesneler varsayılan düzene dönecek. Açık siparişler etkilenmez ama silinen masalara bağlı siparişler görünmez olabilir."
        confirmLabel="Sıfırla"
        danger
        onConfirm={() => {
          resetLayout();
          setSelected(null);
          setConfirmReset(false);
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
}
