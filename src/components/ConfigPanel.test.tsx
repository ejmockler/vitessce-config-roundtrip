import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfigPanel, type ConfigPanelProps } from './ConfigPanel';

function setup(overrides: Partial<ConfigPanelProps> = {}) {
  const props: ConfigPanelProps = {
    name: 'Codeluppi',
    version: '1.0.18',
    changes: [],
    zoom: 0.75,
    onZoom: vi.fn(),
    onExport: vi.fn(),
    onImport: vi.fn(),
    onReset: vi.fn(),
    error: null,
    notice: null,
    ...overrides,
  };
  render(<ConfigPanel {...props} />);
  return props;
}

describe('ConfigPanel', () => {
  it('passes the text of an imported file to onImport', async () => {
    const props = setup();
    const file = new File(['{"version":"1.0.15"}'], 'saved.json', { type: 'application/json' });
    await userEvent.upload(screen.getByLabelText('Configuration file'), file);
    expect(props.onImport).toHaveBeenCalledWith('{"version":"1.0.15"}', 'saved.json');
  });

  it('exports and resets on request', async () => {
    const props = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Export JSON' }));
    await userEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(props.onExport).toHaveBeenCalledOnce();
    expect(props.onReset).toHaveBeenCalledOnce();
  });

  it('announces an import error', () => {
    setup({ error: 'Not valid JSON: unexpected token' });
    expect(screen.getByRole('alert')).toHaveTextContent('Not valid JSON');
  });

  it('lists each changed setting with its old and new value', () => {
    setup({
      changes: [
        { type: 'embeddingZoom', scope: 'TSNE', before: 0.75, after: 2.5 },
        { type: 'featureSelection', scope: 'A', before: undefined, after: ['Gad2'] },
      ],
    });
    expect(screen.getByRole('heading', { name: 'Changes since load (2)' })).toBeInTheDocument();
    const zoomRow = screen.getByRole('row', { name: /embeddingZoom/ });
    expect(within(zoomRow).getByText('0.75')).toBeInTheDocument();
    expect(within(zoomRow).getByText('2.5')).toBeInTheDocument();
    const geneRow = screen.getByRole('row', { name: /featureSelection/ });
    expect(within(geneRow).getByText('not set')).toBeInTheDocument();
    expect(within(geneRow).getByText('["Gad2"]')).toBeInTheDocument();
  });

  it('labels the zoom slider with its value', () => {
    setup({ zoom: 2 });
    expect(screen.getByLabelText('t-SNE zoom: 2.00')).toHaveValue('2');
  });
});
