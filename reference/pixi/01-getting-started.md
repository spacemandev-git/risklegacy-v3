# PixiJS Getting Started

> PixiJS is the fastest, most lightweight 2D library available for the web, working across all devices and allowing you to create rich, interactive graphics and cross-platform applications using WebGL and WebGPU.

## Ecosystem Overview

PixiJS itself is just a rendering engine. However, there is a robust ecosystem of libraries and tools that enhance and expand its capabilities.

### Core Ecosystem Libraries

| Library | Description |
|---------|-------------|
| **DevTools** | Browser extension for debugging - [pixijs.io/devtools](https://pixijs.io/devtools/) |
| **React Integration** | React bindings (requires React 19+) - [react.pixijs.io](https://react.pixijs.io/) |
| **Layout** | Flexbox-style layout using Facebook's Yoga engine - [layout.pixijs.io](https://layout.pixijs.io/) |
| **Spine** | Skeletal animation tool integration - [esotericsoftware.com/spine-pixi](https://esotericsoftware.com/spine-pixi) |
| **Filters** | Collection of visual effects - [github.com/pixijs/filters](https://github.com/pixijs/filters) |
| **Sound** | WebAudio playback with filters - [github.com/pixijs/sound](https://github.com/pixijs/sound) |
| **UI** | Pre-built components (buttons, sliders, etc.) - [github.com/pixijs/ui](https://github.com/pixijs/ui) |
| **AssetPack** | Asset management and packaging - [pixijs.io/assetpack](https://pixijs.io/assetpack/) |

### PixiJS Userland

Community-driven repositories at [github.com/pixijs-userland](https://github.com/pixijs-userland) for sharing PixiJS-related projects.

---

## Quick Start

### Try Online

Try PixiJS directly in the [PixiJS Playground](https://pixijs.com/8.x/playground).

### Prerequisites

- Familiarity with JavaScript
- [Node.js](https://nodejs.org/) v20.0 or higher

### Creating a New Project

```sh
npm create pixi.js@latest
```

This will scaffold a project with either:
- **Creation Templates** (Recommended): Pre-configured setups for specific use cases
- **Bundler Templates**: General templates with specific bundlers (Vite recommended)

After scaffolding:

```bash
cd <project-name>
npm install
npm run dev
```

### Adding to Existing Project

```bash
npm install pixi.js
```

---

## Basic Usage Example

```ts
import { Application, Assets, Container, Sprite } from 'pixi.js';

(async () => {
  // Create a new application
  const app = new Application();

  // Initialize the application
  await app.init({ background: '#1099bb', resizeTo: window });

  // Append the application canvas to the document body
  document.body.appendChild(app.canvas);

  // Create and add a container to the stage
  const container = new Container();
  app.stage.addChild(container);

  // Load the bunny texture
  const texture = await Assets.load('https://pixijs.com/assets/bunny.png');

  // Create a 5x5 grid of bunnies in the container
  for (let i = 0; i < 25; i++) {
    const bunny = new Sprite(texture);
    bunny.x = (i % 5) * 40;
    bunny.y = Math.floor(i / 5) * 40;
    container.addChild(bunny);
  }

  // Move the container to the center
  container.x = app.screen.width / 2;
  container.y = app.screen.height / 2;

  // Center the bunny sprites in local container coordinates
  container.pivot.x = container.width / 2;
  container.pivot.y = container.height / 2;

  // Listen for animate update
  app.ticker.add((time) => {
    // Continuously rotate the container!
    container.rotation -= 0.01 * time.deltaTime;
  });
})();
```

> **Warning**: If using Vite, wrap your code in an async function. There is an issue when using top level await with PixiJS when building for production (Vite <=6.0.6).

---

## Key Concepts

### Application
The `Application` class wraps a Loader, Ticker and Renderer into a single object. Great for getting started quickly.

### Assets
The Asset system provides tools for asynchronously loading resources such as images and audio files.

### Container
Main scene object which creates a scene graph: the tree of renderable objects to be displayed.

### Ticker
Provides periodic callbacks based on a clock. Your game update logic will generally run in response to a tick once per frame.

### Renderer
The core of PixiJS that displays the scene graph. Automatically determines whether to use WebGPU or WebGL.

---

## Resources

- [Open Games Repository](https://github.com/pixijs/open-games) - Example games built with PixiJS
- [PixiJS Create CLI](https://pixijs.io/create-pixi/) - Project scaffolding tool
- [Creation Templates](https://pixijs.io/create-pixi/docs/guide/creations/intro/) - Pre-configured project setups
