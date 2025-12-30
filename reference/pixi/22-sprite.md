# Sprite

Sprites are the foundational visual elements in PixiJS, representing a single image to be displayed.

---

## Basic Usage

```ts
import { Assets, Sprite } from 'pixi.js';

const texture = await Assets.load('path/to/image.png');
const sprite = new Sprite(texture);

sprite.anchor.set(0.5);         // Center origin
sprite.position.set(100, 100);  // Position
sprite.scale.set(2);            // Scale
sprite.rotation = Math.PI / 4;  // Rotate 45 degrees
```

---

## Creating Sprites

```ts
// From loaded texture
const sprite = new Sprite(texture);

// From asset path (texture must be loaded first)
const sprite = Sprite.from('path/to/image.png');

// From texture name in cache
await Assets.load('bunny.png');
const sprite = Sprite.from('bunny.png');
```

---

## Updating Texture

Changing texture automatically:
- Rebinds texture update listeners
- Recalculates width/height to maintain visual size
- Triggers visual update

```ts
const texture = Assets.get('new-image.png');
sprite.texture = texture;
```

---

## Anchor

The `anchor` property sets the origin point for positioning and rotation:

```ts
sprite.anchor.set(0.5);        // Center
sprite.anchor.set(0, 0);       // Top-left (default)
sprite.anchor.set(1, 1);       // Bottom-right
sprite.anchor.set(0.5, 0);     // Top-center
```

Values are normalized (0-1):
- `0` = start of sprite
- `0.5` = middle
- `1` = end

---

## Scale vs Width/Height

### Scale

Percentage-based resizing (inherited from Container):

```ts
sprite.scale.set(2);      // Double size
sprite.scale.x = 0.5;     // Half width
sprite.scale.y = 1.5;     // 150% height
```

### Width/Height

Convenience setters that modify scale:

```ts
sprite.width = 100;  // Sets scale.x = 100 / texture.width
sprite.height = 200; // Sets scale.y = 200 / texture.height
```

---

## Key Properties

| Property | Description |
|----------|-------------|
| `texture` | The texture being displayed |
| `anchor` | Origin point (0-1 normalized) |
| `tint` | Color tint applied to sprite |
| `blendMode` | How sprite blends with background |
| `roundPixels` | Round position to whole pixels |

---

## Tinting

Apply color modification:

```ts
sprite.tint = 0xff0000;  // Red tint
sprite.tint = 'red';     // CSS color
sprite.tint = 0xffffff;  // No tint (default)
```

---

## Blend Modes

```ts
sprite.blendMode = 'normal';
sprite.blendMode = 'add';
sprite.blendMode = 'multiply';
sprite.blendMode = 'screen';
```

---

## Interactivity

```ts
sprite.eventMode = 'static';

sprite.on('pointerdown', () => {
  console.log('Sprite clicked!');
});

sprite.on('pointerover', () => {
  sprite.tint = 0xffff00;
});

sprite.on('pointerout', () => {
  sprite.tint = 0xffffff;
});
```

---

## Example: Animated Sprite

```ts
import { Application, Assets, Sprite } from 'pixi.js';

const app = new Application();
await app.init({ width: 800, height: 600 });
document.body.appendChild(app.canvas);

const texture = await Assets.load('bunny.png');
const bunny = new Sprite(texture);

bunny.anchor.set(0.5);
bunny.x = app.screen.width / 2;
bunny.y = app.screen.height / 2;

app.stage.addChild(bunny);

app.ticker.add((ticker) => {
  bunny.rotation += 0.1 * ticker.deltaTime;
});
```

---

## Performance Tips

- Use spritesheets to minimize texture swaps
- Sprites can batch up to 16 different textures
- Group sprites with same blend mode together
- Smaller textures on mobile devices

---

## API Reference

- [Sprite](https://pixijs.download/release/docs/scene.Sprite.html)
- [Texture](https://pixijs.download/release/docs/rendering.Texture.html)
- [Assets](https://pixijs.download/release/docs/assets.Assets.html)
