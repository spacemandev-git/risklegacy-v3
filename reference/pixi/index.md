# PixiJS Documentation Index

> PixiJS is the fastest, most lightweight 2D library available for the web, working across all devices and allowing you to create rich, interactive graphics and cross-platform applications using WebGL and WebGPU.

This documentation has been split into LLM-friendly chapters for easy reference by AI agents.

## Chapter Overview

### Getting Started
| File | Description |
|------|-------------|
| [01-getting-started.md](./01-getting-started.md) | Quick start guide, ecosystem overview, project setup |
| [02-architecture.md](./02-architecture.md) | Core architecture, extensions system, major components |
| [03-environments.md](./03-environments.md) | Running PixiJS in browser, Web Workers, custom environments |

### Core Concepts
| File | Description |
|------|-------------|
| [04-render-loop.md](./04-render-loop.md) | Render loop, scene graph, parent-child relationships |
| [05-render-groups.md](./05-render-groups.md) | Render groups for GPU optimization |
| [06-render-layers.md](./06-render-layers.md) | Controlling render order independent of scene hierarchy |
| [07-garbage-collection.md](./07-garbage-collection.md) | Resource management, texture cleanup |
| [08-performance-tips.md](./08-performance-tips.md) | Optimization best practices |

### Application
| File | Description |
|------|-------------|
| [10-application.md](./10-application.md) | Application class, initialization, options |
| [11-application-plugins.md](./11-application-plugins.md) | Ticker, Resize, and Culler plugins |

### Scene Objects
| File | Description |
|------|-------------|
| [20-scene-objects.md](./20-scene-objects.md) | Scene object overview, transforms, bounds, masking |
| [21-container.md](./21-container.md) | Container class, child management |
| [22-sprite.md](./22-sprite.md) | Sprite rendering, textures |
| [23-graphics.md](./23-graphics.md) | Graphics API, shapes, fills, strokes, pixel lines |
| [24-mesh.md](./24-mesh.md) | Mesh, MeshSimple, MeshRope, MeshPlane, NineSliceSprite |
| [25-particle-container.md](./25-particle-container.md) | High-performance particle rendering |
| [26-tiling-sprite.md](./26-tiling-sprite.md) | Repeating texture patterns |

### Text
| File | Description |
|------|-------------|
| [30-text-overview.md](./30-text-overview.md) | Text rendering options comparison |
| [31-text-canvas.md](./31-text-canvas.md) | Canvas-based Text class |
| [32-text-bitmap.md](./32-text-bitmap.md) | High-performance BitmapText |
| [33-text-html.md](./33-text-html.md) | HTMLText for rich formatting |
| [34-text-style.md](./34-text-style.md) | TextStyle configuration |
| [35-split-text.md](./35-split-text.md) | SplitText for per-character animations |

### Assets
| File | Description |
|------|-------------|
| [40-assets.md](./40-assets.md) | Asset loading system overview |
| [41-manifest-bundles.md](./41-manifest-bundles.md) | Manifests and bundles for asset organization |
| [42-resolver.md](./42-resolver.md) | Asset resolution and format selection |
| [43-background-loader.md](./43-background-loader.md) | Background asset loading |
| [44-compressed-textures.md](./44-compressed-textures.md) | DDS, KTX, Basis texture formats |
| [45-svgs.md](./45-svgs.md) | SVG rendering options |

### Rendering
| File | Description |
|------|-------------|
| [50-renderers.md](./50-renderers.md) | WebGL/WebGPU renderer usage |
| [51-textures.md](./51-textures.md) | Texture creation and management |
| [52-cache-as-texture.md](./52-cache-as-texture.md) | Caching containers as textures |
| [53-filters-blend-modes.md](./53-filters-blend-modes.md) | Filters and advanced blend modes |

### Interaction & Features
| File | Description |
|------|-------------|
| [60-events-interaction.md](./60-events-interaction.md) | Pointer events, hit testing, custom cursors |
| [61-accessibility.md](./61-accessibility.md) | Screen reader and keyboard support |
| [62-color.md](./62-color.md) | Color class and color formats |
| [63-math.md](./63-math.md) | Point, Matrix, shapes, math utilities |
| [64-ticker.md](./64-ticker.md) | Frame-based update system |

### Advanced
| File | Description |
|------|-------------|
| [70-mixing-three-pixi.md](./70-mixing-three-pixi.md) | Using PixiJS with Three.js |
| [71-migration-v8.md](./71-migration-v8.md) | v8 migration guide |
| [72-faq.md](./72-faq.md) | Frequently asked questions |

### Reference
| File | Description |
|------|-------------|
| [80-api-reference.md](./80-api-reference.md) | Full TypeScript API reference |

---

## Quick Reference

### Creating an Application
```ts
import { Application } from 'pixi.js';

const app = new Application();
await app.init({ width: 800, height: 600, backgroundColor: 0x1099bb });
document.body.appendChild(app.canvas);
```

### Loading Assets
```ts
import { Assets, Sprite } from 'pixi.js';

const texture = await Assets.load('path/to/image.png');
const sprite = new Sprite(texture);
app.stage.addChild(sprite);
```

### Animation Loop
```ts
app.ticker.add((ticker) => {
  sprite.rotation += 0.01 * ticker.deltaTime;
});
```

### Event Handling
```ts
sprite.eventMode = 'static';
sprite.on('pointerdown', () => {
  console.log('Clicked!');
});
```

---

## Ecosystem Libraries

- **DevTools**: Browser extension for debugging
- **React Integration**: React bindings for PixiJS (requires React 19+)
- **Layout**: Flexbox-style layout using Yoga engine
- **Spine Integration**: Skeletal animation support
- **Filters**: Additional visual effects
- **Sound**: WebAudio playback library
- **UI**: Pre-built UI components
- **AssetPack**: Asset pipeline tool
