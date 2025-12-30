# Container

The `Container` class is the foundation of PixiJS's scene graph system.

---

## What Is a Container?

A general-purpose node that can hold other display objects (including other containers). Used to:
- Structure your scene
- Apply transformations to groups
- Manage rendering and interaction

```ts
import { Container, Sprite } from 'pixi.js';

const group = new Container();
const sprite = Sprite.from('bunny.png');
group.addChild(sprite);
```

---

## Managing Children

### Adding and Removing

```ts
const container = new Container();
const child1 = new Container();
const child2 = new Container();

container.addChild(child1, child2);      // Add multiple
container.addChildAt(child1, 0);          // Add at index
container.removeChild(child1);            // Remove specific
container.removeChildAt(0);               // Remove by index
container.removeChildren(0, 2);           // Remove range
```

### Reordering

```ts
container.swapChildren(child1, child2);
container.setChildIndex(child1, newIndex);
```

### Reparenting (Keep World Transform)

```ts
// Move child to new container, preserving world position
otherContainer.reparentChild(child);
otherContainer.reparentChildAt(child, index);
```

### Events

```ts
container.on('childAdded', (child, parent, index) => { ... });
container.on('childRemoved', (child, parent, index) => { ... });
```

---

## Finding Children

Search by `label`:

```ts
const enemy = new Container({ label: 'enemy' });
container.addChild(enemy);

container.getChildByLabel('enemy');         // Single match
container.getChildrenByLabel(/^enemy/);     // Regex match
container.getChildByLabel('ui', true);      // Recursive search
```

---

## Sorting Children

```ts
child1.zIndex = 1;
child2.zIndex = 10;
container.sortableChildren = true;

// Manual re-sort
container.sortChildren();
```

> **Note**: Use sparingly - sorting is expensive for many children.

---

## Render Groups

Promote to render group for GPU optimization:

```ts
const uiLayer = new Container({ isRenderGroup: true });

// Or enable later
container.enableRenderGroup();
```

See [05-render-groups.md](./05-render-groups.md) for details.

---

## Cache As Texture

Render container to texture for performance:

```ts
const container = new Container();
const sprite = Sprite.from('bunny.png');
container.addChild(sprite);

// Enable
container.cacheAsTexture();

// Update after changes
container.updateCacheTexture();

// Disable
container.cacheAsTexture(false);
```

### Configuration

```ts
container.cacheAsTexture({
  resolution: 2,
  antialias: true,
});
```

See [52-cache-as-texture.md](./52-cache-as-texture.md) for details.

---

## Container Options

```ts
const container = new Container({
  x: 100,
  y: 100,
  scale: 2,
  rotation: Math.PI / 4,
  alpha: 0.5,
  visible: true,
  label: 'myContainer',
  isRenderGroup: false,
  sortableChildren: false,
});
```

---

## Key Properties

| Property | Description |
|----------|-------------|
| `children` | Array of child containers |
| `parent` | Parent container |
| `worldTransform` | Computed world transformation matrix |
| `worldAlpha` | Computed world alpha |
| `visible` | Whether container is rendered |
| `renderable` | Whether container contributes to rendering |

---

## Destroying Containers

```ts
container.destroy({
  children: true,     // Also destroy children
  texture: true,      // Destroy textures (sprites)
  textureSource: true // Destroy texture sources
});
```

---

## API Reference

- [Container](https://pixijs.download/release/docs/scene.Container.html)
- [ContainerOptions](https://pixijs.download/release/docs/scene.ContainerOptions.html)
