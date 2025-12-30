# Ticker

The `Ticker` class provides frame-based update callbacks for animations and game loops.

---

## Basic Usage

```ts
import { Ticker } from 'pixi.js';

const ticker = new Ticker();

ticker.add((ticker) => {
  console.log(`Delta: ${ticker.deltaTime}`);
});

ticker.start();
```

---

## Application Ticker

When using `Application`, a ticker is provided:

```ts
app.ticker.add((ticker) => {
  bunny.rotation += 0.1 * ticker.deltaTime;
});
```

---

## Ticker Properties

| Property | Description |
|----------|-------------|
| `deltaTime` | Scaled time since last frame |
| `deltaMS` | Milliseconds since last frame |
| `elapsedMS` | Unscaled elapsed time |
| `FPS` | Current frames per second |
| `lastTime` | Timestamp of last frame |

---

## Adding/Removing Listeners

```ts
// Add listener
ticker.add(myFunction, context);
ticker.addOnce(myFunction, context); // Run once

// Remove listener
ticker.remove(myFunction, context);
```

---

## Controlling the Ticker

```ts
ticker.start(); // Begin updates
ticker.stop();  // Pause updates
```

### Auto Start

```ts
ticker.autoStart = true; // Start when listener added
```

---

## Listener Priority

Higher priority runs first:

```ts
import { UPDATE_PRIORITY } from 'pixi.js';

ticker.add(fnA, null, UPDATE_PRIORITY.HIGH);   // 50
ticker.add(fnB, null, UPDATE_PRIORITY.NORMAL); // 0
ticker.add(fnC, null, UPDATE_PRIORITY.LOW);    // -50
```

---

## FPS Limiting

### Minimum FPS

Caps how slow frames can be (clamps deltaTime):

```ts
ticker.minFPS = 30; // deltaTime won't exceed 30fps equivalent
```

### Maximum FPS

Limits how fast the ticker runs:

```ts
ticker.maxFPS = 60; // Won't tick faster than 60fps
ticker.maxFPS = 0;  // Unlimited
```

---

## Shared Ticker

Global ticker shared across the application:

```ts
import { Ticker } from 'pixi.js';

Ticker.shared.add((ticker) => {
  // Shared with other code using Ticker.shared
});
```

---

## Example: Frame-Independent Animation

```ts
const bunny = new Sprite(texture);

app.ticker.add((ticker) => {
  // Move 100 pixels per second, regardless of frame rate
  const pixelsPerSecond = 100;
  bunny.x += pixelsPerSecond * (ticker.deltaMS / 1000);
});
```

---

## Example: Fixed Time Step

```ts
const fixedTimeStep = 1000 / 60; // 60 FPS target
let accumulator = 0;

app.ticker.add((ticker) => {
  accumulator += ticker.deltaMS;
  
  while (accumulator >= fixedTimeStep) {
    updatePhysics(fixedTimeStep);
    accumulator -= fixedTimeStep;
  }
  
  render();
});
```

---

## v8 Change

The ticker callback now receives the `Ticker` instance instead of delta time:

```ts
// v7
ticker.add((dt) => { bunny.rotation += dt; });

// v8
ticker.add((ticker) => { bunny.rotation += ticker.deltaTime; });
```

---

## API Reference

- [Ticker](https://pixijs.download/release/docs/ticker.Ticker.html)
