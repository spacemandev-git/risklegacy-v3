# Render Layers

The PixiJS Layer API controls **rendering order** independently of **logical parent-child relationships** in the scene graph.

---

## Why Use RenderLayers?

- Character with health bar: Ensure health bar always appears on top
- UI elements: Keep score counters visible regardless of game world complexity
- Tutorial highlights: Push back game elements while highlighting specific objects

---

## Key Concepts

1. **Independent Rendering Order**: Control draw order separately from hierarchy
2. **Logical Parenting Stays Intact**: Objects maintain transforms from their logical parent
3. **Explicit Object Management**: Objects must be manually reassigned after removal
4. **Dynamic Sorting**: Use `zIndex` and `sortChildren` within layers

---

## Basic Usage

### Creating Objects

```ts
const redGuy = new Sprite('red guy');
redGuy.tint = 0xff0000;

const blueGuy = new Sprite('blue guy');
blueGuy.tint = 0x0000ff;

stage.addChild(redGuy, blueGuy);
// Render order: redGuy first, then blueGuy (on top)
```

### Creating a Layer

```ts
const layer = new RenderLayer();
stage.addChild(layer);
layer.attach(redGuy);
```

**Scene graph order:**
```
|- stage
    |-- redGuy
    |-- blueGuy
    |-- layer
```

**Render order:**
```
|- stage
    |-- blueGuy
    |-- layer
        |-- redGuy
```

The layer is last in stage, so redGuy (attached to layer) renders on top of blueGuy.

---

## Removing from Layer

```ts
// Stop rendering via layer (object stays in scene graph)
layer.detach(redGuy);

// Removing from parent also removes from layer
stage.removeChild(redGuy);
```

**Important**: If you remove and re-add an object, it won't automatically reattach to the layer:

```ts
stage.removeChild(redGuy);
stage.addChildAt(redGuy, 0);
// redGuy is NOT in the layer anymore

layer.attach(redGuy); // Must manually reattach
```

---

## Layer Position

The layer's position in the scene graph determines render priority:

```ts
// Move layer to render first
stage.addChildAt(layer, 0);
// Now objects in layer render behind other stage children
```

---

## Complete Example: Fish with UI

```ts
import { Application, Assets, Container, DisplacementFilter, 
         RenderLayer, Sprite, TilingSprite } from 'pixi.js';

(async () => {
  const app = new Application();
  await app.init({ width: 630, height: 410, antialias: true });
  document.body.appendChild(app.canvas);

  // Load textures...
  const pondContainer = new Container();
  const background = Sprite.from('background.jpg');
  pondContainer.addChild(background);
  app.stage.addChild(pondContainer);

  // Add displacement filter to pond
  const displacementFilter = new DisplacementFilter(displacementSprite, 40);
  pondContainer.filters = [displacementFilter];

  // Create UI layer - rendered AFTER (on top of) filtered pond
  const uiLayer = new RenderLayer();

  const fishes = [];
  for (let i = 0; i < 10; i++) {
    const fish = new Fish(names[i], textures[i % 2]);
    fishes.push(fish);
    pondContainer.addChild(fish);
    
    // Attach UI to layer so it's not affected by pond's filter
    uiLayer.attach(fish.ui);
  }

  // Water overlay (part of filtered pond)
  pondContainer.addChild(waterOverlay);

  // Add UI layer to stage (renders on top, no filter)
  app.stage.addChild(uiLayer);

  app.ticker.add(() => {
    fishes.forEach(fish => fish.update());
  });
})();
```

---

## Sorting Within Layers

```ts
rect.zIndex = 10; // Higher values render later
layer.sortableChildren = true;
layer.sortRenderLayerChildren(); // Apply sorting
```

---

## Gotchas

1. **Manual Reassignment**: Re-added objects don't auto-reattach to layers
2. **Nested Children**: Removing a parent removes all its children from layers
3. **Layer Overlap**: Layer order in scene graph determines render priority

---

## Best Practices

1. **Group Strategically**: Minimize number of layers for performance
2. **Use for Visual Clarity**: Reserve for explicit render order control
3. **Test Dynamic Changes**: Verify add/remove/reassign behavior
