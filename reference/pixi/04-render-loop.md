# Render Loop & Scene Graph

## Render Loop Overview

At the core of PixiJS is the **render loop** - a repeating cycle that updates and redraws your scene every frame. Unlike traditional web development where rendering is event-based, PixiJS uses a continuous animation loop.

### Frame Sequence

Each frame, PixiJS performs:

1. **Tickers are executed** (user logic)
2. **Scene graph is updated** (transforms and culling)
3. **Rendering occurs** (GPU draw calls)

### Full Frame Lifecycle

```
requestAnimationFrame
        │
    [Ticker._tick()]
        │
    ├─ Compute elapsed time
    ├─ Call user listeners
    │   └─ sprite.onRender
    ├─ Cull display objects (if enabled)
    ├─ Update world transforms
    └─ Render stage
            ├─ Traverse display list
            ├─ Upload data to GPU
            └─ Draw
```

---

## Ticker Callbacks

The `Ticker` class uses `requestAnimationFrame` to schedule work:

```ts
app.ticker.add((ticker) => {
  bunny.rotation += ticker.deltaTime * 0.1;
});
```

Every callback receives the current `Ticker` instance with:
- `ticker.deltaTime` - Scaled frame delta
- `ticker.elapsedMS` - Unscaled delta in milliseconds

---

## Scene Graph

The scene graph is the tree of renderable objects. The root node is maintained by the application at `app.stage`.

### Scene Graph Is a Tree

When you add a sprite or container as a child to the stage, it's added to the scene graph and will be rendered. Containers can have children, creating parent-child relationships rooted at the app's stage.

> **Tip**: Use the [Pixi.js devtools plugin](https://chrome.google.com/webstore/detail/pixijs-devtools/aamddddknhcagpehecnhphigffljadon) to view and manipulate the scene graph in real time.

### Parents and Children

- When a parent moves, its children move
- When a parent rotates, its children rotate
- Hide a parent, and children are hidden too
- Children's properties are relative to their parent

```ts
// Each frame, PixiJS calculates each object's final:
// - position
// - rotation
// - visibility
// - transparency (alpha)
```

**Alpha Inheritance Example:**
- Parent alpha = 0.5 (50% transparent)
- Child alpha = 0.5
- Child's effective alpha = 0.5 × 0.5 = 0.25 (75% transparent)

**Position Inheritance Example:**
- Parent x = 50 pixels
- Child x = 100 pixels
- Child's screen position = 150 pixels (50 + 100)

### Example: Parent-Child Transforms

```ts
import { Application, Assets, Container, Sprite } from 'pixi.js';

(async () => {
  const app = new Application();
  await app.init({ resizeTo: window });
  document.body.appendChild(app.canvas);

  const container = new Container({
    x: app.screen.width / 2,
    y: app.screen.height / 2,
  });
  app.stage.addChild(container);

  const tex = await Assets.load('https://pixijs.com/assets/bunny.png');

  // Create 3 nested sprites
  const sprites = [];
  let parent = container;

  for (let i = 0; i < 3; i++) {
    const wrapper = new Container();
    const sprite = Sprite.from(tex);
    sprite.anchor.set(0.5);
    wrapper.addChild(sprite);
    parent.addChild(wrapper);
    sprites.push(wrapper);
    parent = wrapper;
  }

  // Animate all sprites with same values
  let elapsed = 0.0;
  app.ticker.add((delta) => {
    elapsed += delta.deltaTime / 60;
    const amount = Math.sin(elapsed);
    const scale = 1.0 + 0.25 * amount;
    const alpha = 0.75 + 0.25 * amount;
    const angle = 40 * amount;
    const x = 75 * amount;

    for (const sprite of sprites) {
      sprite.scale.set(scale);
      sprite.alpha = alpha;
      sprite.angle = angle;
      sprite.x = x;
    }
  });
})();
```

---

## Render Order

PixiJS renders the tree from root down:
1. Current object is rendered
2. Each child is rendered in order of insertion
3. Second child renders on top of first, third over second, etc.

### Controlling Render Order

```ts
// Reorder a child
container.setChildIndex(child, newIndex);

// Add at specific position
container.addChildAt(child, index);

// Enable automatic sorting
container.sortableChildren = true;
child.zIndex = 10; // Higher values render later
```

---

## Local vs Global Coordinates

| Type | Description |
|------|-------------|
| **Local** | Relative to the object's parent. Used with `position.set(x, y)` |
| **Global** | Relative to the stage/screen origin |

### Converting Coordinates

```ts
// Local to global
let globalPos = obj.toGlobal(new Point(0, 0));

// Global to local  
let localPos = obj.toLocal(globalPos);
```

---

## Global vs Screen Coordinates

**Screen coordinates** (viewport coordinates) represent position relative to the canvas element's top-left.

- If canvas size equals render view size: screen space = world space
- If canvas is stretched/scaled: coordinates may not match

---

## Culling

Culling skips rendering for off-screen objects:

```ts
container.cullable = true;
container.cullableChildren = true; // Recursive culling
container.cullArea = new Rectangle(0, 0, 400, 400); // Optional custom area
```

### Using CullerPlugin

```ts
import { extensions, CullerPlugin } from 'pixi.js';
extensions.add(CullerPlugin);
```

Or manually cull:

```ts
Culler.shared.cull(myContainer, view);
renderer.render(myContainer);
```

---

## World Transform Properties

For any scene graph node:
- `worldTransform` - Cumulative translation, rotation, scale, skew
- `worldAlpha` - Cumulative alpha value
