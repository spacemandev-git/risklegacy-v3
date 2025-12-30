# Application

The `Application` class provides an extensible entry point for PixiJS. It abstracts common tasks like renderer setup and ticker updates.

---

## Creating an Application

```ts
import { Application } from 'pixi.js';

const app = new Application();

await app.init({
  width: 800,
  height: 600,
  backgroundColor: 0x1099bb,
});

document.body.appendChild(app.canvas);
```

---

## Application Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `autoStart` | `boolean` | `true` | Start rendering immediately |
| `resizeTo` | `Window \| HTMLElement` | — | Auto-resize target |
| `sharedTicker` | `boolean` | `false` | Use shared ticker instance |
| `preference` | `'webgl' \| 'webgpu'` | `'webgl'` | Preferred renderer |
| `antialias` | `boolean` | — | Enable anti-aliasing |
| `autoDensity` | `boolean` | — | Adjust canvas for resolution |
| `background` | `ColorSource` | — | Alias for `backgroundColor` |
| `backgroundAlpha` | `number` | `1` | Background transparency |
| `backgroundColor` | `ColorSource` | `'black'` | Clear color |
| `canvas` | `ICanvas` | — | Custom canvas instance |
| `clearBeforeRender` | `boolean` | `true` | Clear canvas each frame |
| `width` | `number` | `800` | Initial width |
| `height` | `number` | `600` | Initial height |
| `hello` | `boolean` | `false` | Log renderer info |
| `resolution` | `number` | `1` | Renderer resolution |
| `preserveDrawingBuffer` | `boolean` | `false` | Needed for `toDataURL` |

### Renderer-Specific Options

```ts
await app.init({
  width: 800,
  height: 600,
  webgl: {
    antialias: true,
  },
  webgpu: {
    antialias: false,
  },
});
```

---

## Key Properties

```ts
app.canvas    // The canvas element
app.stage     // Root container
app.renderer  // The renderer instance
app.ticker    // The ticker instance
app.screen    // Screen dimensions { width, height, x, y }
```

---

## Built-in Plugins

| Plugin | Description |
|--------|-------------|
| **TickerPlugin** | Updates every frame |
| **ResizePlugin** | Resizes renderer/canvas |
| **CullerPlugin** (optional) | Culls offscreen objects |

See [11-application-plugins.md](./11-application-plugins.md) for details.

---

## Creating Custom Plugins

```ts
import type { ApplicationOptions, ApplicationPlugin, ExtensionType } from 'pixi.js';

const myPlugin: ApplicationPlugin = {
  extension: ExtensionType.Application,
  init(options: ApplicationOptions) {
    console.log('Custom plugin init:', this, options);
    // `this` is the Application instance
  },
  destroy() {
    console.log('Custom plugin destroy');
  },
};

// Register the plugin
import { extensions } from 'pixi.js';
extensions.add(myPlugin);
```

### Adding TypeScript Types

```ts
declare global {
  namespace PixiMixins {
    interface ApplicationOptions {
      myPlugin?: import('./myPlugin').PluginOptions | null;
    }
  }
}

// Now TypeScript knows about the option
await app.init({
  myPlugin: {
    customOption: true,
  },
});
```

---

## Example: Full Setup

```ts
import { Application, Sprite, Assets } from 'pixi.js';

const app = new Application();

await app.init({
  width: 800,
  height: 600,
  backgroundColor: '#1099bb',
  antialias: true,
  resizeTo: window,
});

document.body.appendChild(app.canvas);

// Load and display a sprite
const texture = await Assets.load('bunny.png');
const bunny = new Sprite(texture);
bunny.anchor.set(0.5);
bunny.x = app.screen.width / 2;
bunny.y = app.screen.height / 2;
app.stage.addChild(bunny);

// Animate
app.ticker.add((ticker) => {
  bunny.rotation += 0.1 * ticker.deltaTime;
});
```

---

## API Reference

- [Application](https://pixijs.download/release/docs/app.Application.html)
- [ApplicationOptions](https://pixijs.download/release/docs/app.ApplicationOptions.html)
