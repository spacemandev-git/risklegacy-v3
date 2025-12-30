# Color

The `Color` class provides flexible color representation and manipulation.

---

## Creating Colors

```ts
import { Color } from 'pixi.js';

new Color('red');                    // CSS name
new Color(0xff0000);                 // Hex number
new Color('#ff0000');                // Hex string
new Color('#f00');                   // Short hex
new Color('#ff0000ff');              // With alpha
new Color({ r: 255, g: 0, b: 0 });   // RGB object
new Color({ r: 255, g: 0, b: 0, a: 0.5 }); // RGBA
new Color('rgb(255, 0, 0)');         // RGB string
new Color('rgba(255, 0, 0, 0.5)');   // RGBA string
new Color([1, 0, 0]);                // Normalized array
new Color([1, 0, 0, 0.5]);           // With alpha
new Color(new Float32Array([1, 0, 0, 0.5]));
```

---

## Supported Formats (ColorSource)

| Format | Example |
|--------|---------|
| CSS names | `'red'`, `'blue'` |
| Hex integer | `0xff0000` |
| Hex string | `'#ff0000'`, `'#f00'` |
| RGB/RGBA object | `{ r: 255, g: 0, b: 0, a: 0.5 }` |
| RGB/RGBA string | `'rgb(255, 0, 0)'` |
| HSL/HSLA | `{ h: 0, s: 100, l: 50 }` |
| HSV/HSVA | `{ h: 0, s: 100, v: 100 }` |
| Arrays | `[1, 0, 0]`, `[1, 0, 0, 0.5]` |
| Typed arrays | `Float32Array`, `Uint8Array` |

---

## Using Colors

Colors work with tints, fills, strokes:

```ts
const sprite = new Sprite(Texture.WHITE);
sprite.tint = 'red';
sprite.tint = new Color('red');

const graphics = new Graphics();
graphics.fill({ color: '#00ff00' });
```

---

## Converting Colors

```ts
const color = new Color('red');

color.toHex();        // '#ff0000'
color.toNumber();     // 0xff0000
color.toArray();      // [1, 0, 0, 1]
color.toRgbArray();   // [1, 0, 0]
color.toRgbaString(); // 'rgba(255,0,0,1)'
```

---

## Accessing Components

```ts
const color = new Color('red');

color.red;    // 1
color.green;  // 0
color.blue;   // 0
color.alpha;  // 1
```

---

## Manipulating Colors

```ts
const color = new Color('red');

// Set alpha (chainable)
color.setAlpha(0.5);

// Multiply with another color
color.multiply([0.5, 0.5, 0.5]);

// Premultiply alpha
color.premultiply(0.8);
```

---

## Setting Values

```ts
const color = new Color();

color.value = 0xff0000;
color.value = 'red';
color.value = [1, 0, 0];

// Chainable
color.setValue('#00ff00').setAlpha(0.5);
```

---

## Static Helpers

### Shared Instance

```ts
// Reusable temporary color (be careful with concurrent use)
const hex = Color.shared.setValue('#ff0000').toHex();
```

### Check Valid Color

```ts
Color.isColorLike('red');        // true
Color.isColorLike(0xff0000);     // true
Color.isColorLike('not-color');  // false
Color.isColorLike(null);         // false
```

---

## Example: Color Animation

```ts
const startColor = new Color('red');
const endColor = new Color('blue');

function lerp(a, b, t) {
  return a + (b - a) * t;
}

app.ticker.add((ticker) => {
  const t = (Math.sin(ticker.lastTime / 500) + 1) / 2;
  
  sprite.tint = new Color([
    lerp(startColor.red, endColor.red, t),
    lerp(startColor.green, endColor.green, t),
    lerp(startColor.blue, endColor.blue, t),
  ]).toNumber();
});
```

---

## API Reference

- [Color](https://pixijs.download/release/docs/color.Color.html)
