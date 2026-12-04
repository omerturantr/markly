import { useEffect, useState } from 'react';
import type { AppInfo } from '@markly/shared';

export function App() {
  const [info, setInfo] = useState<AppInfo | null>(null);

  useEffect(() => {
    void window.markly.getAppInfo().then(setInfo);
  }, []);

  return (
    <main className="shell">
      <h1>Markly</h1>
      <p data-testid="app-info">{info ? `v${info.version} · ${info.platform}` : 'Loading…'}</p>
    </main>
  );
}
