# PixiJS Architecture

## Major Components

| Component | Description |
|-----------|-------------|
| **Renderer** | Core of PixiJS - displays the scene graph and draws it to the screen. Automatically uses WebGPU or WebGL. |
| **Container** | Main scene object that creates a scene graph (tree of renderable objects). |
| **Assets** | Tools for asynchronously loading resources (images, audio, etc.). |
| **Ticker** | Provides periodic callbacks for frame-based updates. |
| **Application** | Simple helper that wraps Loader, Ticker, and Renderer. Great for quick starts. |
| **Events** | Pointer-based interaction system (clicks, hovers, etc.). |
| **Accessibility** | Tools for keyboard and screen-reader accessibility. |
| **Filters** | Visual effects including custom shaders. |

---

## Extensions System

PixiJS v8 is built entirely around extensions. Every system is implemented as a modular extension, keeping PixiJS lightweight and flexible.

> **Note**: In most cases, you won't need to interact with the extension system directly unless developing a third-party library.

### Extension Types

#### Assets
| Type | Description |
|------|-------------|
| `ExtensionType.Asset` | Groups loaders, resolvers, cache and detection extensions |
| `ExtensionType.LoadParser` | Loads resources (images, JSON, videos) |
| `ExtensionType.ResolveParser` | Converts asset URLs to loadable format |
| `ExtensionType.CacheParser` | Determines caching behavior |
| `ExtensionType.DetectionParser` | Identifies format support on current platform |

#### Renderer (WebGL, WebGPU, Canvas)
| Type | Description |
|------|-------------|
| `ExtensionType.WebGLSystem` / `WebGPUSystem` / `CanvasSystem` | Add systems to respective renderers |
| `ExtensionType.WebGLPipes` / `WebGPUPipes` / `CanvasPipes` | Add rendering pipes for renderables |
| `ExtensionType.WebGLPipesAdaptor` / etc. | Adapt rendering pipes |

#### Application
| Type | Description |
|------|-------------|
| `ExtensionType.Application` | Plugins that extend Application lifecycle (e.g., TickerPlugin, ResizePlugin) |

#### Environment
| Type | Description |
|------|-------------|
| `ExtensionType.Environment` | Configure platform-specific behavior (Node.js, Web Workers, browser) |

#### Other (Internal Use)
| Type | Description |
|------|-------------|
| `ExtensionType.MaskEffect` | Custom masking behaviors |
| `ExtensionType.BlendMode` | Custom advanced blend modes |
| `ExtensionType.TextureSource` | Auto-detect resource types (e.g., VideoSource) |
| `ExtensionType.ShapeBuilder` | Build and triangulate custom shapes |
| `ExtensionType.Batcher` | Custom batchers for rendering |

---

## Creating Extensions

Extensions are registered via `extensions.add(...)` and must declare an `extension` field with metadata:

```ts
import { extensions, ExtensionType } from 'pixi.js';

const myLoader = {
  extension: {
    type: ExtensionType.LoadParser,
    name: 'my-loader',
  },
  test(url) { /* logic */ },
  load(url) { /* logic */ },
};

extensions.add(myLoader);
```

---

## Package Structure (v8)

PixiJS v8 uses a single-package structure. Import everything from `pixi.js`:

```ts
import { Application, Sprite, Container } from 'pixi.js';
```

### Custom Builds

Control features and bundle size by manually importing specific components:

```ts
// Imported by default
import 'pixi.js/accessibility';
import 'pixi.js/app';
import 'pixi.js/events';
import 'pixi.js/filters';
import 'pixi.js/sprite-tiling';
import 'pixi.js/text';
import 'pixi.js/text-bitmap';
import 'pixi.js/text-html';
import 'pixi.js/graphics';
import 'pixi.js/mesh';
import 'pixi.js/sprite-nine-slice';

// Not imported by default - import manually as needed
import 'pixi.js/advanced-blend-modes';
import 'pixi.js/unsafe-eval';
import 'pixi.js/prepare';
import 'pixi.js/math-extras';
import 'pixi.js/dds';
import 'pixi.js/ktx';
import 'pixi.js/ktx2';
import 'pixi.js/basis';
```

Disable auto-imports:

```ts
const app = new Application();
await app.init({
  manageImports: false, // Disable auto-importing extensions
});
```

> **Note**: `pixi.js/text-bitmap` also adds Assets loading functionality. Import it before initializing the renderer if you want to load bitmap fonts first.
