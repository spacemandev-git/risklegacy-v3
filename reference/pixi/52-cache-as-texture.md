# Cache As Texture

Render a container and its children to a texture for improved performance.

> **Note**: `cacheAsTexture` replaces v7's `cacheAsBitmap`.

---

## Basic Usage

```ts
const container = new Container();
// Add children...

// Enable caching
container.cacheAsTexture();

// Update after changes
container.updateCacheTexture();

// Disable caching
container.cacheAsTexture(false);
```

---

## How It Works

When enabled, the container renders to a texture. Subsequent renders reuse this texture instead of rendering all children individually.

---

## Configuration

```ts
container.cacheAsTexture({
  resolution: 2,
  antialias: true,
});
```

| Option | Description |
|--------|-------------|
| `resolution` | Texture resolution (defaults to renderer) |
| `antialias` | Antialias mode (defaults to renderer) |

---

## When to Use

| ✅ Good For | ❌ Avoid For |
|------------|-------------|
| Static containers with many children | Large containers (>4096px) |
| Containers with expensive filters | Sparse content |
| Rarely updated content | Frequently changing content |

---

## Performance Benefits

- Reduces draw calls for complex containers
- Moves expensive filter work to cache time
- Single texture draw vs many child draws

---

## Best Practices

### DO:
- Use for static content
- Leverage for containers with filters
- Adjust resolution for scaled content
- Set `antialias: false` for slight performance boost

### DON'T:
- Apply to very large containers
- Toggle on/off frequently
- Apply to sparse content
- Ignore memory impact

---

## Gotchas

### Rendering Depends on Scene

Cache updates only when scene is rendered. Changes made after enabling but before render will be included.

### No Transform Applied

Cached items render at actual size, ignoring transforms. A 50% scaled item caches at 100% then scales down.

### Filters Behavior

To cache filter effects, wrap in parent container and apply `cacheAsTexture` to parent.

### Texture Reuse

For creating shareable textures:

```ts
const texture = renderer.generateTexture(container);
const sprite1 = new Sprite(texture);
const sprite2 = new Sprite(texture);
```

---

## Example

```ts
const aliens = [];
const alienContainer = new Container();

for (let i = 0; i < 100; i++) {
  const alien = Sprite.from('alien.png');
  alien.tint = Math.random() * 0xffffff;
  alien.x = Math.random() * 800;
  alien.y = Math.random() * 600;
  aliens.push(alien);
  alienContainer.addChild(alien);
}

// Cache the container - draws 100 sprites once
alienContainer.cacheAsTexture();

// Now renders as single texture
app.stage.addChild(alienContainer);
```

---

## Under the Hood

```ts
// Equivalent to:
container.enableRenderGroup();
container.renderGroup.cacheAsTexture = true;
```

Uses the same texture cache mechanism as filters.

---

## API Reference

- [Container](https://pixijs.download/release/docs/scene.Container.html)
