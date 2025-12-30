# Performance Tips

## General

- **Only optimize when needed** - PixiJS handles a fair amount of content by default
- **Mind scene complexity** - More objects = slower performance
- **Order matters** - `sprite/graphic/sprite/graphic` is slower than `sprite/sprite/graphic/graphic`
- **Mobile optimization**: Use `useContextAlpha: false` and `antialias: false` for older devices
- **Culling**: Disabled by default. If GPU-bound, set `cullable = true`. If CPU-bound, avoid culling.

---

## Sprites

| Tip | Reason |
|-----|--------|
| Use **Spritesheets** | Minimizes total textures |
| Batch up to **16 textures** | Hardware-dependent batching |
| Fastest rendering method | Optimized pipeline |
| Use **smaller textures** on older devices | Reduces memory/bandwidth |
| Add `@0.5x.png` extension | PixiJS auto-doubles visually |
| **Draw order** matters | Affects batching efficiency |

---

## Graphics

| Tip | Reason |
|-----|--------|
| Avoid constant modification | Best when static (excluding transform, alpha, tint) |
| Small graphics batch | Under ~100 points |
| Simple shapes are fast | Rectangles, triangles as fast as sprites |
| Complex graphics are slow | Use sprites instead (create texture) |

---

## Textures

| Tip | Reason |
|-----|--------|
| Automatic GC | TextureGCSystem manages cleanup |
| Manual destruction | Use `texture.destroy()` when needed |
| Delay bulk destruction | Add random delays to prevent freezing |

---

## Text

| Tip | Reason |
|-----|--------|
| **Avoid per-frame changes** | Each change re-draws to canvas and re-uploads |
| Use **BitmapText** for dynamic text | Much better performance |
| Lower `resolution` | Reduces memory usage |

---

## Masks

| Type | Performance |
|------|-------------|
| Axis-aligned **Rectangle** | Fastest (uses scissor rect) |
| **Graphics** masks | Second fastest (uses stencil buffer) |
| **Sprite** masks | Slowest (uses filters) - use sparingly |

> **Warning**: Using 100s of masks will significantly slow things down.

---

## Filters

| Tip | Reason |
|-----|--------|
| Release memory | `container.filters = null` |
| Set `filterArea` | `container.filterArea = new Rectangle(x,y,w,h)` - avoids measurement |
| Use sparingly | Too many filters slow performance |

---

## Blend Modes

Different blend modes cause batch breaks:

```ts
// 4 draw calls (alternating modes)
ScreenSprite / NormalSprite / ScreenSprite / NormalSprite

// 2 draw calls (grouped modes)
ScreenSprite / ScreenSprite / NormalSprite / NormalSprite
```

---

## Events

| Tip | Reason |
|-----|--------|
| `interactiveChildren = false` | Skips crawling non-interactive children |
| Set `hitArea` | `hitArea = new Rectangle(x,y,w,h)` - stops event crawling |

---

## Render Groups

- Use for **static content** (structure doesn't change)
- Offloads transforms to GPU
- **Don't overuse** - balance is key
- Profile before and after

---

## Cache As Texture

```ts
container.cacheAsTexture();
```

| When to Use | When to Avoid |
|-------------|---------------|
| Static containers with many children | Large containers (>4096px) |
| Containers with expensive filters | Sparse content |
| Rarely updated content | Frequently changing content |

---

## Memory Management

| Practice | Benefit |
|----------|---------|
| Use object **pooling** | Reduces allocation overhead |
| Call `destroy()` explicitly | Frees GPU resources immediately |
| Unload unused textures | `texture.source.unload()` |

---

## Quick Checklist

- [ ] Using spritesheets?
- [ ] Batching similar objects together?
- [ ] Using BitmapText for dynamic text?
- [ ] Culling offscreen objects (if GPU-bound)?
- [ ] Avoiding excessive masks and filters?
- [ ] Setting `interactiveChildren = false` where appropriate?
- [ ] Destroying unused resources?
