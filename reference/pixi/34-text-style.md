# Text Style

The `TextStyle` class defines visual styling for text objects.

---

## Basic Usage

```ts
import { TextStyle, Text } from 'pixi.js';

const style = new TextStyle({
  fontFamily: 'Arial',
  fontSize: 30,
  fill: '#ffffff',
  stroke: { color: '#000000', width: 3 },
  dropShadow: {
    color: '#000000',
    blur: 5,
    distance: 4,
    angle: Math.PI / 4,
    alpha: 0.5,
  },
});

const text = new Text({ text: 'Score: 1234', style });
```

---

## Reusing Styles

A single style can be shared across multiple text objects:

```ts
const headerStyle = new TextStyle({
  fontFamily: 'Impact',
  fontSize: 48,
  fill: '#ffffff',
});

const title = new Text({ text: 'Welcome', style: headerStyle });
const subtitle = new Text({ text: 'Press Start', style: headerStyle });
```

---

## Common Properties

| Property | Type | Description |
|----------|------|-------------|
| `fontFamily` | string | Font family name |
| `fontSize` | number | Font size in pixels |
| `fontWeight` | string | 'normal', 'bold', etc. |
| `fontStyle` | string | 'normal', 'italic', 'oblique' |
| `fill` | ColorSource | Text color |
| `stroke` | StrokeStyle | Outline configuration |
| `align` | string | 'left', 'center', 'right' |
| `letterSpacing` | number | Space between characters |
| `lineHeight` | number | Space between lines |
| `wordWrap` | boolean | Enable word wrapping |
| `wordWrapWidth` | number | Max width before wrapping |
| `padding` | number | Padding around text |

---

## Fill and Stroke

### Color Fill

```ts
// Number
fill: 0xff0000

// Hex string
fill: '#ff0000'

// CSS color
fill: 'red'

// Array
fill: [255, 0, 0]

// Color object
fill: new Color('red')
```

### Gradient Fill

```ts
import { FillGradient } from 'pixi.js';

const gradient = new FillGradient({
  type: 'linear',
  colorStops: [
    { offset: 0, color: 'yellow' },
    { offset: 1, color: 'green' },
  ],
});

const style = new TextStyle({
  fontSize: 48,
  fill: gradient,
});
```

### Pattern Fill

```ts
import { FillPattern } from 'pixi.js';

const texture = await Assets.load('pattern.jpg');
const pattern = new FillPattern(texture, 'repeat');

const style = new TextStyle({
  fontSize: 48,
  fill: pattern,
});
```

### Stroke

```ts
const style = new TextStyle({
  fontSize: 48,
  fill: 'white',
  stroke: {
    color: 'black',
    width: 4,
  },
});
```

---

## Drop Shadow

```ts
const style = new TextStyle({
  dropShadow: {
    color: '#000000',
    alpha: 0.5,
    angle: Math.PI / 4,  // 45 degrees
    blur: 5,
    distance: 4,
  },
});

// Update shadow at runtime
style.dropShadow.color = '#ff0000';
style.dropShadow.blur = 10;
```

---

## Word Wrap

```ts
const style = new TextStyle({
  fontSize: 24,
  wordWrap: true,
  wordWrapWidth: 300,
  breakWords: true, // Break long words
});
```

---

## Text Metrics

```ts
import { TextMetrics, TextStyle } from 'pixi.js';

const style = new TextStyle({ fontSize: 24 });
const metrics = TextMetrics.measureText('Hello World', style);

console.log(metrics.width);
console.log(metrics.height);
console.log(metrics.lines); // Array of lines if wrapped
```

---

## API Reference

- [TextStyle](https://pixijs.download/release/docs/text.TextStyle.html)
- [FillStyle](https://pixijs.download/release/docs/scene.FillStyle.html)
- [StrokeStyle](https://pixijs.download/release/docs/scene.StrokeStyle.html)
