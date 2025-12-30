# Garbage Collection

Efficient resource management is crucial for optimal performance in PixiJS applications.

---

## Explicit Resource Management

PixiJS objects (textures, meshes, etc.) hold GPU references that consume memory. Use `destroy()` to free resources:

```ts
import { Sprite } from 'pixi.js';

const sprite = new Sprite(texture);
// Use the sprite...

// When no longer needed
sprite.destroy();
```

---

## Managing Textures

### Unload from GPU

To unload a texture from GPU while keeping it in memory:

```ts
import { Texture } from 'pixi.js';

const texture = Texture.from('image.png');
// Use the texture...

// Unload from GPU
texture.source.unload();
```

### Destroy Textures

To fully destroy a texture:

```ts
// If loaded via Assets
await Assets.unload('texture.png');

// If created manually
texture.destroy();
```

---

## Automatic Texture Garbage Collection

The `TextureGCSystem` automatically manages GPU texture memory:

### Default Behavior
- Removes textures unused for **3600 frames** (~1 minute at 60 FPS)
- Checks every **600 frames**

### Configuration

```ts
import { Application } from 'pixi.js';

const app = new Application();

await app.init({
  textureGCActive: true,      // Enable texture garbage collection
  textureGCMaxIdle: 7200,     // 2 hours idle time
  textureGCCheckCountMax: 1200, // Check every 20 seconds at 60 FPS
});
```

| Option | Default | Description |
|--------|---------|-------------|
| `textureGCActive` | `true` | Enable/disable garbage collection |
| `textureGCMaxIdle` | `3600` | Max idle frames before cleanup |
| `textureGCCheckCountMax` | `600` | Frequency of GC checks (in frames) |

---

## Best Practices

1. **Explicitly Destroy Objects**: Always call `destroy()` on objects you no longer need
2. **Use Pooling**: Reuse objects to reduce allocation/deallocation overhead
3. **Proactively Manage Textures**: Use `texture.unload()` for manual memory management
4. **Delay Bulk Destruction**: If deleting many textures, add random delays to prevent freezing

```ts
// Bad: May cause frame spike
textures.forEach(t => t.destroy());

// Better: Stagger destruction
textures.forEach((t, i) => {
  setTimeout(() => t.destroy(), i * 10);
});
```

---

## Destroying Containers

When destroying containers, you can control what gets destroyed:

```ts
container.destroy({
  children: true,     // Destroy children too
  texture: true,      // Destroy textures (for sprites)
  textureSource: true // Destroy texture sources
});
```
