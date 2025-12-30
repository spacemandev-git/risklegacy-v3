# Scene Objects

Scene objects are the building blocks of your PixiJS application's display hierarchy, forming the **scene graph**.

---

## Containers vs Leaf Nodes

### Containers

`Container` is the **base class** for all scene objects in v8.

- Can have children
- Used to group objects and apply transformations
- Examples: `app.stage`, user-defined groups

```ts
const group = new Container();
group.addChild(spriteA);
group.addChild(spriteB);
```

### Leaf Nodes

Leaf nodes are renderable objects that **should not have children**:

- `Sprite`
- `Text`
- `Graphics`
- `Mesh`
- `TilingSprite`
- `HTMLText`

> **v8 Change**: Only containers should have children. Wrap leaf nodes in a Container if nesting is needed.

```ts
// v8 approach
const group = new Container();
group.addChild(sprite);
group.addChild(anotherSprite);
```

---

## Transforms

All scene objects have transform properties:

| Property | Description |
|----------|-------------|
| `position` | X/Y position relative to parent (also `x`, `y`) |
| `rotation` | Rotation in radians (clockwise) |
| `angle` | Rotation in degrees (alias) |
| `pivot` | Rotation center in pixels |
| `alpha` | Opacity 0.0-1.0, inherited by children |
| `scale` | Scale factor (1.0 = 100%) |
| `skew` | Skew transform in radians |
| `anchor` | (Sprites only) Percentage-based origin |

### Anchor vs Pivot

**Anchor** (Sprites only):
- Normalized values (0.0 to 1.0)
- (0,0) = top-left, (0.5,0.5) = center
- Changes both position and rotation origin

```ts
sprite.anchor.set(0.5); // Center
sprite.rotation = Math.PI / 4; // Rotate around center
```

**Pivot** (All Containers):
- In pixels, not normalized

```ts
sprite.width = 100;
sprite.height = 100;
sprite.pivot.set(50, 50); // Center in pixels
```

> **Note**: Setting either pivot or anchor visually moves the object (unlike CSS `transform-origin`).

---

## Measuring Bounds

```ts
// Local bounds (object's own coordinate space)
const local = container.getLocalBounds();

// Global bounds (world coordinates)
const global = container.getBounds();
```

### Changing Size

```ts
// Individual (expensive - recalculates bounds)
container.width = 100;
container.height = 200;

// Better - single bounds calculation
container.setSize(100, 200);
const size = container.getSize(); // { width, height }
```

---

## Masking

Restrict visible area using another object's shape:

### Types of Masks

| Type | Performance |
|------|-------------|
| Graphics-based | Fast (stencil buffer) |
| Sprite-based | Slow (uses filters) |

```ts
const shape = new Graphics().circle(100, 100, 50).fill(0x000000);
const maskedSprite = new Sprite(texture);
maskedSprite.mask = shape;

stage.addChild(shape);
stage.addChild(maskedSprite);
```

### Inverse Masks

```ts
const inverseMask = new Graphics().rect(0, 0, 200, 200).fill(0x000000);
maskedContainer.setMask({ mask: inverseMask, inverse: true });
```

> **Note**: Mask must be added to display list but won't be rendered.

---

## Filters

Apply post-processing effects:

```ts
import { BlurFilter } from 'pixi.js';

const container = new Container();
const sprite = new Sprite(texture);
const filter = new BlurFilter({ strength: 8, quality: 4, kernelSize: 5 });
container.filters = [filter];
container.addChild(sprite);
```

### Built-in Filters

| Filter | Description |
|--------|-------------|
| `AlphaFilter` | Apply transparency (flattens container) |
| `BlurFilter` | Gaussian blur |
| `ColorMatrixFilter` | Color transforms (sepia, etc.) |
| `DisplacementFilter` | Visual offset (water effect) |
| `NoiseFilter` | Random noise/grain |

> **Warning**: Use filters sparingly - they impact performance.

---

## Tinting

Modify rendered color:

```ts
sprite.tint = 0xff0000; // Red tint
sprite.tint = 'red';    // CSS color name
sprite.tint = 0xffffff; // No tint (white)
```

Tint is inherited by children unless they specify their own.

---

## Blend Modes

Control how overlapping objects combine:

```ts
sprite.blendMode = 'normal';
sprite.blendMode = 'add';
sprite.blendMode = 'multiply';
sprite.blendMode = 'screen';
```

See [53-filters-blend-modes.md](./53-filters-blend-modes.md) for advanced blend modes.

---

## Interaction

Enable pointer events:

```ts
sprite.eventMode = 'static';
sprite.on('pointerdown', (event) => {
  console.log('Clicked!', event);
});
```

See [60-events-interaction.md](./60-events-interaction.md) for details.

---

## Using `onRender`

Run logic every frame when rendered:

```ts
const container = new Container();
container.onRender = () => {
  container.rotation += 0.01;
};

// Remove callback
container.onRender = null;
```

> **Note**: Replaces v7's `updateTransform` pattern.

---

## API Reference

- [Container](https://pixijs.download/release/docs/scene.Container.html)
- [Sprite](https://pixijs.download/release/docs/scene.Sprite.html)
- [Graphics](https://pixijs.download/release/docs/scene.Graphics.html)
- [Text](https://pixijs.download/release/docs/scene.Text.html)
- [Mesh](https://pixijs.download/release/docs/scene.Mesh.html)
