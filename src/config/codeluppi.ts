import type { ViewConfig } from './roundtrip';

const CELLS =
  'https://data-1.vitessce.io/0.0.33/main/codeluppi-2018/codeluppi_2018_nature_methods.cells.csv';
const BASE = 'https://data-1.vitessce.io/0.0.33/main/codeluppi-2018';

/**
 * Starting view configuration: osmFISH of mouse somatosensory cortex
 * (Codeluppi et al., Nature Methods 2018), served from Vitessce's public
 * demo bucket. Adapted from the `codeluppi-via-csv` example in the Vitessce
 * repository, without the molecule and image layers so that it loads quickly.
 */
export const codeluppi: ViewConfig = {
  name: 'Codeluppi et al., Nature Methods 2018',
  description: 'Spatial organization of the somatosensory cortex revealed by osmFISH',
  version: '1.0.15',
  initStrategy: 'auto',
  datasets: [
    {
      uid: 'codeluppi',
      name: 'Codeluppi',
      files: [
        {
          fileType: 'obsSegmentations.json',
          url: `${BASE}/codeluppi_2018_nature_methods.cells.segmentations.json`,
        },
        {
          fileType: 'obsLocations.csv',
          url: CELLS,
          options: { obsIndex: 'cell_id', obsLocations: ['X', 'Y'] },
          coordinationValues: { obsType: 'cell' },
        },
        {
          fileType: 'obsEmbedding.csv',
          url: CELLS,
          options: { obsIndex: 'cell_id', obsEmbedding: ['PCA_1', 'PCA_2'] },
          coordinationValues: { obsType: 'cell', embeddingType: 'PCA' },
        },
        {
          fileType: 'obsEmbedding.csv',
          url: CELLS,
          options: { obsIndex: 'cell_id', obsEmbedding: ['TSNE_1', 'TSNE_2'] },
          coordinationValues: { obsType: 'cell', embeddingType: 't-SNE' },
        },
        {
          fileType: 'obsSets.csv',
          url: CELLS,
          options: {
            obsIndex: 'cell_id',
            obsSets: [{ name: 'Cell Type', column: ['Cluster', 'Subcluster'] }],
          },
          coordinationValues: { obsType: 'cell' },
        },
        {
          fileType: 'obsFeatureMatrix.csv',
          url: `${BASE}/codeluppi_2018_nature_methods.cells.matrix.csv`,
          coordinationValues: {
            obsType: 'cell',
            featureType: 'gene',
            featureValueType: 'expression',
          },
        },
      ],
    },
  ],
  coordinationSpace: {
    embeddingType: { PCA: 'PCA', TSNE: 't-SNE' },
    embeddingZoom: { PCA: 0, TSNE: 0.75 },
    spatialZoom: { A: -5.5 },
    spatialTargetX: { A: 16000 },
    spatialTargetY: { A: 20000 },
    spatialSegmentationLayer: {
      A: { opacity: 1, radius: 0, visible: true, stroked: false },
    },
  },
  layout: [
    {
      component: 'spatial',
      coordinationScopes: {
        spatialZoom: 'A',
        spatialTargetX: 'A',
        spatialTargetY: 'A',
        spatialSegmentationLayer: 'A',
      },
      x: 0, y: 0, w: 5, h: 8,
    },
    {
      component: 'scatterplot',
      coordinationScopes: { embeddingType: 'TSNE', embeddingZoom: 'TSNE' },
      x: 5, y: 0, w: 4, h: 4,
    },
    {
      component: 'scatterplot',
      coordinationScopes: { embeddingType: 'PCA', embeddingZoom: 'PCA' },
      x: 5, y: 4, w: 4, h: 4,
    },
    { component: 'obsSets', x: 9, y: 0, w: 3, h: 4 },
    { component: 'featureList', x: 9, y: 4, w: 3, h: 4 },
    { component: 'heatmap', props: { transpose: true }, x: 0, y: 8, w: 12, h: 4 },
  ],
};
