# Application Plugins

PixiJS includes built-in plugins that extend Application functionality.

---

## Ticker Plugin

Provides a built-in update loop that calls `.render()` at a regular cadence.

```ts
const app = new Application();

await app.init({
  sharedTicker: false, // Use dedicated ticker (default)
  autoStart: true,     // Start immediately
});

app.ticker.add((ticker) => {
  bunny.rotation += 1 * ticker.deltaTime;
});
```

### Shared vs Custom Ticker

| Option | Description |
|--------|-------------|
| `sharedTicker: true` | Uses `Ticker.shared`, shared across all applications |
| `sharedTicker: false` | Creates a private ticker for this application |

### Lifecycle Control

```ts
app.stop();  // Pause rendering
app.start(); // Resume rendering
```

Useful for:
- Pausing games/animations
- Performance throttling on inactive tabs
- Managing visibility events

---

## Resize Plugin

Automatically resizes the renderer when the target element changes size.

```ts
const app = new Application();

await app.init({
  width: 800,
  height: 600,
  resizeTo: window, // Auto-resize to window
});
```

### Custom Resize Target

```ts
await app.init({
  resizeTo: document.getElementById('game-container'),
});
```

### Behavior

- Listens to resize events on the target
- Throttles resizing using `requestAnimationFrame`
- `app.resize()` - Trigger manual resize
- `app.cancelResize()` - Cancel scheduled resize

---

## Culler Plugin (Optional)

Automatically skips rendering for offscreen objects. Must be manually registered:

```ts
import { extensions, CullerPlugin } from 'pixi.js';

extensions.add(CullerPlugin);
```

### Configuration

```ts
const app = new Application();

await app.init({
  width: 800,
  height: 600,
});

const world = new Container();
world.cullable = true;
world.cullableChildren = true;

const sprite = Sprite.from('image.png');
sprite.cullable = true;
world.addChild(sprite);

app.stage.addChild(world);
```

### Properties

| Property | Description |
|----------|-------------|
| `cullable` | Enable culling for this container |
| `cullableChildren` | Recursively cull children |
| `cullArea` | Custom Rectangle for culling bounds |

### Manual Culling

Without the plugin, manually cull before rendering:

```ts
import { Culler } from 'pixi.js';

const stage = new Container();
Culler.shared.cull(stage, { x: 0, y: 0, width: 800, height: 600 });
renderer.render({ container: stage });
```

---

## Manual Plugin Registration

If managing extensions yourself:

```ts
import { extensions, TickerPlugin, ResizePlugin } from 'pixi.js';

extensions.add(TickerPlugin);
extensions.add(ResizePlugin);
```

---

## Creating Custom Plugins

See [10-application.md](./10-application.md#creating-custom-plugins) for details.

```ts
const myPlugin = {
  extension: ExtensionType.Application,
  init(options) {
    // Called during app.init()
    // `this` is the Application instance
  },
  destroy() {
    // Called during app.destroy()
  },
};

extensions.add(myPlugin);
```

---

## API Reference

- [TickerPlugin](https://pixijs.download/release/docs/app.TickerPlugin.html)
- [ResizePlugin](https://pixijs.download/release/docs/app.ResizePlugin.html)
- [CullerPlugin](https://pixijs.download/release/docs/app.CullerPlugin.html)
- [Ticker](https://pixijs.download/release/docs/ticker.Ticker.html)
