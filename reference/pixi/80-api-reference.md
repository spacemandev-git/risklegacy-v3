# API Reference

Full TypeScript API documentation is available at:
- [https://pixijs.download/release/docs/](https://pixijs.download/release/docs/)

---

## Core Classes

### Application & Rendering
- [Application](https://pixijs.download/release/docs/app.Application.html)
- [WebGLRenderer](https://pixijs.download/release/docs/rendering.WebGLRenderer.html)
- [WebGPURenderer](https://pixijs.download/release/docs/rendering.WebGPURenderer.html)
- [Ticker](https://pixijs.download/release/docs/ticker.Ticker.html)

### Scene Graph
- [Container](https://pixijs.download/release/docs/scene.Container.html)
- [Sprite](https://pixijs.download/release/docs/scene.Sprite.html)
- [Graphics](https://pixijs.download/release/docs/scene.Graphics.html)
- [Mesh](https://pixijs.download/release/docs/scene.Mesh.html)
- [ParticleContainer](https://pixijs.download/release/docs/scene.ParticleContainer.html)

### Text
- [Text](https://pixijs.download/release/docs/scene.Text.html)
- [BitmapText](https://pixijs.download/release/docs/scene.BitmapText.html)
- [HTMLText](https://pixijs.download/release/docs/scene.HTMLText.html)
- [TextStyle](https://pixijs.download/release/docs/text.TextStyle.html)
- [BitmapFont](https://pixijs.download/release/docs/text.BitmapFont.html)

### Textures
- [Texture](https://pixijs.download/release/docs/rendering.Texture.html)
- [TextureSource](https://pixijs.download/release/docs/rendering.TextureSource.html)
- [RenderTexture](https://pixijs.download/release/docs/rendering.RenderTexture.html)

### Assets
- [Assets](https://pixijs.download/release/docs/assets.Assets.html)

### Events
- [EventSystem](https://pixijs.download/release/docs/events.EventSystem.html)
- [FederatedPointerEvent](https://pixijs.download/release/docs/events.FederatedPointerEvent.html)

### Filters
- [Filter](https://pixijs.download/release/docs/filters.Filter.html)
- [BlurFilter](https://pixijs.download/release/docs/filters.BlurFilter.html)
- [ColorMatrixFilter](https://pixijs.download/release/docs/filters.ColorMatrixFilter.html)
- [DisplacementFilter](https://pixijs.download/release/docs/filters.DisplacementFilter.html)

### Math
- [Point](https://pixijs.download/release/docs/maths.Point.html)
- [Matrix](https://pixijs.download/release/docs/maths.Matrix.html)
- [Rectangle](https://pixijs.download/release/docs/maths.Rectangle.html)
- [Circle](https://pixijs.download/release/docs/maths.Circle.html)
- [Polygon](https://pixijs.download/release/docs/maths.Polygon.html)

### Color
- [Color](https://pixijs.download/release/docs/color.Color.html)

### Accessibility
- [AccessibilitySystem](https://pixijs.download/release/docs/accessibility.AccessibilitySystem.html)

---

## LLM Documentation Files

PixiJS provides documentation optimized for LLMs:

- [`/llms.txt`](https://pixijs.com/llms.txt) - Index of documentation files
- [`/llms-full.txt`](https://pixijs.com/llms-full.txt) - Complete API documentation
- [`/llms-medium.txt`](https://pixijs.com/llms-medium.txt) - Compressed for medium context windows

---

## Import Patterns

### Standard Import
```ts
import { Application, Sprite, Container, Assets } from 'pixi.js';
```

### Optional Extensions
```ts
import 'pixi.js/accessibility';
import 'pixi.js/advanced-blend-modes';
import 'pixi.js/math-extras';
import 'pixi.js/unsafe-eval';
import 'pixi.js/prepare';
import 'pixi.js/dds';
import 'pixi.js/ktx';
import 'pixi.js/ktx2';
import 'pixi.js/basis';
```

---

## Type Definitions

TypeScript definitions are included in the `pixi.js` package. No separate `@types` package needed.

---

## Version Info

Check your PixiJS version:

```ts
import { VERSION } from 'pixi.js';
console.log(VERSION);
```

Or enable hello logging:
```ts
await app.init({
  hello: true, // Logs version info to console
});
```
