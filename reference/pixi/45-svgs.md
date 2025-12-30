# SVGs

PixiJS supports SVG rendering as textures or vector graphics.

---

## Why Use SVGs?

| Advantage | Description |
|-----------|-------------|
| Smaller file sizes | Simple shapes are KB vs MB PNGs |
| Scalability | No pixelation when zooming |
| Editable | Modify colors, strokes dynamically |
| Efficient | Great for simple graphics |

---

## Rendering Options

### 1. SVG as Texture

Convert SVG to texture for sprite rendering:

```ts
const svgTexture = await Assets.load('tiger.svg');
const sprite = new Sprite(svgTexture);
```

**Pros:**
- Fast rendering (single quad)
- Good for static images

**Cons:**
- Pixelates when scaled
- Less flexibility

### Setting Resolution

```ts
const svgTexture = await Assets.load({
  src: 'path/to.svg',
  data: { resolution: 4 }, // Higher resolution
});
```

---

### 2. SVG as Graphics

Render as scalable vector geometry:

```ts
const graphics = new Graphics().svg(`
  <svg height="100" width="100">
    <circle cx="50" cy="50" r="40" fill="red"/>
  </svg>
`);
```

**Pros:**
- Retains vector scalability
- Modifiable after rendering
- Crisp at any zoom level

**Cons:**
- More expensive to parse
- Complex SVGs can be slow

---

### 3. Load SVG as GraphicsContext

```ts
const svgContext = await Assets.load({
  src: 'path/to.svg',
  data: { parseAsGraphicsContext: true },
});

const graphics = new Graphics(svgContext);
```

Share context across multiple Graphics instances:

```ts
const graphics1 = new Graphics(svgContext);
const graphics2 = new Graphics(svgContext);
```

---

## Supported SVG Features

| Feature | Supported |
|---------|-----------|
| Basic shapes (rect, circle, path) | ✅ |
| Gradients | ✅ |
| Stroke & fill styles | ✅ |
| Clipping paths | ✅ |
| Complex paths & curves | ✅ |
| Text elements | ❌ |
| Filters (blur, shadow) | ❌ |
| Patterns | ❌ |

---

## When to Use Each Method

| Use Case | Method |
|----------|--------|
| Static backgrounds | Texture |
| Icons that scale | Graphics |
| Complex illustrations | Texture |
| Animated/interactive | Graphics |
| Game worlds with zoom | Graphics |

---

## Performance Considerations

- Complex SVGs are slow to parse
- Use `GraphicsContext` to cache and reuse
- Textures are faster but use more memory
- Texture size limit: 4096x4096 pixels

---

## Best Practices

| Do | Don't |
|----|-------|
| Use Graphics for scalable SVGs | Use Graphics for complex static images |
| Use Textures for performance | Forget texture size limits |
| Cache with GraphicsContext | Parse complex SVGs repeatedly |
| Optimize SVGs before use | Use unsupported features |

---

## Example: Scalable Icon

```ts
const iconContext = await Assets.load({
  src: 'icon.svg',
  data: { parseAsGraphicsContext: true },
});

const icon = new Graphics(iconContext);
icon.scale.set(2); // Scales cleanly
icon.tint = 0xff0000; // Tint the icon
```

---

## API Reference

- [Graphics](https://pixijs.download/release/docs/scene.Graphics.html)
- [Assets](https://pixijs.download/release/docs/assets.Assets.html)
