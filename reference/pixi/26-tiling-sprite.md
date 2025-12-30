# Tiling Sprite

A `TilingSprite` renders a repeating texture across a rectangular area.

---

## Basic Usage

```ts
import { TilingSprite, Texture } from 'pixi.js';

const tilingSprite = new TilingSprite({
  texture: Texture.from('tile.png'),
  width: 400,
  height: 300,
});

app.stage.addChild(tilingSprite);
```

---

## What Is a TilingSprite?

- Draws texture repeatedly to fill the area
- Texture is **not** scaled by default
- `width` and `height` control the filled area
- Pattern offset, scale, and rotation are independent of object transform

---

## Key Properties

| Property | Description |
|----------|-------------|
| `texture` | The texture being repeated |
| `tilePosition` | Offset of the tiling pattern |
| `tileScale` | Scale of each tile |
| `tileRotation` | Rotation of the tile pattern |
| `width` / `height` | Size of the filled area |
| `anchor` | Origin point |
| `applyAnchorToTexture` | Anchor affects pattern start |
| `clampMargin` | Edge artifact adjustment (default: 0.5) |

---

## Width/Height vs Scale

### Width/Height

Changes the visible tiling area (more tiles):

```ts
tilingSprite.width = 800;
tilingSprite.height = 600;
// Same tile size, just more tiles
```

### tileScale

Scales the tile pattern itself:

```ts
tilingSprite.tileScale.set(2, 2);
// Each tile appears larger
```

---

## Tile Position (Scrolling)

Offset the pattern for scrolling effects:

```ts
// Static offset
tilingSprite.tilePosition.x = 50;
tilingSprite.tilePosition.y = 25;

// Animated scrolling
app.ticker.add((ticker) => {
  tilingSprite.tilePosition.x += 1 * ticker.deltaTime;
  tilingSprite.tilePosition.y += 0.5 * ticker.deltaTime;
});
```

---

## Tile Rotation

Rotate the pattern:

```ts
tilingSprite.tileRotation = Math.PI / 4; // 45 degrees
```

---

## Anchor

### Standard Anchor

Sets pivot/origin for the TilingSprite:

```ts
tilingSprite.anchor.set(0.5); // Center pivot
```

### Apply Anchor to Texture

If `true`, anchor affects where the tile pattern begins:

```ts
tilingSprite.applyAnchorToTexture = true;
```

By default, the pattern starts at (0, 0) regardless of anchor.

---

## Example: Parallax Background

```ts
const farBackground = new TilingSprite({
  texture: Texture.from('mountains.png'),
  width: app.screen.width,
  height: app.screen.height,
});

const nearBackground = new TilingSprite({
  texture: Texture.from('trees.png'),
  width: app.screen.width,
  height: app.screen.height,
});

app.stage.addChild(farBackground, nearBackground);

app.ticker.add((ticker) => {
  // Far layer scrolls slower
  farBackground.tilePosition.x -= 0.5 * ticker.deltaTime;
  
  // Near layer scrolls faster
  nearBackground.tilePosition.x -= 2 * ticker.deltaTime;
});
```

---

## Example: Animated Water

```ts
const water = new TilingSprite({
  texture: Texture.from('water.png'),
  width: 800,
  height: 200,
});

let elapsed = 0;

app.ticker.add((ticker) => {
  elapsed += ticker.deltaTime * 0.05;
  
  // Horizontal drift
  water.tilePosition.x += 0.5;
  
  // Vertical wave
  water.tilePosition.y = Math.sin(elapsed) * 10;
});
```

---

## API Reference

- [TilingSprite](https://pixijs.download/release/docs/scene.TilingSprite.html)
- [Texture](https://pixijs.download/release/docs/rendering.Texture.html)
