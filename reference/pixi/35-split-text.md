# SplitText & SplitBitmapText

Break text into individual lines, words, and characters for per-segment animations.

> **Warning**: These features are experimental and may evolve.

---

## Overview

| Class | Base Type | Best For |
|-------|-----------|----------|
| `SplitText` | `Text` | Richly styled text animations |
| `SplitBitmapText` | `BitmapText` | High-performance animated text |

---

## Basic Usage

### SplitText

```ts
import { SplitText } from 'pixi.js';

const text = new SplitText({
  text: 'Hello World',
  style: { fontSize: 32, fill: 0xffffff },
  lineAnchor: 0.5,
  wordAnchor: { x: 0, y: 0.5 },
  charAnchor: { x: 0.5, y: 1 },
  autoSplit: true,
});

app.stage.addChild(text);
```

### SplitBitmapText

```ts
import { SplitBitmapText, BitmapFont } from 'pixi.js';

BitmapFont.install({
  name: 'Game Font',
  style: { fontFamily: 'Arial', fontSize: 32 },
});

const text = new SplitBitmapText({
  text: 'High Performance',
  style: { fontFamily: 'Game Font', fontSize: 32 },
  autoSplit: true,
});
```

---

## Accessing Segments

```ts
text.lines  // Array of line containers
text.words  // Array of word containers
text.chars  // Array of character objects
```

Each line contains its words, and each word contains its characters.

---

## Anchor Points

Control the origin for transformations (normalized 0-1):

| Anchor | Position |
|--------|----------|
| `0, 0` | Top-left |
| `0.5, 0.5` | Center |
| `1, 1` | Bottom-right |

```ts
const text = new SplitText({
  text: 'Animate Me',
  lineAnchor: { x: 1, y: 0 },     // Top-right lines
  wordAnchor: 0.5,                 // Center words
  charAnchor: { x: 0, y: 1 },     // Bottom-left characters
});
```

---

## Animation Example (GSAP)

```ts
import { gsap } from 'gsap';

const text = new SplitBitmapText({
  text: 'Split and Animate',
  style: { fontFamily: 'Game Font', fontSize: 48 },
});

app.stage.addChild(text);

// Animate characters one by one
text.chars.forEach((char, i) => {
  gsap.from(char, {
    alpha: 0,
    delay: i * 0.05,
  });
});

// Animate words with scaling
text.words.forEach((word, i) => {
  gsap.to(word.scale, {
    x: 1.2,
    y: 1.2,
    yoyo: true,
    repeat: -1,
    delay: i * 0.2,
  });
});
```

---

## Creating from Existing Text

```ts
import { Text, SplitText, BitmapText, SplitBitmapText } from 'pixi.js';

const basicText = new Text({ text: 'Standard Text', style: { fontSize: 32 } });
const splitText = SplitText.from(basicText);

const bitmapText = new BitmapText({ text: 'Bitmap', style: { fontFamily: 'Font' } });
const splitBitmap = SplitBitmapText.from(bitmapText);
```

---

## Configuration Options

| Option | Description | Default |
|--------|-------------|---------|
| `text` | String to render | Required |
| `style` | Text style configuration | `{}` |
| `autoSplit` | Auto-update on text/style change | `true` |
| `lineAnchor` | Line container anchor | `0` |
| `wordAnchor` | Word container anchor | `0` |
| `charAnchor` | Character object anchor | `0` |

---

## Global Defaults

```ts
SplitText.defaultOptions = {
  lineAnchor: 0.5,
  wordAnchor: { x: 0, y: 0.5 },
  charAnchor: { x: 0.5, y: 1 },
};

SplitBitmapText.defaultOptions = {
  autoSplit: false,
};
```

---

## Limitations

- **Character Spacing**: Splitting removes browser kerning; expect slight spacing differences
- **Performance**: Creates additional display objects; use regular Text for simple static text

---

## API Reference

- [SplitText](https://pixijs.download/release/docs/text.SplitText.html)
- [SplitBitmapText](https://pixijs.download/release/docs/text.SplitBitmapText.html)
