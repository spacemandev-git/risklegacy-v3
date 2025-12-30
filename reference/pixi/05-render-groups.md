# Render Groups

## What Are Render Groups?

Render Groups are specialized containers that act as mini scene graphs. When you assign parts of your scene to a Render Group, PixiJS manages these objects together as a unit, preparing render instructions specifically for the group.

---

## Why Use Render Groups?

The main advantage is **optimization**:

- Certain calculations (transformations, tint, alpha) are offloaded to the GPU
- Moving or adjusting a Render Group has minimal CPU impact
- Performance-efficient for large or complex scenes

### Ideal Use Cases

- **Static Content**: Content that doesn't change often (static refers to scene graph structure, not actual values like position/scale)
- **Distinct Scene Parts**: Separate game world from HUD, each optimized individually

---

## Implicit Render Groups

The root element passed to `render()` is automatically converted to a RenderGroup:

```ts
renderer.render(scene); // scene becomes a render group internally
```

---

## Creating Render Groups

```ts
const myGameWorld = new Container({
  isRenderGroup: true,
});

const myHud = new Container({
  isRenderGroup: true,
});

scene.addChild(myGameWorld, myHud);

renderer.render(scene);
```

Or enable later:

```ts
container.isRenderGroup = true;
// or
container.enableRenderGroup();
```

---

## Best Practices

### DO:
- Use for UI layers, particle systems, or large moving subtrees
- Group dynamic elements separately from static elements
- Profile to verify performance improvements

### DON'T:
- Overuse - too many groups can degrade performance
- Use without profiling first

> **Important**: The majority of the time you won't need to explicitly use Render Groups. Make sure to profile when using them!

---

## Example

```ts
const scene = new Container();

// Game world as render group
const gameWorld = new Container({ isRenderGroup: true });
gameWorld.addChild(player, enemies, terrain);

// HUD as separate render group
const hud = new Container({ isRenderGroup: true });
hud.addChild(scoreDisplay, healthBar, minimap);

scene.addChild(gameWorld, hud);

// Transform entire game world efficiently
gameWorld.x = cameraX;
gameWorld.y = cameraY;
gameWorld.scale.set(zoom);
```

Moving `gameWorld` (position, rotation, scale, alpha) is GPU-efficient because it's a render group.
