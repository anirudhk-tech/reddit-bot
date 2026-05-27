import { useEffect, useState } from 'react';
import { SubredditInput } from './components/SubredditInput';
import { RecentList } from './components/RecentList';
import { PresetPicker } from './components/PresetPicker';
import { PromptBox } from './components/PromptBox';
import { ProviderSelect } from './components/ProviderSelect';
import { ResultsList } from './components/ResultsList';
import { DebugPanel } from './components/DebugPanel';
import { LogPanel } from './components/LogPanel';
import { useLogs } from './lib/useLogs';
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

  const { logs, connected, clientLog, clear } = useLogs();

  useEffect(() => {
    clientLog('info', 'app started');
    getRecent()
      .then((r) => {
        setRecent(r);
        clientLog('debug', `loaded ${r.length} recent input(s)`);
      })
      .catch((e) => clientLog('error', `GET /api/recent failed: ${e?.message ?? e}`));
    getProviders()
      .then((p) => {
        setProviders(p);
        const preferred = p.find((x) => x.available) ?? p[0];
        if (preferred) setProvider(preferred.id);
        clientLog('debug', `providers: ${p.map((x) => `${x.id}${x.available ? '' : '(no key)'}`).join(', ')}`);
      })
      .catch((e) => clientLog('error', `GET /api/providers failed: ${e?.message ?? e}`));
  }, [clientLog]);

  const canRun = Boolean(subreddits.trim() && prompt.trim()) && !loading;

  function applyPreset(p: string) {
    setPrompt(p);
    clientLog('debug', 'applied preset to prompt box');
  }

  function applyRecent(v: string) {
    setSubreddits(v);
    clientLog('debug', `applied recent: ${v}`);
  }

  async function handleRun() {
    setLoading(true);
    setError(null);
    clientLog('info', `run requested: "${subreddits}" via ${provider}`);
    try {
      const res = await runAnalysis({ subreddits, prompt, provider });
      setResult(res);
      clientLog('info', `run done: ${res.insights.length} insight(s) rendered`);
      setRecent(await getRecent());
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      clientLog('error', `run failed: ${msg}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="layout">
      <main className="main">
        <header className="app-head">
          <h1>Reddit Research Dashboard</h1>
          <p className="tagline">prompt + subreddits → linked insights</p>
        </header>

        <section className="panel">
          <SubredditInput value={subreddits} onChange={setSubreddits} />
          <RecentList recent={recent} onPick={applyRecent} />

          <PresetPicker activePrompt={prompt} onPick={applyPreset} />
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
      </main>

      <LogPanel logs={logs} connected={connected} onClear={clear} />
    </div>
  );
}
