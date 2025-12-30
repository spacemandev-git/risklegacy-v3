# FAQ

## What is PixiJS for?

Everything! PixiJS is a rendering library for creating rich, interactive graphics, cross-platform applications, and games without diving into WebGL/WebGPU directly.

---

## Is PixiJS free?

Yes, PixiJS is free and Open Source. Financial contributions via [Open Collective](https://opencollective.com/pixijs) help accelerate development.

---

## Where do I get it?

- [GitHub Repository](https://github.com/pixijs/pixijs)
- npm: `npm install pixi.js`

---

## How do I get started?

1. Install: `npm install pixi.js`
2. Create application: 
```ts
const app = new Application();
await app.init({ width: 800, height: 600 });
document.body.appendChild(app.canvas);
```

---

## Why should I use PixiJS?

**Speed is priority #1**. PixiJS is streamlined, efficient, and fast while offering crucial features for 2D rendering.

---

## Is PixiJS a game engine?

No, it's a "creation engine" - a rendering library optimized for moving things on screens. It's excellent for games but also powers interactive visualizations, UI, and more.

---

## Who makes PixiJS?

Part-time core maintainers:
- Mat Groves ([@GoodBoyDigital](https://github.com/GoodBoyDigital))
- Sean Burns ([@Zyie](https://github.com/Zyie))
- Matt Karl ([@bigtimebuddy](https://github.com/bigtimebuddy))

Support development via [GitHub Sponsors](https://github.com/sponsors/pixijs) or [Open Collective](https://opencollective.com/pixijs).

---

## I found a bug. What should I do?

1. Check [existing issues](https://github.com/pixijs/pixijs/issues)
2. Report on GitHub with reproduction steps
3. Even better - submit a fix via pull request!

---

## What's the difference between Text, BitmapText, and HTMLText?

| Type | Speed | Quality | Features |
|------|-------|---------|----------|
| Text | Medium | High | Full styling |
| BitmapText | Fast | Medium | Pre-baked fonts |
| HTMLText | Slow | High | HTML formatting |

---

## How do I make objects interactive?

```ts
sprite.eventMode = 'static';
sprite.on('pointerdown', () => console.log('clicked'));
```

---

## How do I load assets?

```ts
const texture = await Assets.load('image.png');
const sprite = new Sprite(texture);
```

---

## How do I use filters?

```ts
import { BlurFilter } from 'pixi.js';
sprite.filters = [new BlurFilter({ strength: 8 })];
```

---

## How do I handle high DPI displays?

```ts
await app.init({
  resolution: window.devicePixelRatio,
  autoDensity: true,
});
```

---

## How do I resize the canvas?

```ts
await app.init({
  resizeTo: window, // Auto-resize
});

// Or manually
app.renderer.resize(newWidth, newHeight);
```

---

## How do I take a screenshot?

```ts
await app.init({
  preserveDrawingBuffer: true,
});

// Then
const dataUrl = app.canvas.toDataURL();
```

---

## How do I use spritesheets?

```ts
await Assets.load('spritesheet.json');
const sprite = Sprite.from('frameName.png');
```

---

## Why is my text blurry?

Increase resolution:
```ts
const text = new Text({
  text: 'Hello',
  resolution: 2,
});
```

---

## How do I use custom fonts?

```ts
await Assets.load({
  src: 'custom-font.woff2',
  data: { family: 'CustomFont' },
});

const text = new Text({
  text: 'Hello',
  style: { fontFamily: 'CustomFont' },
});
```

---

## Why are my images pixelated?

Change scale mode:
```ts
texture.source.scaleMode = 'linear'; // or 'nearest' for pixel art
```

---

## How do I debug performance?

1. Use [PixiJS DevTools](https://chrome.google.com/webstore/detail/pixijs-devtools/aamddddknhcagpehecnhphigffljadon)
2. Check `app.ticker.FPS`
3. Profile with browser dev tools
4. Reduce draw calls by batching

---

## Resources

- [PixiJS Discord](https://discord.gg/CPTjeb28nH)
- [PixiJS GitHub Discussions](https://github.com/pixijs/pixijs/discussions)
- [Open Games Examples](https://github.com/pixijs/open-games)
