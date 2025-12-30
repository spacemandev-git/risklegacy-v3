# HTML Text

`HTMLText` renders HTML strings in the PixiJS scene using SVG foreignObject.

---

## Basic Usage

```ts
import { HTMLText } from 'pixi.js';

const text = new HTMLText({
  text: 'Hello <b>PixiJS</b>!',
  style: {
    fontFamily: 'Arial',
    fontSize: 24,
    fill: '#ff1010',
    align: 'center',
  },
});

app.stage.addChild(text);
```

---

## Why Use HTMLText?

- ✅ Supports `<b>`, `<i>`, `<span>` tags
- ✅ Emoji, Unicode, RTL text
- ✅ Fine-grained CSS-like control
- ✅ Tag-based style overrides

---

## Async Rendering

HTML text uses SVG foreignObject, so rendering is **asynchronous**:

```ts
const text = new HTMLText({ text: 'Loading...' });
// Text is not immediately visible after instantiation
// Typically renders after the next frame
```

---

## Styling

### Basic Style

```ts
const text = new HTMLText({
  text: 'Styled Text',
  style: {
    fontFamily: 'DM Sans',
    fontSize: 32,
    fill: '#ffffff',
    align: 'center',
  },
});
```

### Tag Styles

Apply different styles to specific HTML tags:

```ts
const text = new HTMLText({
  text: '<red>Red</red>, <blue>Blue</blue>',
  style: {
    fontFamily: 'DM Sans',
    fontSize: 32,
    fill: '#ffffff',
    tagStyles: {
      red: { fill: 'red' },
      blue: { fill: 'blue' },
    },
  },
});
```

### CSS Overrides

Apply CSS styles directly:

```ts
text.style.addOverride('text-shadow: 2px 2px 4px rgba(0,0,0,0.5)');
text.style.addOverride('text-decoration: underline');
```

---

## Rich Formatting Examples

### Bold and Italic

```ts
new HTMLText({
  text: '<b>Bold</b> and <i>italic</i> text',
  style: { fontSize: 24 },
});
```

### Colored Spans

```ts
new HTMLText({
  text: '<span style="color: red">Red</span> and <span style="color: blue">blue</span>',
  style: { fontSize: 24 },
});
```

### Links

```ts
new HTMLText({
  text: 'Visit <a href="https://pixijs.com">PixiJS</a>',
  style: { fontSize: 24 },
});
```

---

## Key Properties

| Property | Description |
|----------|-------------|
| `text` | HTML string to render |
| `style` | HTMLTextStyle configuration |
| `resolution` | Pixel density |
| `anchor` | Origin point (0-1) |

---

## Performance Considerations

- Rendering is asynchronous
- Slower than Text or BitmapText
- Use for static or semi-dynamic content
- Avoid for hundreds of text objects

---

## API Reference

- [HTMLText](https://pixijs.download/release/docs/scene.HTMLText.html)
- [HTMLTextStyle](https://pixijs.download/release/docs/text.HTMLTextStyle.html)
