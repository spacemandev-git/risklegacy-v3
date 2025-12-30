# Mesh

PixiJS v8 offers a powerful `Mesh` system for full control over geometry, UVs, indices, shaders, and GPU state.

---

## What Is a Mesh?

A low-level rendering primitive composed of:
- **Geometry**: Vertex positions, UVs, indices
- **Shader**: GPU program defining rendering
- **State**: GPU configuration (blending, depth, etc.)

---

## Basic Mesh

```ts
import { Texture, Mesh, MeshGeometry, Shader } from 'pixi.js';

const geometry = new MeshGeometry({
  positions: new Float32Array([0, 0, 100, 0, 100, 100, 0, 100]),
  uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
  indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
});

const shader = Shader.from({
  gl: {
    vertex: `...`,
    fragment: `...`,
  },
  resources: {
    uSampler: Texture.from('image.png').source,
  },
});

const mesh = new Mesh({ geometry, shader });
app.stage.addChild(mesh);
```

---

## MeshGeometry

```ts
const geometry = new MeshGeometry({
  positions: Float32Array,   // 2 floats per vertex
  uvs: Float32Array,         // Matching UV coordinates
  indices: Uint32Array,      // 3 indices per triangle
  topology: 'triangle-list',
});

// Modify buffers directly
geometry.positions[0] = 50;
geometry.uvs[0] = 0.5;
```

---

## Built-in Mesh Types

### MeshSimple

Minimal wrapper for static or dynamic meshes:

```ts
const mesh = new MeshSimple({
  texture: Texture.from('image.png'),
  vertices: new Float32Array([0, 0, 100, 0, 100, 100, 0, 100]),
  uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
  indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
});

mesh.autoUpdate = true; // Update geometry per frame
```

### MeshRope

Bends texture along control points (trails, ribbons):

```ts
const points = [
  new Point(0, 0),
  new Point(100, 0),
  new Point(200, 50),
];

const rope = new MeshRope({
  texture: Texture.from('snake.png'),
  points,
  textureScale: 1, // > 0 repeats, 0 stretches
});

rope.autoUpdate = true; // Update each frame
```

### MeshPlane

Subdivided quad for distortion/warping:

```ts
const plane = new MeshPlane({
  texture: Texture.from('image.png'),
  verticesX: 10,
  verticesY: 10,
});

plane.autoResize = true; // Resize on texture update
```

### PerspectiveMesh

Applies perspective correction via UV transformation:

```ts
const mesh = new PerspectiveMesh({
  texture: Texture.from('image.png'),
  verticesX: 20,
  verticesY: 20,
  x0: 0, y0: 0,     // Top-left
  x1: 300, y1: 30,  // Top-right
  x2: 280, y2: 300, // Bottom-right
  x3: 20, y3: 280,  // Bottom-left
});

// Update corners
mesh.setCorners(x0, y0, x1, y1, x2, y2, x3, y3);
```

---

## NineSliceSprite

Scalable sprites that preserve corners and edges:

```ts
import { NineSliceSprite, Texture } from 'pixi.js';

const nineSlice = new NineSliceSprite({
  texture: Texture.from('button.png'),
  leftWidth: 15,
  topHeight: 15,
  rightWidth: 15,
  bottomHeight: 15,
  width: 200,
  height: 80,
});
```

### How Nine-Slice Works

```
    A                          B
  +---+----------------------+---+
C | 1 |          2           | 3 |
  +---+----------------------+---+
  |   |                      |   |
  | 4 |          5           | 6 |
  |   |                      |   |
  +---+----------------------+---+
D | 7 |          8           | 9 |
  +---+----------------------+---+

Corners (1,3,7,9): Unscaled
Edges (2,4,6,8): Stretched in one direction
Center (5): Stretched both directions
```

### Size vs Scale

```ts
// Updates geometry, not scale
nineSlice.width = 300;
nineSlice.height = 100;

// Uniform scaling
nineSlice.scale.set(2);
```

### Original Dimensions

```ts
console.log(nineSlice.originalWidth);
console.log(nineSlice.originalHeight);
```

---

## API Reference

- [Mesh](https://pixijs.download/release/docs/scene.Mesh.html)
- [MeshGeometry](https://pixijs.download/release/docs/scene.MeshGeometry.html)
- [MeshSimple](https://pixijs.download/release/docs/scene.MeshSimple.html)
- [MeshRope](https://pixijs.download/release/docs/scene.MeshRope.html)
- [MeshPlane](https://pixijs.download/release/docs/scene.MeshPlane.html)
- [PerspectiveMesh](https://pixijs.download/release/docs/scene.PerspectiveMesh.html)
- [NineSliceSprite](https://pixijs.download/release/docs/scene.NineSliceSprite.html)
