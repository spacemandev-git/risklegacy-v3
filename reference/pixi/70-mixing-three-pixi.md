# Mixing PixiJS and Three.js

Combine Three.js 3D rendering with PixiJS 2D overlays using a shared WebGL context.

---

## Overview

- Three.js renders 3D scene
- PixiJS renders 2D UI overlay
- Both share the same WebGL context
- Use `resetState()` between renders

---

## Setup

### Step 1: Three.js Renderer

```ts
const WIDTH = window.innerWidth;
const HEIGHT = window.innerHeight;

const threeRenderer = new THREE.WebGLRenderer({
  antialias: true,
  stencil: true, // Required for PixiJS masks
});

threeRenderer.setSize(WIDTH, HEIGHT);
threeRenderer.setClearColor(0xdddddd, 1);
document.body.appendChild(threeRenderer.domElement);

// Three.js scene
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, WIDTH / HEIGHT);
camera.position.z = 50;
scene.add(camera);

const cube = new THREE.Mesh(
  new THREE.BoxGeometry(30, 30, 30),
  new THREE.MeshBasicMaterial({ color: 0x0095dd })
);
scene.add(cube);
```

### Step 2: PixiJS Renderer

```ts
const pixiRenderer = new PIXI.WebGLRenderer();

await pixiRenderer.init({
  context: threeRenderer.getContext(), // Share context
  width: WIDTH,
  height: HEIGHT,
  clearBeforeRender: false, // Don't clear Three.js render
});

// PixiJS stage
const stage = new PIXI.Container();
const uiLayer = new PIXI.Graphics()
  .roundRect(20, 80, 300, 300, 20)
  .fill(0xffff00);

const text = new PIXI.Text({
  text: 'Pixi and Three.js',
  style: { fontFamily: 'Arial', fontSize: 24, fill: 'black' },
});
uiLayer.addChild(text);
stage.addChild(uiLayer);
```

### Step 3: Render Loop

```ts
function loop() {
  // Animate Three.js
  cube.rotation.x += 0.01;
  cube.rotation.y += 0.01;

  // Animate PixiJS
  uiLayer.y = ((Math.sin(Date.now() * 0.001) + 1) * 0.5 * WIDTH) / 2;

  // Render Three.js
  threeRenderer.resetState();
  threeRenderer.render(scene, camera);

  // Render PixiJS
  pixiRenderer.resetState();
  pixiRenderer.render({ container: stage });

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
```

---

## Important: Reset State

Always call `resetState()` before switching renderers:

```ts
threeRenderer.resetState();
threeRenderer.render(scene, camera);

pixiRenderer.resetState();
pixiRenderer.render({ container: stage });
```

---

## Gotchas

| Issue | Solution |
|-------|----------|
| Masks not working | Enable `stencil: true` in Three.js |
| PixiJS clears Three.js | Set `clearBeforeRender: false` |
| Size mismatch | Keep both renderers same dimensions |
| Context issues | Pass `threeRenderer.getContext()` to PixiJS |

---

## Handling Resize

```ts
window.addEventListener('resize', () => {
  const WIDTH = window.innerWidth;
  const HEIGHT = window.innerHeight;

  // Update Three.js
  threeRenderer.setSize(WIDTH, HEIGHT);
  camera.aspect = WIDTH / HEIGHT;
  camera.updateProjectionMatrix();

  // Update PixiJS
  pixiRenderer.resize(WIDTH, HEIGHT);
});
```

---

## Render Order Options

You can render in any order:

```ts
// PixiJS as background
pixiRenderer.resetState();
pixiRenderer.render({ container: background });

threeRenderer.resetState();
threeRenderer.render(scene, camera);

pixiRenderer.resetState();
pixiRenderer.render({ container: ui, clear: false });
```

---

## Resource Separation

Textures are **not shared** between PixiJS and Three.js:
- A PixiJS texture cannot be used in Three.js
- A Three.js texture cannot be used in PixiJS

---

## Other 3D Engines

This technique works with other renderers that support state reset:
- Babylon.js
- PlayCanvas
- Custom WebGL code

---

## API Reference

- [WebGLRenderer](https://pixijs.download/release/docs/rendering.WebGLRenderer.html)
