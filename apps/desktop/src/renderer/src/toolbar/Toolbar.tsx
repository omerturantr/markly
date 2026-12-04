import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_TOOL_STATE,
  PRESET_COLORS,
  STROKE_WIDTHS,
  type DrawMode,
  type HistoryState,
  type ToolbarOrientation,
  type ToolState,
} from '@markly/shared';
import {
  CloseIcon,
  GripIcon,
  PenIcon,
  PointerIcon,
  RedoIcon,
  RotateIcon,
  TrashIcon,
  UndoIcon,
} from './icons';

const api = window.markly;
const isMac = navigator.userAgent.includes('Mac');
const mod = isMac ? '⌘' : 'Ctrl';

export function Toolbar() {
  const [mode, setMode] = useState<DrawMode>('click-through');
  const [tool, setTool] = useState<ToolState>(DEFAULT_TOOL_STATE);
  const [history, setHistory] = useState<HistoryState>({ canUndo: false, canRedo: false });
  const [orientation, setOrientation] = useState<ToolbarOrientation>('horizontal');

  useEffect(() => {
    void api.getMode().then(setMode);
    void api.getTool().then(setTool);
    void api.getHistory().then(setHistory);
    void api.getToolbarState().then((s) => setOrientation(s.orientation));
    const offs = [
      api.onModeChanged(setMode),
      api.onToolChanged(setTool),
      api.onHistoryChanged(setHistory),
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
  }, []);

  const toggleOrientation = () => {
    const next = orientation === 'horizontal' ? 'vertical' : 'horizontal';
    setOrientation(next);
    api.setToolbarOrientation(next);
  };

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

      <div className="group">
        <button
          type="button"
          className={mode === 'draw' ? 'active' : ''}
          aria-pressed={mode === 'draw'}
          title={`Draw (${mod}+Shift+D)`}
          aria-label="Draw mode"
          onClick={() => void api.setMode('draw')}
        >
          <PenIcon />
        </button>
        <button
          type="button"
          className={mode === 'click-through' ? 'active' : ''}
          aria-pressed={mode === 'click-through'}
          title={`Click through, keep drawings (${mod}+Shift+C)`}
          aria-label="Click-through mode"
          onClick={() => void api.setMode('click-through')}
        >
          <PointerIcon />
        </button>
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
            style={{ '--swatch': color } as React.CSSProperties}
            onClick={() => api.setTool({ color })}
          />
        ))}
      </div>

      <div className="sep" />

      <div className="group" role="radiogroup" aria-label="Stroke width">
        {STROKE_WIDTHS.map((width) => (
          <button
            key={width}
            type="button"
            role="radio"
            aria-checked={tool.width === width}
            aria-label={`Width ${width}`}
            className={`width ${tool.width === width ? 'active' : ''}`}
            onClick={() => api.setTool({ width })}
          >
            <span
              className="dot"
              style={{
                width: Math.min(18, width + 2),
                height: Math.min(18, width + 2),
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
          title={`Undo (${mod}+Z)`}
          aria-label="Undo"
          onClick={() => api.requestCanvas('undo')}
        >
          <UndoIcon />
        </button>
        <button
          type="button"
          disabled={!history.canRedo}
          title={`Redo (${mod}+Y)`}
          aria-label="Redo"
          onClick={() => api.requestCanvas('redo')}
        >
          <RedoIcon />
        </button>
        <button
          type="button"
          title={`Clear all (${mod}+Shift+X)`}
          aria-label="Clear all"
          onClick={() => api.requestCanvas('clear-all')}
        >
          <TrashIcon />
        </button>
      </div>

      <div className="sep" />

      <div className="group">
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
          title="Hide toolbar (tray icon brings it back)"
          aria-label="Hide toolbar"
          onClick={() => api.hideToolbar()}
        >
          <CloseIcon />
        </button>
      </div>
    </div>
  );
}
