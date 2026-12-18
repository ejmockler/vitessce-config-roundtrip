import { useId, useRef, type ChangeEvent } from 'react';
import type { CoordinationChange } from '../config/roundtrip';

export interface ConfigPanelProps {
  name: string;
  version: string;
  /** Coordination values that differ from the configuration as loaded. */
  changes: CoordinationChange[];
  zoom: number;
  onZoom: (zoom: number) => void;
  onExport: () => void;
  /** Called with the text of the chosen file. */
  onImport: (text: string, fileName: string) => void;
  onReset: () => void;
  error: string | null;
  notice: string | null;
}

function show(value: unknown): string {
  if (value === undefined) return 'not set';
  const text = JSON.stringify(value);
  return text.length > 60 ? `${text.slice(0, 57)}...` : text;
}

export function ConfigPanel(props: ConfigPanelProps) {
  const { name, version, changes, zoom, onZoom, onExport, onImport, onReset, error, notice } =
    props;
  const zoomId = useId();
  const fileRef = useRef<HTMLInputElement>(null);

  async function chosen(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    onImport(await file.text(), file.name);
    // Allow the same file to be chosen again after a failed import.
    event.target.value = '';
  }

  return (
    <aside className="panel" aria-label="View configuration">
      <h1>{name}</h1>
      <p className="meta">Schema version {version}</p>

      <div className="actions">
        <button type="button" onClick={onExport}>
          Export JSON
        </button>
        <button type="button" onClick={() => fileRef.current?.click()}>
          Import JSON
        </button>
        <button type="button" onClick={onReset}>
          Reset
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          aria-label="Configuration file"
          hidden
          onChange={chosen}
        />
      </div>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}

      <label htmlFor={zoomId}>t-SNE zoom: {zoom.toFixed(2)}</label>
      <input
        id={zoomId}
        type="range"
        min={-2}
        max={6}
        step={0.25}
        value={zoom}
        onChange={(e) => onZoom(Number(e.target.value))}
      />

      <h2>Changes since load ({changes.length})</h2>
      {changes.length === 0 ? (
        <p className="meta">Pan, zoom or select cells in any view and the changes appear here.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th scope="col">Setting</th>
              <th scope="col">Before</th>
              <th scope="col">Now</th>
            </tr>
          </thead>
          <tbody>
            {changes.map((c) => (
              <tr key={`${c.type}/${c.scope}`}>
                <th scope="row">
                  {c.type} <span className="scope">{c.scope}</span>
                </th>
                <td>{show(c.before)}</td>
                <td>{show(c.after)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </aside>
  );
}
