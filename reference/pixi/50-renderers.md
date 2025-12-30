# Renderers

PixiJS renderers draw your scene to a canvas using WebGL/WebGL2 or WebGPU.

---

## Renderer Types

| Renderer | Description | Status |
|----------|-------------|--------|
| `WebGLRenderer` | Default, well supported | ✅ Recommended |
| `WebGPURenderer` | Modern, more performant | 🚧 Experimental |
| `CanvasRenderer` | 2D canvas fallback | ❌ Coming soon |

> **Note**: WebGPU is feature complete but browser implementations may vary. Use WebGL for production.

---

## Creating a Renderer

### Auto-Detect

```ts
import { autoDetectRenderer } from 'pixi.js';

const renderer = await autoDetectRenderer({
  preference: 'webgpu', // or 'webgl'
  width: 800,
  height: 600,
});
```

### Explicit Creation

```ts
import { WebGLRenderer } from 'pixi.js';

const renderer = new WebGLRenderer();
await renderer.init({
  width: 800,
  height: 600,
  backgroundColor: 0x1099bb,
});
```

---

## Rendering a Scene

```ts
import { Container } from 'pixi.js';

const container = new Container();
renderer.render(container);

// With options
renderer.render({
  container,
  clear: true,
  transform: new Matrix(),
});
```

---

## Resizing

```ts
renderer.resize(window.innerWidth, window.innerHeight);
```

---

## Generating Textures

Create textures from containers:

```ts
const sprite = new Sprite(texture);
const generatedTexture = renderer.generateTexture(sprite);
```

---

## Resetting State

Required when mixing PixiJS with other libraries:

```ts
function render() {
  // Render Three.js
  threeRenderer.resetState();
  threeRenderer.render(scene, camera);

  // Render PixiJS
  pixiRenderer.resetState();
  pixiRenderer.render({ container: stage });

  requestAnimationFrame(render);
}
```

---

## Key Properties

| Property | Description |
|----------|-------------|
| `renderer.screen` | { width, height } of view |
| `renderer.view` | The canvas element |
| `renderer.resolution` | Pixel density |
| `renderer.background` | Background color/alpha |

---

## Renderer Options

| Option | Description |
|--------|-------------|
| `width` / `height` | Initial dimensions |
| `backgroundColor` | Clear color |
| `backgroundAlpha` | Background transparency |
| `antialias` | Enable anti-aliasing |
| `resolution` | Pixel density (default: 1) |
| `clearBeforeRender` | Clear each frame |
| `preserveDrawingBuffer` | Needed for screenshots |
| `hello` | Log renderer info |

---

## WebGL vs WebGPU

| Feature | WebGL | WebGPU |
|---------|-------|--------|
| Browser Support | Universal | Chrome, Edge, Safari |
| Performance | Good | Better |
| Stability | Mature | Maturing |
| Features | Complete | Complete |

---

## API Reference

- [AbstractRenderer](https://pixijs.download/release/docs/rendering.AbstractRenderer.html)
- [WebGLRenderer](https://pixijs.download/release/docs/rendering.WebGLRenderer.html)
- [WebGPURenderer](https://pixijs.download/release/docs/rendering.WebGPURenderer.html)
- [autoDetectRenderer](https://pixijs.download/release/docs/rendering.html#autoDetectRenderer)
