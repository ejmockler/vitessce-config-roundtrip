import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConfigPanel } from './components/ConfigPanel';
import { codeluppi } from './config/codeluppi';
import {
  adoptDefaults,
  diffCoordination,
  getCoordinationValue,
  parseConfig,
  serializeConfig,
  setCoordinationValue,
  type ViewConfig,
} from './config/roundtrip';

// Vitessce is large; load it after the panel has rendered.
const Vitessce = lazy(() => import('vitessce').then((m) => ({ default: m.Vitessce })));

const initial = (() => {
  const result = parseConfig(JSON.stringify(codeluppi));
  if (!result.ok) throw new Error(result.error);
  return result.config;
})();

function useWindowHeight() {
  const [height, setHeight] = useState(window.innerHeight);
  useEffect(() => {
    const update = () => setHeight(window.innerHeight);
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return height;
}

function download(text: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export default function App() {
  // `loaded` is what Vitessce was last given. It changes only when this app
  // sets a value, imports a file or resets, because a new object makes
  // Vitessce initialise again. `live` follows every change made inside the
  // views, reported through onConfigChange.
  const [loaded, setLoaded] = useState<ViewConfig>(initial);
  const [baseline, setBaseline] = useState<ViewConfig>(initial);
  const [live, setLive] = useState<ViewConfig>(initial);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const height = useWindowHeight();

  // onConfigChange fires on every frame of a pan or zoom. Keep the newest
  // value and publish it to React state at most once per animation frame.
  const pending = useRef<ViewConfig | null>(null);
  const frame = useRef(0);
  const onConfigChange = useCallback((next: ViewConfig) => {
    pending.current = next;
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      if (pending.current) setLive(pending.current);
    });
  }, []);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // After a configuration loads, Vitessce fills in defaults and fits each
  // view to its data. Until the person first touches the page, everything it
  // reports is that start-up work, so the baseline simply follows it.
  const touched = useRef(false);
  useEffect(() => {
    const touch = () => {
      touched.current = true;
    };
    const events = ['pointerdown', 'keydown', 'wheel'] as const;
    events.forEach((e) => window.addEventListener(e, touch, { capture: true, passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, touch, { capture: true }));
  }, []);

  const load = useCallback((config: ViewConfig, asBaseline: boolean) => {
    pending.current = null;
    setLoaded(config);
    setLive(config);
    if (asBaseline) {
      touched.current = false;
      setBaseline(config);
    }
  }, []);

  useEffect(() => {
    setBaseline((current) => (touched.current ? adoptDefaults(current, live) : live));
  }, [live]);

  const changes = useMemo(
    () => diffCoordination(adoptDefaults(baseline, live), live),
    [baseline, live],
  );
  const zoom = Number(getCoordinationValue(live, 'embeddingZoom', 'TSNE') ?? 0);

  return (
    <div className="app">
      <ConfigPanel
        name={live.name}
        version={live.version}
        changes={changes}
        zoom={zoom}
        error={error}
        notice={notice}
        onZoom={(value) => {
          touched.current = true;
          load(setCoordinationValue(live, 'embeddingZoom', 'TSNE', value), false);
        }}
        onExport={() => {
          download(serializeConfig(live), 'view-config.json');
          setError(null);
          setNotice('Exported the current view as view-config.json.');
        }}
        onImport={(text, fileName) => {
          const result = parseConfig(text);
          if (!result.ok) {
            setNotice(null);
            setError(`${fileName}: ${result.error}`);
            return;
          }
          setError(null);
          setNotice(
            result.upgradedFrom
              ? `Loaded ${fileName}, upgraded from schema ${result.upgradedFrom} to ${result.config.version}.`
              : `Loaded ${fileName}.`,
          );
          load(result.config, true);
        }}
        onReset={() => {
          setError(null);
          setNotice(null);
          load(initial, true);
        }}
      />
      <main>
        <Suspense fallback={<p className="loading">Loading Vitessce…</p>}>
          <Vitessce
            config={loaded}
            height={height}
            theme="light"
            onConfigChange={onConfigChange}
          />
        </Suspense>
      </main>
    </div>
  );
}
