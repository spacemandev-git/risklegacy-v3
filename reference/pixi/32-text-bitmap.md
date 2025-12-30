# Bitmap Text

`BitmapText` renders text from a pre-generated texture atlas for high-performance text rendering.

---

## Why Use BitmapText?

- ✅ Fast rendering (no per-frame rasterization)
- ✅ Perfect for HUDs, score counters, timers
- ✅ Efficient memory (shares glyph textures)
- ✅ Supports MSDF/SDF for crisp scaling

---

## Basic Usage

```ts
import { Assets, BitmapText } from 'pixi.js';

await Assets.load('fonts/MyFont.fnt');

const text = new BitmapText({
  text: 'Score: 1234',
  style: {
    fontFamily: 'MyFont',
    fontSize: 32,
    fill: '#ffcc00',
  },
});

app.stage.addChild(text);
```

---

## Font Loading

### AngelCode BMFont Format

Load `.fnt` or `.xml` files with accompanying texture atlas:

```ts
await Assets.load('fonts/MyFont.fnt');
```

### MSDF/SDF Fonts

Multi-channel signed distance field fonts remain sharp at any scale:

```ts
await Assets.load('fonts/MyMSDFFont.fnt');

const text = new BitmapText({
  text: 'Crisp at any size!',
  style: { fontFamily: 'MyMSDFFont' },
});
```

Generate MSDF fonts using [AssetPack](https://pixijs.io/assetpack/).

---

## Changing Text

Text changes are cheap with BitmapText:

```ts
text.text = 'Score: 5678'; // Fast update
```

---

## Styling

BitmapText supports TextStyle properties:

```ts
const text = new BitmapText({
  text: 'Hello',
  style: {
    fontFamily: 'MyFont',
    fontSize: 32,
    fill: '#ffffff',
    align: 'center',
    letterSpacing: 2,
  },
});
```

> **Note**: Available styles depend on the bitmap font capabilities.

---

## Creating Fonts

### Using AssetPack

[AssetPack](https://pixijs.io/assetpack/) can generate bitmap fonts from `.ttf`/`.otf` files with MSDF support.

### Using External Tools

- [BMFont](https://www.angelcode.com/products/bmfont/) (Windows)
- [Littera](http://kvazars.com/littera/)
- [Hiero](https://github.com/libgdx/libgdx/wiki/Hiero)

---

## Limitations

### Cannot Update Resolution

```ts
text.resolution = 2;
// ⚠️ BitmapText dynamically updating resolution is not supported
```

Resolution must be handled by the BitmapFont.

### Large Character Sets

Bitmap fonts are limited by texture size. CJK or emoji-rich sets may be impractical. Use `Text` or `HTMLText` for:
- Dynamic internationalization
- Emoji support
- Very large character sets

---

## Example: Score Counter

```ts
await Assets.load('fonts/Score.fnt');

const scoreText = new BitmapText({
  text: '0',
  style: { fontFamily: 'Score', fontSize: 48 },
});

scoreText.anchor.set(1, 0); // Right-aligned
scoreText.x = app.screen.width - 20;
scoreText.y = 20;

let score = 0;

function addScore(points) {
  score += points;
  scoreText.text = String(score); // Fast update
}
```

---

## API Reference

- [BitmapText](https://pixijs.download/release/docs/scene.BitmapText.html)
- [BitmapFont](https://pixijs.download/release/docs/text.BitmapFont.html)
