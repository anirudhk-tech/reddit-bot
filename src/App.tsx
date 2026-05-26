import { useEffect, useState } from 'react';
import { SubredditInput } from './components/SubredditInput';
import { RecentList } from './components/RecentList';
import { PresetPicker } from './components/PresetPicker';
import { PromptBox } from './components/PromptBox';
import { ProviderSelect } from './components/ProviderSelect';
import { ResultsList } from './components/ResultsList';
import { DebugPanel } from './components/DebugPanel';
import { getProviders, getRecent, runAnalysis } from './lib/api';
import type { ProviderInfo, RunResponse } from '../shared/types';

export default function App() {
  const [subreddits, setSubreddits] = useState('');
  const [prompt, setPrompt] = useState('');
  const [provider, setProvider] = useState('gemini');
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RunResponse | null>(null);

  useEffect(() => {
    getRecent().then(setRecent).catch((e) => console.error('GET /api/recent', e));
    getProviders()
      .then((p) => {
        setProviders(p);
        const preferred = p.find((x) => x.available) ?? p[0];
        if (preferred) setProvider(preferred.id);
      })
      .catch((e) => console.error('GET /api/providers', e));
  }, []);

  const canRun = Boolean(subreddits.trim() && prompt.trim()) && !loading;

  async function handleRun() {
    setLoading(true);
    setError(null);
    try {
      const res = await runAnalysis({ subreddits, prompt, provider });
      setResult(res);
      setRecent(await getRecent());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app">
      <header className="app-head">
        <h1>Reddit Research Dashboard</h1>
        <p className="tagline">prompt + subreddits → linked insights</p>
      </header>

      <section className="panel">
        <SubredditInput value={subreddits} onChange={setSubreddits} />
        <RecentList recent={recent} onPick={setSubreddits} />

        <PresetPicker activePrompt={prompt} onPick={setPrompt} />
        <PromptBox value={prompt} onChange={setPrompt} />

        <div className="run-row">
          <ProviderSelect providers={providers} value={provider} onChange={setProvider} />
          <button type="button" className="run" disabled={!canRun} onClick={handleRun}>
            {loading ? 'Running…' : 'Run'}
          </button>
        </div>
        {error && <p className="error">⚠ {error}</p>}
      </section>

      {result && (
        <section className="panel">
          <ResultsList insights={result.insights} warnings={result.debug.sourceUrlWarnings} />
          <DebugPanel debug={result.debug} />
        </section>
      )}
    </div>
  );
}
