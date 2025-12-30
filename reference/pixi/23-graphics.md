# Graphics

The `Graphics` class renders shapes like rectangles, circles, stars, and custom polygons with support for fills, strokes, gradients, and textures.

---

## Basic Usage

```ts
import { Graphics } from 'pixi.js';

const graphics = new Graphics()
  .rect(50, 50, 100, 100)
  .fill(0xff0000);
```

---

## Available Shapes

### Basic Primitives

| Method | Description |
|--------|-------------|
| `moveTo(x, y)` | Move to position |
| `lineTo(x, y)` | Draw line to position |
| `rect(x, y, w, h)` | Rectangle |
| `roundRect(x, y, w, h, r)` | Rounded rectangle |
| `circle(x, y, r)` | Circle |
| `ellipse(x, y, w, h)` | Ellipse |
| `arc(x, y, r, start, end)` | Arc |
| `bezierCurveTo(...)` | Bezier curve |
| `quadraticCurveTo(...)` | Quadratic curve |

### Advanced Shapes

| Method | Description |
|--------|-------------|
| `chamferRect(...)` | Chamfered rectangle |
| `filletRect(...)` | Filleted rectangle |
| `regularPoly(x, y, r, sides)` | Regular polygon |
| `star(x, y, points, r, ir)` | Star shape |
| `roundPoly(...)` | Rounded polygon |
| `roundShape(...)` | Rounded shape |

---

## Filling Shapes

### Color Fills

```ts
// Number
graphics.rect(0, 0, 100, 100).fill(0xff0000);

// Hex string
graphics.rect(0, 0, 100, 100).fill('#ff0000');

// CSS color
graphics.rect(0, 0, 100, 100).fill('red');

// With alpha
graphics.rect(0, 0, 100, 100).fill({ color: 'red', alpha: 0.5 });
```

### Texture Fills

```ts
const texture = await Assets.load('pattern.png');
graphics.rect(0, 0, 100, 100).fill(texture);

// With options
graphics.rect(0, 0, 100, 100).fill({
  texture,
  color: 'yellow', // Tint
  alpha: 0.5,
});
```

### Gradient Fills

```ts
import { FillGradient } from 'pixi.js';

// Linear gradient
const gradient = new FillGradient({
  type: 'linear',
  colorStops: [
    { offset: 0, color: 'yellow' },
    { offset: 1, color: 'green' },
  ],
});

graphics.rect(0, 0, 100, 100).fill(gradient);

// Radial gradient
const radial = new FillGradient({
  type: 'radial',
  center: { x: 0.5, y: 0.5 },
  innerRadius: 0,
  outerRadius: 0.5,
  colorStops: [
    { offset: 0, color: 'blue' },
    { offset: 1, color: 'red' },
  ],
});
```

---

## Strokes

```ts
// Simple stroke
graphics.rect(0, 0, 100, 100).stroke({ color: 0xff0000, width: 2 });

// With texture
graphics.rect(0, 0, 100, 100).stroke({
  texture: Texture.WHITE,
  width: 10,
  color: 0xff0000,
});
```

---

## Pixel Lines

For crisp 1-pixel lines that don't scale:

```ts
graphics
  .moveTo(0, 0)
  .lineTo(100, 100)
  .stroke({ color: 0xff0000, pixelLine: true });

// Lines remain 1px thick regardless of scale
graphics.scale.set(2); // Still 1px
```

**Use cases:**
- Retro/pixel art games
- Debug visualizations
- UI borders

---

## Creating Holes

Use `.cut()` to remove shapes:

```ts
const rectWithHole = new Graphics()
  .rect(0, 0, 100, 100)
  .fill(0x00ff00)
  .circle(50, 50, 20)
  .cut(); // Creates hole in rectangle
```

---

## GraphicsContext

Share drawing commands across multiple Graphics instances:

```ts
const context = new GraphicsContext()
  .circle(100, 100, 50)
  .fill('red');

const shape1 = new Graphics(context);
const shape2 = new Graphics(context); // Shares same geometry
```

### Swapping Contexts

Efficient for animations:

```ts
const frames = [
  new GraphicsContext().circle(0, 0, 50).fill('red'),
  new GraphicsContext().rect(0, 0, 100, 100).fill('blue'),
];

const graphic = new Graphics(frames[0]);

// Cheap operation
graphic.context = frames[1];
```

---

## SVG Support

```ts
const shape = new Graphics().svg(`
  <svg height="100" width="100">
    <circle cx="50" cy="50" r="40" fill="red"/>
  </svg>
`);
```

---

## Performance Best Practices

| Do | Don't |
|----|-------|
| Keep graphics static when possible | Clear and rebuild every frame |
| Swap prebuilt GraphicsContext | Recreate contexts constantly |
| Use many simple Graphics | Use one complex Graphics |
| Call `destroy()` when done | Leave unused Graphics |
| Use sprites for complex content | Use Graphics for everything |

---

## Caveats

- **Memory Leaks**: Always call `.destroy()`
- **SVG Holes**: Not all hole paths triangulate correctly
- **Transparency**: Blend modes apply per primitive
- **Changing Geometry**: Prefer swapping contexts over `.clear()`

---

## API Reference

- [Graphics](https://pixijs.download/release/docs/scene.Graphics.html)
- [GraphicsContext](https://pixijs.download/release/docs/scene.GraphicsContext.html)
- [FillStyle](https://pixijs.download/release/docs/scene.FillStyle.html)
- [StrokeStyle](https://pixijs.download/release/docs/scene.StrokeStyle.html)
