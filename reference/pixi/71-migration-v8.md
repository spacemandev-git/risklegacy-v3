# v8 Migration Guide

Guide for transitioning from PixiJS v7 to v8.

---

## Should I Upgrade?

**Yes**, unless you depend on libraries not yet migrated to v8:

**Migrated:**
- Filters, Sound, Gif, Storybook, UI, Open Games

**In Progress:**
- React, Spine

---

## Breaking Changes

### Package Structure

v8 uses a single package:

```ts
// v7
import { Application } from '@pixi/app';
import { Sprite } from '@pixi/sprite';

// v8
import { Application, Sprite } from 'pixi.js';
```

### Async Initialization

```ts
// v7
const app = new Application();

// v8
const app = new Application();
await app.init({ /* options */ });
```

### Graphics API

Build shape first, then fill/stroke:

```ts
// v7
const g = new Graphics()
  .beginFill(0xff0000)
  .drawRect(50, 50, 100, 100)
  .endFill();

// v8
const g = new Graphics()
  .rect(50, 50, 100, 100)
  .fill(0xff0000);
```

**Shape methods renamed:**
| v7 | v8 |
|----|-----|
| `drawRect` | `rect` |
| `drawCircle` | `circle` |
| `drawEllipse` | `ellipse` |
| `drawPolygon` | `poly` |
| `drawRoundedRect` | `roundRect` |
| `drawStar` | `star` |

**Holes:**
```ts
// v7
graphics.beginFill(0x00ff00).drawRect(0,0,100,100)
  .beginHole().drawCircle(50,50,20).endHole().endFill();

// v8
graphics.rect(0,0,100,100).fill(0x00ff00)
  .circle(50,50,20).cut();
```

### Textures

No `BaseTexture`. Use `TextureSource` variants:

```ts
const source = new ImageSource({ resource: image });
const texture = new Texture({ source });
```

### Shaders/Filters

```ts
// v7
const filter = new Filter(vertex, fragment, { uTime: 0.0 });

// v8
const filter = new Filter({
  glProgram: new GlProgram({ fragment, vertex }),
  resources: {
    timeUniforms: {
      uTime: { value: 0.0, type: 'f32' },
    },
  },
});
```

### ParticleContainer

Now uses `Particle` class instead of sprites:

```ts
// v8
const particle = new Particle({
  texture,
  x: 100,
  y: 100,
});
container.addParticle(particle);
```

### Ticker Callback

```ts
// v7
ticker.add((dt) => { bunny.rotation += dt; });

// v8
ticker.add((ticker) => { bunny.rotation += ticker.deltaTime; });
```

### Settings Removed

```ts
// v7
settings.RESOLUTION = 1;
settings.ADAPTER = BrowserAdapter;

// v8
AbstractRenderer.defaultOptions.resolution = 1;
DOMAdapter.set(BrowserAdapter);
```

### Container Changes

- `container.name` → `container.label`
- `container.getBounds()` returns `Bounds` object, use `.rectangle`
- `cacheAsBitmap` → `cacheAsTexture()`
- Leaf nodes (Sprite, Text, etc.) should not have children

### Other Changes

| v7 | v8 |
|----|-----|
| `app.view` | `app.canvas` |
| `NineSlicePlane` | `NineSliceSprite` |
| `SimpleMesh` | `MeshSimple` |
| `SimplePlane` | `MeshPlane` |
| `SimpleRope` | `MeshRope` |
| `eventMode: 'auto'` | `eventMode: 'passive'` (default) |
| `utils.isMobile` | `import { isMobile } from 'pixi.js'` |

### Constants → Strings

```ts
// v7
SCALE_MODES.NEAREST
WRAP_MODES.REPEAT
DRAW_MODES.TRIANGLES

// v8
'nearest'
'repeat'
'triangle-list'
```

### Constructors Use Objects

```ts
// v7
const filter = new BlurFilter(8, 4, 1, 5);
const text = new Text('Hello', style);

// v8
const filter = new BlurFilter({ blur: 8, quality: 4, resolution: 1, kernelSize: 5 });
const text = new Text({ text: 'Hello', style });
```

---

## Deprecated Features

### Leaf Nodes Can't Have Children

```ts
// v7 (worked but shouldn't)
sprite.addChild(other);

// v8 - Use container
const group = new Container();
group.addChild(sprite, other);
```

### Culling

Manual culling required:

```ts
import { extensions, CullerPlugin } from 'pixi.js';
extensions.add(CullerPlugin);

container.cullable = true;
```

### Texture.from

No longer loads URLs:

```ts
// v7
const texture = Texture.from('url.png');

// v8
await Assets.load('url.png');
const texture = Texture.from('url.png');
```

---

## Community Filters

```ts
// v7
import { AdjustmentFilter } from '@pixi/filter-adjustment';

// v8
import { AdjustmentFilter } from 'pixi-filters/adjustment';
```

---

## Resources

- [PixiJS v8 Release Notes](https://github.com/pixijs/pixijs/releases)
- [PixiJS Discord](https://discord.gg/CPTjeb28nH)
- [PixiJS Issues](https://github.com/pixijs/pixijs/issues)
