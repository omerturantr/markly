import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  ACTION_LABELS,
  DEFAULT_SHORTCUTS,
  DEFAULT_TOOL_STATE,
  PRESET_COLORS,
  STROKE_WIDTHS,
  formatAccelerator,
  type ActionId,
  type BoardMode,
  type DrawMode,
  type HistoryState,
  type ShortcutMap,
  type ToolbarOrientation,
  type ToolbarState,
  type ToolId,
  type ToolState,
} from '@markly/shared';
import {
  ArrowIcon,
  BoardIcon,
  CollapseIcon,
  EllipseIcon,
  EraserIcon,
  EyeIcon,
  EyeOffIcon,
  GearIcon,
  GripIcon,
  HighlighterIcon,
  LineIcon,
  MarkerIcon,
  PenIcon,
  PointerIcon,
  PowerIcon,
  RectIcon,
  RedoIcon,
  RotateIcon,
  TextIcon,
  TrashIcon,
  TrayIcon,
  UndoIcon,
} from './icons';

const api = window.markly;

const TOOLS: [ToolId, () => ReactNode][] = [
  ['pen', PenIcon],
  ['highlighter', HighlighterIcon],
  ['eraser', EraserIcon],
  ['line', LineIcon],
  ['arrow', ArrowIcon],
  ['rectangle', RectIcon],
  ['ellipse', EllipseIcon],
  ['text', TextIcon],
  ['marker', MarkerIcon],
];

