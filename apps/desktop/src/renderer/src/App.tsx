import { useCallback, useEffect, useState } from 'react';
import {
  ACTION_LABELS,
  formatAccelerator,
  keyEventToAccelerator,
  type ActionId,
  type AppInfo,
  type ShortcutBinding,
  type ShortcutsState,
  type ToolbarState,
} from '@markly/shared';

const api = window.markly;
type Kind = keyof ShortcutBinding;

const GROUPS: { title: string; actions: ActionId[] }[] = [
  {
    title: 'Tools',
    actions: [
      'pen',
      'highlighter',
      'eraser',
      'line',
      'arrow',
      'rectangle',
      'ellipse',
      'text',
      'marker',
    ],
  },
  { title: 'Modes', actions: ['cursor', 'whiteboard', 'hideShow'] },
  { title: 'Edit', actions: ['undo', 'redo', 'clearAll'] },
  { title: 'App', actions: ['toolbar', 'quit'] },
];

function ShortcutField({
  value,
  kind,
  label,
  onChange,
}: {
  value: string;
  kind: Kind;
  label: string;
  onChange: (accelerator: string) => void;
}) {
  const [recording, setRecording] = useState(false);

  const stop = useCallback(() => {
    setRecording(false);
    api.suspendShortcuts(false);
  }, []);

  useEffect(() => {
    if (!recording) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        stop();
        return;
      }
      const accel = keyEventToAccelerator(e, api.platform);
      if (!accel) return; // only modifiers so far
      onChange(accel);
      stop();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', stop);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('blur', stop);
    };
  }, [recording, onChange, stop]);

  return (
    <div className={`field ${recording ? 'recording' : ''}`}>
      <button
        type="button"
        className="keys"
        aria-label={`${label}: ${kind === 'global' ? 'global shortcut' : 'key while drawing'}`}
        onClick={() => {
          setRecording(true);
          api.suspendShortcuts(true);
        }}
      >
        {recording ? (
          'Press keys… (Esc cancels)'
        ) : value ? (
          formatAccelerator(value, api.platform)
        ) : (
          <span className="none">None</span>
        )}
      </button>
      {value && !recording && (
        <button
          type="button"
          className="clear"
          aria-label={`Remove ${label} shortcut`}
          title="Remove"
          onClick={() => onChange('')}
        >
          ×
        </button>
      )}
    </div>
  );
}

export function App() {
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [state, setState] = useState<ShortcutsState | null>(null);
  const [toolbar, setToolbar] = useState<ToolbarState | null>(null);

  useEffect(() => {
    void api.getAppInfo().then(setInfo);
    void api.getShortcuts().then(setState);
    void api.getToolbarState().then(setToolbar);
    const offs = [api.onShortcutsChanged(setState), api.onToolbarChanged(setToolbar)];
    return () => offs.forEach((off) => off());
  }, []);

  if (!state) return null;

  const update = (action: ActionId, kind: Kind, accelerator: string) => {
    const map = structuredClone(state.map);
    map[action][kind] = accelerator;
    void api.setShortcuts(map).then(setState);
  };

  const problem = (action: ActionId, kind: Kind): string | null => {
    if (kind === 'global') {
      if (state.invalid[action]) return state.invalid[action] ?? null;
      if (state.failed.includes(action))
        return 'Used by another app or Windows. Pick another combination.';
    }
    const conflict = state.conflicts.find((c) => c.kind === kind && c.actions.includes(action));
    if (conflict) {
      const others = conflict.actions.filter((a) => a !== action).map((a) => ACTION_LABELS[a]);
      return `Same as ${others.join(', ')}.`;
    }
    return null;
  };

  return (
    <main className="settings">
      <header>
        <div>
          <h1>Markly settings</h1>
          <p className="muted" data-testid="app-info">
            {info ? `v${info.version} · ${info.platform}` : 'Loading…'}
          </p>
        </div>
        <div className="actions">
          <button type="button" className="secondary" onClick={() => api.openLogFolder()}>
            Open log folder
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => void api.resetShortcuts().then(setState)}
          >
            Reset shortcuts
          </button>
        </div>
      </header>

      <section className="block">
        <h2>Toolbar</h2>
        <label className="check">
          <input
            type="checkbox"
            checked={toolbar?.autoCollapse ?? true}
            onChange={(e) => {
              const enabled = e.target.checked;
              setToolbar((t) => (t ? { ...t, autoCollapse: enabled } : t));
              api.setToolbarAutoCollapse(enabled);
            }}
          />
          <span>
            Shrink the toolbar to a small button while drawing
            <small>
              It opens again when you go back to the cursor. Click the small button to open it any
              time.
            </small>
          </span>
        </label>
      </section>

      <section>
        <h2>Shortcuts</h2>
        <p className="muted">
          <strong>Global</strong> shortcuts work anywhere, even when another app is in front —
          pressing a tool&apos;s shortcut selects it and starts drawing, pressing it again stops.{' '}
          <strong>Keys while drawing</strong> only work while Markly is in draw mode, so they never
          get in the way of typing. Click a box and press the new keys.
        </p>

        <table>
          <thead>
            <tr>
              <th scope="col">Action</th>
              <th scope="col">Global shortcut</th>
              <th scope="col">Key while drawing</th>
            </tr>
          </thead>
          {GROUPS.map((group) => (
            <tbody key={group.title}>
              <tr className="group-row">
                <th colSpan={3} scope="colgroup">
                  {group.title}
                </th>
              </tr>
              {group.actions.map((action) => (
                <tr key={action} data-action={action}>
                  <th scope="row">{ACTION_LABELS[action]}</th>
                  {(['global', 'key'] as const).map((kind) => {
                    const issue = problem(action, kind);
                    const warning =
                      !issue && kind === 'global' ? state.warnings[action] : undefined;
                    return (
                      <td key={kind} className={issue ? 'has-issue' : warning ? 'has-warning' : ''}>
                        <ShortcutField
                          value={state.map[action][kind]}
                          kind={kind}
                          label={ACTION_LABELS[action]}
                          onChange={(accel) => update(action, kind, accel)}
                        />
                        {issue && (
                          <p className="issue" role="alert">
                            {issue}
                          </p>
                        )}
                        {warning && <p className="warning">{warning}</p>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
        <p className="muted small">
          Keys 1–8 pick a color while drawing. Hold Shift for straight lines, squares and circles.
        </p>
      </section>
    </main>
  );
}
