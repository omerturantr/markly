import { useEffect, useState } from 'react';
import type { AppInfo } from '@markly/shared';

const isMac = navigator.userAgent.includes('Mac');
const mod = isMac ? '⌘' : 'Ctrl';

const SHORTCUTS: [string, string][] = [
  [`${mod} + Shift + D`, 'Start / stop drawing'],
  [`${mod} + Shift + C`, 'Toggle click-through (drawings stay on screen)'],
  [`${mod} + Shift + X`, 'Clear all drawings'],
  ['Esc', 'Stop drawing'],
  [`${mod} + Z / ${mod} + Y`, 'Undo / redo (while drawing)'],
  ['1 – 8', 'Pick a color (while drawing)'],
];

export function App() {
  const [info, setInfo] = useState<AppInfo | null>(null);

  useEffect(() => {
    void window.markly.getAppInfo().then(setInfo);
  }, []);

  return (
    <main className="shell">
      <header>
        <h1>Markly</h1>
        <p data-testid="app-info">{info ? `v${info.version} · ${info.platform}` : 'Loading…'}</p>
      </header>
      <section>
        <h2>Shortcuts</h2>
        <table>
          <tbody>
            {SHORTCUTS.map(([keys, label]) => (
              <tr key={keys}>
                <td>
                  <kbd>{keys}</kbd>
                </td>
                <td>{label}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="hint">Full settings arrive in a later version.</p>
      </section>
    </main>
  );
}