export function Toolbar() {
  const [mode, setMode] = useState<DrawMode>('click-through');
  const [tool, setTool] = useState<ToolState>(DEFAULT_TOOL_STATE);
  const [history, setHistory] = useState<HistoryState>({ canUndo: false, canRedo: false });
  const [board, setBoard] = useState<BoardMode>('off');
  const [visible, setVisible] = useState(true);
  const [shortcuts, setShortcuts] = useState<ShortcutMap>(DEFAULT_SHORTCUTS);
  const [orientation, setOrientation] = useState<ToolbarOrientation>('horizontal');
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    void api.getMode().then(setMode);
    void api.getTool().then(setTool);
    void api.getHistory().then(setHistory);
    void api.getBoard().then(setBoard);
    void api.getVisibility().then(setVisible);
    void api.getShortcuts().then((s) => setShortcuts(s.map));
    const applyToolbar = (s: ToolbarState) => {
      setOrientation(s.orientation);
      setCollapsed(s.collapsed);
    };
    void api.getToolbarState().then(applyToolbar);
    const offs = [
      api.onModeChanged(setMode),
      api.onToolChanged(setTool),
      api.onHistoryChanged(setHistory),
      api.onBoardChanged(setBoard),
      api.onVisibilityChanged(setVisible),
      api.onShortcutsChanged((s) => setShortcuts(s.map)),
      api.onToolbarChanged(applyToolbar),
    ];
    return () => offs.forEach((off) => off());
  }, []);

  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Fit the window to the toolbar (+ #root padding) whenever its size changes.
    const observer = new ResizeObserver(() => {
      const rect = el.getBoundingClientRect();
      api.resizeToolbar(rect.width + 8, rect.height + 8);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [collapsed]);

  /** "Pen (P · Shift+Z)" */
  const tip = (action: ActionId, label = ACTION_LABELS[action]) => {
    const { key, global } = shortcuts[action];
    const keys = [key, global].filter(Boolean).map((a) => formatAccelerator(a, api.platform));
    return keys.length ? `${label} (${keys.join(' · ')})` : label;
  };

  const toggleOrientation = () => {
    const next = orientation === 'horizontal' ? 'vertical' : 'horizontal';
    setOrientation(next);
    api.setToolbarOrientation(next);
  };

  const drawing = mode === 'draw';

  /**
   * Picking a color or width means "I want to draw": in cursor mode it also switches to
   * the pen; while drawing it just changes the current tool's style.
   */
  const pick = (patch: Partial<ToolState>) => {
    api.setTool(patch);
    if (!drawing) api.runAction('pen');
  };

  if (collapsed) {
    const Current = drawing
      ? (TOOLS.find(([id]) => id === tool.tool)?.[1] ?? PenIcon)
      : PointerIcon;
    return (
      <div
        ref={ref}
        className="mini"
        style={{ '--ring': drawing ? tool.color : '#71717a' } as CSSProperties}
      >
        <button
          type="button"
          className="mini-button"
          title="Open toolbar (drag the ring to move)"
          aria-label="Expand toolbar"
          onClick={() => api.setToolbarCollapsed(false)}
        >
          <Current />
        </button>
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className={`toolbar ${orientation}`}
      role="toolbar"
      aria-label="Markly"
      aria-orientation={orientation}
    >
      <div className="grip" title="Drag">
        <GripIcon />
      </div>

      <div className="group tools" role="radiogroup" aria-label="Tool">
        <button
          type="button"
          role="radio"
          aria-checked={!drawing}
          className={!drawing ? 'active' : ''}
          title={tip('cursor', 'Cursor: click through, drawings stay')}
          aria-label="Click-through mode"
          onClick={() => api.runAction('cursor')}
        >
          <PointerIcon />
        </button>
        {TOOLS.map(([id, Icon]) => {
          const selected = drawing && tool.tool === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              className={selected ? 'active' : ''}
              title={tip(
                id,
                id === 'eraser'
                  ? 'Eraser: left-click removes a whole drawing, right-click only what it touches'
                  : undefined,
              )}
              aria-label={ACTION_LABELS[id]}
              onClick={() => api.runAction(id)}
            >
              <Icon />
            </button>
          );
        })}
      </div>

      <div className="sep" />

      <div className="group colors" role="radiogroup" aria-label="Color">
        {PRESET_COLORS.map((color, i) => (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={tool.color === color}
            aria-label={`Color ${i + 1}`}
            title={`${i + 1}`}
            className={`swatch ${tool.color === color ? 'selected' : ''}`}
            style={{ '--swatch': color } as CSSProperties}
            onClick={() => pick({ color })}
          />
        ))}
      </div>

      <div className="sep" />

      <div className="group widths" role="radiogroup" aria-label="Stroke width">
        {STROKE_WIDTHS.map((width) => (
          <button
            key={width}
            type="button"
            role="radio"
            aria-checked={tool.width === width}
            aria-label={`Width ${width}`}
            className={`width ${tool.width === width ? 'active' : ''}`}
            onClick={() => pick({ width })}
          >
            <span
              className="dot"
              style={{
                width: Math.min(16, width + 2),
                height: Math.min(16, width + 2),
                background: tool.color,
              }}
            />
          </button>
        ))}
      </div>

      <div className="sep" />

      <div className="group">
        <button
          type="button"
          disabled={!history.canUndo}
          title={tip('undo')}
          aria-label="Undo"
          onClick={() => api.runAction('undo')}
        >
          <UndoIcon />
        </button>
        <button
          type="button"
          disabled={!history.canRedo}
          title={tip('redo')}
          aria-label="Redo"
          onClick={() => api.runAction('redo')}
        >
          <RedoIcon />
        </button>
        <button
          type="button"
          title={tip('clearAll')}
          aria-label="Clear all"
          onClick={() => api.runAction('clearAll')}
        >
          <TrashIcon />
        </button>
        <button
          type="button"
          className={board !== 'off' ? `active board-${board}` : ''}
          aria-pressed={board !== 'off'}
          title={tip('whiteboard', `Whiteboard / blackboard (now: ${board})`)}
          aria-label="Whiteboard"
          onClick={() => api.runAction('whiteboard')}
        >
          <BoardIcon />
        </button>
        <button
          type="button"
          aria-pressed={!visible}
          title={tip('hideShow', visible ? 'Hide drawings' : 'Show drawings')}
          aria-label={visible ? 'Hide drawings' : 'Show drawings'}
          onClick={() => api.runAction('hideShow')}
        >
          {visible ? <EyeIcon /> : <EyeOffIcon />}
        </button>
      </div>

      <div className="sep" />

      <div className="group">
        <button
          type="button"
          title="Shrink to a small button"
          aria-label="Collapse toolbar"
          onClick={() => api.setToolbarCollapsed(true)}
        >
          <CollapseIcon />
        </button>
        <button
          type="button"
          title="Settings & shortcuts"
          aria-label="Settings"
          onClick={() => api.openSettings()}
        >
          <GearIcon />
        </button>
        <button
          type="button"
          title="Rotate toolbar"
          aria-label="Rotate toolbar"
          onClick={toggleOrientation}
        >
          <RotateIcon />
        </button>
        <button
          type="button"
          title={tip('toolbar', 'Hide to tray (drawings stay; tray icon brings the toolbar back)')}
          aria-label="Hide to tray"
          onClick={() => api.runAction('toolbar')}
        >
          <TrayIcon />
        </button>
        <button
          type="button"
          className="danger"
          title={tip('quit', 'Exit Markly (removes all drawings)')}
          aria-label="Exit Markly"
          onClick={() => api.runAction('quit')}
        >
          <PowerIcon />
        </button>
      </div>
    </div>
  );
}
