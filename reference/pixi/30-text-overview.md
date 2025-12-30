# Text Overview

PixiJS provides three text rendering systems with different tradeoffs:

| Class | Description | Best For |
|-------|-------------|----------|
| `Text` | Canvas-rasterized text | High-quality, styled text |
| `BitmapText` | Pre-baked glyph atlas | High-performance, many instances |
| `HTMLText` | HTML via SVG foreignObject | Rich formatting, emojis |

---

## Text (Canvas)

Renders using browser's native text engine, converted to texture.

**Features:**
- Full CSS-like font control
- Drop shadows, gradients, alignment
- Support for dynamic content

**Use when:**
- Need detailed font control
- Text changes occasionally
- Fidelity over speed

**Avoid when:**
- Changing text every frame
- Rendering hundreds of instances

```ts
import { Text } from 'pixi.js';

const text = new Text({
  text: 'Hello World',
  style: {
    fontFamily: 'Arial',
    fontSize: 36,
    fill: '#ffffff',
  },
});
```

---

## BitmapText

Uses pre-baked bitmap font image for glyphs.

**Features:**
- High rendering speed
- Ideal for thousands of labels
- Low memory usage

**Use when:**
- Lots of dynamic text
- Performance is priority
- Characters are predefined

**Avoid when:**
- Need fine-grained style control
- Changing fonts/sizes frequently

```ts
import { BitmapText, BitmapFont, Assets } from 'pixi.js';

// Load bitmap font
await Assets.load('fonts/MyFont.fnt');

const text = new BitmapText({
  text: 'Score: 1234',
  style: { fontFamily: 'MyFont', fontSize: 32 },
});
```

---

## HTMLText

Renders HTML markup via SVG foreignObject.

**Features:**
- `<b>`, `<i>`, `<span>` formatting
- Fine layout and text flow
- Emoji, RTL, links support

**Use when:**
- Complex HTML-style markup
- Static or semi-dynamic content
- Document-like layout

**Avoid when:**
- Need pixel-perfect performance
- Rendering hundreds of text blocks
- GPU text effects needed

```ts
import { HTMLText } from 'pixi.js';

const text = new HTMLText({
  text: '<b>Bold</b> and <i>italic</i>',
  style: {
    fontFamily: 'Arial',
    fontSize: 24,
    fill: '#ffffff',
  },
});
```

---

## Comparison Chart

| Feature | Text | BitmapText | HTMLText |
|---------|------|------------|----------|
| Render Speed | Medium | Fast | Slow |
| Text Quality | High | Medium | High |
| Dynamic Updates | Expensive | Cheap | Expensive |
| Rich Formatting | Limited | No | Yes |
| Custom Fonts | Yes | Requires Font | Yes |
| Emoji Support | Limited | No | Yes |
| Scaling | Pixelates | Depends | Smooth |

---

## Performance Summary

| Scenario | Recommendation |
|----------|----------------|
| Score/timer displays | BitmapText |
| Dialog boxes | Text or HTMLText |
| Particle text effects | BitmapText |
| Rich formatted content | HTMLText |
| Simple static labels | Text |
| Hundreds of labels | BitmapText |

---

## Next Steps

- [31-text-canvas.md](./31-text-canvas.md) - Canvas Text details
- [32-text-bitmap.md](./32-text-bitmap.md) - BitmapText details
- [33-text-html.md](./33-text-html.md) - HTMLText details
- [34-text-style.md](./34-text-style.md) - TextStyle configuration
- [35-split-text.md](./35-split-text.md) - Per-character animations
