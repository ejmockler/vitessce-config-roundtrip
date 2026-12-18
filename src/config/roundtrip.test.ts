import { describe, expect, it } from 'vitest';
import { codeluppi } from './codeluppi';
import {
  adoptDefaults,
  danglingScopes,
  diffCoordination,
  getCoordinationValue,
  parseConfig,
  serializeConfig,
  setCoordinationValue,
  type ViewConfig,
} from './roundtrip';

function parsed(text: string): ViewConfig {
  const result = parseConfig(text);
  if (!result.ok) throw new Error(result.error);
  return result.config;
}

describe('parseConfig', () => {
  it('accepts the starting configuration and upgrades it to the latest schema', () => {
    const result = parseConfig(JSON.stringify(codeluppi));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.upgradedFrom).toBe('1.0.15');
    expect(result.config.version).not.toBe('1.0.15');
    expect(result.config.layout).toHaveLength(codeluppi.layout.length);
  });

  it('rejects text that is not JSON', () => {
    const result = parseConfig('{ not json');
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(result.error).toMatch(/Not valid JSON/);
  });

  it('rejects JSON that is not an object', () => {
    expect(parseConfig('[1, 2]')).toMatchObject({ ok: false });
    expect(parseConfig('null')).toMatchObject({ ok: false });
  });

  it('rejects an object that does not match the Vitessce schema', () => {
    const result = parseConfig(JSON.stringify({ ...codeluppi, layout: 'nope' }));
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(result.error).toMatch(/Not a valid view configuration: layout: /);
  });

  it('rejects a view that points at an undefined coordination scope', () => {
    const broken = structuredClone(codeluppi);
    broken.layout[1].coordinationScopes = { embeddingType: 'UMAP' };
    const result = parseConfig(JSON.stringify(broken));
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(result.error).toMatch(/embeddingType "UMAP"/);
  });
});

describe('round trip', () => {
  it('export then import gives back an equal configuration', () => {
    const first = parsed(JSON.stringify(codeluppi));
    const second = parsed(serializeConfig(first));
    expect(second).toEqual(first);
    expect(serializeConfig(second)).toBe(serializeConfig(first));
  });

  it('keeps a changed setting through export and import', () => {
    const start = parsed(JSON.stringify(codeluppi));
    const edited = setCoordinationValue(start, 'embeddingZoom', 'TSNE', 2.5);
    const back = parsed(serializeConfig(edited));
    expect(getCoordinationValue(back, 'embeddingZoom', 'TSNE')).toBe(2.5);
    expect(diffCoordination(start, back)).toEqual([
      { type: 'embeddingZoom', scope: 'TSNE', before: 0.75, after: 2.5 },
    ]);
  });

  it('writes the same text whatever the key order', () => {
    const a = { ...codeluppi };
    const b = Object.fromEntries(Object.entries(codeluppi).reverse()) as ViewConfig;
    expect(serializeConfig(a)).toBe(serializeConfig(b));
  });
});

describe('setCoordinationValue', () => {
  it('does not modify its input', () => {
    const before = structuredClone(codeluppi);
    setCoordinationValue(codeluppi, 'embeddingZoom', 'TSNE', 9);
    expect(codeluppi).toEqual(before);
  });

  it('creates the type and scope when they do not exist yet', () => {
    const next = setCoordinationValue(codeluppi, 'featureSelection', 'A', ['Gad2']);
    expect(getCoordinationValue(next, 'featureSelection', 'A')).toEqual(['Gad2']);
  });
});

describe('diffCoordination', () => {
  it('reports nothing for equal configurations', () => {
    expect(diffCoordination(codeluppi, structuredClone(codeluppi))).toEqual([]);
  });

  it('reports added and removed scopes', () => {
    const added = setCoordinationValue(codeluppi, 'featureSelection', 'A', ['Gad2']);
    expect(diffCoordination(codeluppi, added)).toEqual([
      { type: 'featureSelection', scope: 'A', before: undefined, after: ['Gad2'] },
    ]);
    expect(diffCoordination(added, codeluppi)).toEqual([
      { type: 'featureSelection', scope: 'A', before: ['Gad2'], after: undefined },
    ]);
  });

  it('compares object values by content', () => {
    const layer = { stroked: false, visible: true, radius: 0, opacity: 1 };
    const next = setCoordinationValue(codeluppi, 'spatialSegmentationLayer', 'A', layer);
    expect(diffCoordination(codeluppi, next)).toEqual([]);
  });
});

describe('danglingScopes', () => {
  it('finds nothing wrong with the starting configuration', () => {
    expect(danglingScopes(codeluppi)).toEqual([]);
  });

  it('checks every scope of a multi-scope reference', () => {
    const config = structuredClone(codeluppi);
    config.layout[1].coordinationScopes = { embeddingType: ['TSNE', 'missing'] };
    expect(danglingScopes(config)).toEqual(['layout[1] (scatterplot): embeddingType "missing"']);
  });
});

describe('adoptDefaults', () => {
  const filled = setCoordinationValue(codeluppi, 'featureSelection', 'A', null);

  it('takes values for scopes the baseline does not define', () => {
    const baseline = adoptDefaults(codeluppi, filled);
    expect(getCoordinationValue(baseline, 'featureSelection', 'A')).toBeNull();
    expect(diffCoordination(baseline, filled)).toEqual([]);
  });

  it('keeps values the baseline already holds, so later changes still show', () => {
    const baseline = adoptDefaults(codeluppi, filled);
    const selected = setCoordinationValue(filled, 'featureSelection', 'A', ['Gad2']);
    const zoomed = setCoordinationValue(selected, 'embeddingZoom', 'TSNE', 3);
    expect(diffCoordination(adoptDefaults(baseline, zoomed), zoomed)).toEqual([
      { type: 'embeddingZoom', scope: 'TSNE', before: 0.75, after: 3 },
      { type: 'featureSelection', scope: 'A', before: null, after: ['Gad2'] },
    ]);
  });

  it('returns the same object when there is nothing to adopt', () => {
    expect(adoptDefaults(codeluppi, codeluppi)).toBe(codeluppi);
  });
});
