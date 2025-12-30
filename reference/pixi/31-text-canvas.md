# Text (Canvas)

The `Text` class renders styled text using the browser's canvas text API, converted to a texture.

---

## Basic Usage

```ts
import { Text, Assets } from 'pixi.js';

// Load font first
await Assets.load({
  src: 'my-font.woff2',
  data: { family: 'MyFont' },
});

const text = new Text({
  text: 'Hello PixiJS!',
  style: {
    fill: '#ffffff',
    fontSize: 36,
    fontFamily: 'MyFont',
  },
  anchor: 0.5,
});

app.stage.addChild(text);
```

---

## Changing Text Dynamically

```ts
text.text = 'Updated!';
text.style.fontSize = 40; // Triggers re-render
```

> **Warning**: Changing text or style re-rasterizes the object. Avoid doing this every frame unless necessary.

---

## Text Styling

See [34-text-style.md](./34-text-style.md) for full style options.

```ts
const style = {
  fontFamily: 'Arial',
  fontSize: 30,
  fontWeight: 'bold',
  fill: '#ffffff',
  stroke: { color: '#000000', width: 3 },
  align: 'center',
  dropShadow: {
    color: '#000000',
    blur: 5,
    distance: 4,
    angle: Math.PI / 4,
    alpha: 0.5,
  },
};

const text = new Text({ text: 'Styled Text', style });
```

---

## Resolution

Control pixel density for sharper text:

```ts
const text = new Text({
  text: 'High DPI',
  resolution: 2, // Higher resolution
});

// Change resolution
text.resolution = 1; // Reset to default
```

---

## Font Loading

Load custom fonts via Assets API:

```ts
await Assets.load({
  src: 'my-font.woff2',
  data: {
    family: 'MyFont',     // Font family name
    display: 'swap',      // FontFace display
    style: 'normal',      // FontFace style
    weight: '400',        // FontFace weight
  },
});
```

### Supported Formats

- `.woff2` (recommended)
- `.woff`
- `.ttf`
- `.otf`

---

## Key Properties

| Property | Description |
|----------|-------------|
| `text` | The string to display |
| `style` | TextStyle configuration |
| `resolution` | Pixel density |
| `anchor` | Origin point (0-1) |
| `roundPixels` | Round position to pixels |

---

## Example: Animated Text

```ts
const text = new Text({
  text: 'Score: 0',
  style: { fontSize: 32, fill: 'white' },
});

let score = 0;

function addScore(points) {
  score += points;
  text.text = `Score: ${score}`;
}
```

---

## Performance Considerations

- Each text change creates a new canvas and re-uploads texture
- Cache text that doesn't change
- Use BitmapText for frequently updating text
- Lower resolution reduces memory but decreases quality

---

## API Reference

- [Text](https://pixijs.download/release/docs/scene.Text.html)
- [TextStyle](https://pixijs.download/release/docs/text.TextStyle.html)
