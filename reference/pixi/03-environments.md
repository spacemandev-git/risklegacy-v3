# PixiJS Environments

PixiJS can run in various environments including browsers, Web Workers, and custom execution contexts like Node.js.

---

## Browser Environment

For browser environments, PixiJS uses the `BrowserAdapter` by default. No configuration needed:

```ts
import { Application } from 'pixi.js';

const app = new Application();

await app.init({
  width: 800,
  height: 600,
});

document.body.appendChild(app.canvas);
```

---

## Web Workers

Web Workers provide a parallel execution environment for offloading rendering tasks. Use the `WebWorkerAdapter`:

```ts
import { DOMAdapter, WebWorkerAdapter, Application } from 'pixi.js';

// Must be set before creating anything in PixiJS
DOMAdapter.set(WebWorkerAdapter);

const app = new Application();

await app.init({
  width: 800,
  height: 600,
});

app.canvas; // OffscreenCanvas
```

---

## Custom Environments

For non-standard environments, create a custom adapter implementing the `Adapter` interface:

```ts
import { DOMAdapter } from 'pixi.js';

const CustomAdapter = {
  createCanvas: (width, height) => { /* custom implementation */ },
  getCanvasRenderingContext2D: () => { /* custom implementation */ },
  getWebGLRenderingContext: () => { /* custom implementation */ },
  getNavigator: () => ({ userAgent: 'Custom', gpu: null }),
  getBaseUrl: () => 'custom://',
  fetch: async (url, options) => { /* custom fetch */ },
  parseXML: (xml) => { /* custom XML parser */ },
};

DOMAdapter.set(CustomAdapter);
```

---

## Adapter API

The `DOMAdapter` provides access to platform-specific functionality:

```ts
import { DOMAdapter, BrowserAdapter } from 'pixi.js';

// Set the adapter
DOMAdapter.set(BrowserAdapter);

// Get the current adapter
const adapter = DOMAdapter.get();
adapter.createCanvas(800, 600);
```

### Built-in Adapters

| Adapter | Use Case |
|---------|----------|
| `BrowserAdapter` | Standard browser environment (default) |
| `WebWorkerAdapter` | Web Worker environment with OffscreenCanvas |
