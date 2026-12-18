# Vitessce config round trip

A small React and TypeScript application that embeds [Vitessce](https://vitessce.io)
and saves and reloads its view configuration.

![The application showing an osmFISH dataset, with three changed settings listed in the side panel](docs/screenshot.png)

A Vitessce view configuration is a JSON document that describes the datasets, the
views, and the coordination values the views share (zoom levels, the selected
gene, the selected cell sets and so on). This application shows the whole path
that document takes through a host application:

1. A configuration is validated and handed to the `<Vitessce>` component.
2. As you pan, zoom and select inside the views, Vitessce reports the updated
   configuration through `onConfigChange`. The side panel lists each
   coordination value that differs from the configuration as loaded.
3. The host can write to the configuration as well. The zoom slider in the
   panel sets `embeddingZoom` for the t-SNE scatterplot.
4. **Export JSON** downloads the current configuration. **Import JSON** reads
   one back, validates it, and restores the same view.

The dataset is osmFISH of mouse somatosensory cortex (Codeluppi et al., *Nature
Methods* 2018), read from Vitessce's public demo bucket.

## Run it

Requires Node 20 or later.

```sh
npm install
npm run dev      # development server
npm test         # unit and component tests
npm run build    # type-check and production build
```

## How it is put together

| File | Purpose |
| --- | --- |
| `src/config/roundtrip.ts` | Pure functions: parse and validate, serialize, set a coordination value, compare two configurations. |
| `src/config/codeluppi.ts` | The starting configuration. |
| `src/components/ConfigPanel.tsx` | The side panel. It knows nothing about Vitessce and is tested on its own. |
| `src/App.tsx` | Holds the state and connects the panel to `<Vitessce>`. |

Some decisions worth knowing about:

- **Validation uses Vitessce's own schema.** `parseConfig` calls
  `upgradeAndParse` from `@vitessce/schemas`, so a file written for an older
  schema version is upgraded on import and the panel says so. On top of that
  it rejects a view that refers to a coordination scope the configuration does
  not define, which the schema allows but which makes the view fall back to a
  default without telling anyone.
- **Exports are deterministic.** Keys are sorted before writing, so equal
  configurations produce byte-identical files and two exports can be compared
  with `diff`.
- **Two copies of the configuration.** A new `config` object makes Vitessce
  initialise again, so the application keeps the configuration it last handed
  over separate from the live one reported by `onConfigChange`, and only
  replaces the former on import, reset, or a change made from the panel.
- **Start-up is not a change.** After loading, Vitessce fills in defaults and
  fits each view to its data. Until the first pointer, key or wheel event, the
  baseline follows those updates, so the list of changes starts empty.
- **`onConfigChange` is throttled** to one React state update per animation
  frame, since it fires continuously during a pan or zoom.

## Tests

`npm test` runs 23 tests with Vitest. The tests for `roundtrip.ts` cover
validation, schema upgrade, export followed by import, key-order independence
and the comparison logic. The tests for `ConfigPanel` use Testing Library to
check file import, the error announcement and the table of changes.

The Vitessce views themselves are WebGL and are not rendered in the unit
tests. The full path (change a setting, export, reset, import, export again)
was checked by hand in Chromium; the two exported files were identical.

## Limits

- The panel writes one coordination value. A general editor for the
  coordination space would be the natural next step.
- Changing a value from the panel reloads the configuration into Vitessce,
  which re-initialises the views. Writing through Vitessce's coordination
  store would avoid that.
- No browser-level automated test yet.

## License

MIT
