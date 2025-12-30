# Filters & Blend Modes

Apply post-processing visual effects to scene objects.

---

## Applying Filters

```ts
import { Sprite, BlurFilter } from 'pixi.js';

sprite.filters = [new BlurFilter({ strength: 8 })];

// Multiple filters (applied in order)
sprite.filters = [
  new BlurFilter({ strength: 4 }),
  new NoiseFilter({ noise: 0.2 }),
];
```

---

## Built-in Filters

| Filter | Description |
|--------|-------------|
| `AlphaFilter` | Transparency effect |
| `BlurFilter` | Gaussian blur |
| `ColorMatrixFilter` | Color transformations |
| `DisplacementFilter` | Distortion using texture |
| `NoiseFilter` | Random noise/grain |

---

## Releasing Filter Memory

```ts
container.filters = null;
```

---

## Performance Tip

Set `filterArea` to avoid bounds calculation:

```ts
container.filterArea = new Rectangle(x, y, width, height);
```

---

## Advanced Blend Modes

Import the extension for advanced modes:

```ts
import 'pixi.js/advanced-blend-modes';
import { HardMixBlend } from 'pixi.js';

sprite.filters = [new HardMixBlend()];
```

### Available Blend Filters

| Filter | Description |
|--------|-------------|
| `ColorBurnBlend` | Darkens base color |
| `ColorDodgeBlend` | Brightens base color |
| `DarkenBlend` | Keeps darkest components |
| `DivideBlend` | Divides base by blend |
| `HardMixBlend` | High-contrast blend |
| `LinearBurnBlend` | Darkens linearly |
| `LinearDodgeBlend` | Lightens linearly |
| `LinearLightBlend` | Linear dodge + burn |
| `PinLightBlend` | Selective replacement |
| `SubtractBlend` | Subtracts blend from base |

---

## Standard Blend Modes

```ts
sprite.blendMode = 'normal';
sprite.blendMode = 'add';
sprite.blendMode = 'multiply';
sprite.blendMode = 'screen';
```

---

## Custom Filter

```ts
import { Filter, GlProgram } from 'pixi.js';

const customFilter = new Filter({
  glProgram: new GlProgram({
    fragment: `
      precision mediump float;
      varying vec2 vTextureCoord;
      uniform sampler2D uTexture;
      uniform float uTime;

      void main(void) {
        vec2 uvs = vTextureCoord.xy;
        vec4 fg = texture2D(uTexture, vTextureCoord);
        fg.r = uvs.y + sin(uTime);
        gl_FragColor = fg;
      }
    `,
    vertex: `...`,
  }),
  resources: {
    timeUniforms: {
      uTime: { value: 0.0, type: 'f32' },
    },
  },
});

sprite.filters = [customFilter];

// Animate uniform
app.ticker.add((ticker) => {
  customFilter.resources.timeUniforms.uniforms.uTime += 0.04 * ticker.deltaTime;
});
```

---

## Blend Mode Performance

Different blend modes break batching:

```ts
// 4 draw calls (alternating)
ScreenSprite / NormalSprite / ScreenSprite / NormalSprite

// 2 draw calls (grouped)
ScreenSprite / ScreenSprite / NormalSprite / NormalSprite
```

Group same blend modes for better performance.

---

## Community Filters

Additional filters at [pixi-filters](https://pixijs.io/filters/docs/):

```ts
import { AdjustmentFilter } from 'pixi-filters/adjustment';
```

---

## API Reference

- [Filter](https://pixijs.download/release/docs/filters.Filter.html)
- [BlurFilter](https://pixijs.download/release/docs/filters.BlurFilter.html)
- [ColorMatrixFilter](https://pixijs.download/release/docs/filters.ColorMatrixFilter.html)
