# Textures

Textures define visual content used by Sprites, Meshes, and other renderable objects.

---

## Texture System

| Class | Description |
|-------|-------------|
| `TextureSource` | Represents pixel source (image, canvas, video) |
| `Texture` | View into a TextureSource with metadata |

Multiple `Texture` instances can share one `TextureSource` (e.g., sprite sheets).

---

## Loading Textures

```ts
const texture = await Assets.load('myTexture.png');
const sprite = new Sprite(texture);
```

---

## Creating Textures

```ts
const mySource = new TextureSource({ resource: myImage });
const texture = new Texture({ source: mySource });
```

For dynamic textures, set `dynamic: true`:

```ts
const texture = new Texture({
  source: mySource,
  dynamic: true, // Allows frame/trim updates
});
```

---

## Texture Types

| Type | Description |
|------|-------------|
| `ImageSource` | HTMLImageElement, ImageBitmap, SVG |
| `CanvasSource` | HTMLCanvasElement, OffscreenCanvas |
| `VideoSource` | HTMLVideoElement with auto-sync |
| `BufferImageSource` | TypedArray/ArrayBuffer |
| `CompressedSource` | Compressed texture formats |

---

## Texture Properties

| Property | Description |
|----------|-------------|
| `frame` | Visible portion rectangle |
| `orig` | Original untrimmed dimensions |
| `trim` | Trimmed region |
| `uvs` | UV coordinates |
| `rotate` | GroupD8 rotation for atlases |
| `defaultAnchor` | Default anchor for sprites |
| `defaultBorders` | For 9-slice scaling |
| `source` | The TextureSource |

---

## TextureSource Properties

| Property | Description |
|----------|-------------|
| `resolution` | Affects render size vs pixel size |
| `format` | `rgba8unorm`, `bgra8unorm`, etc. |
| `alphaMode` | Alpha interpretation on upload |
| `wrapMode` | `clamp-to-edge`, `repeat`, `mirror-repeat` |
| `scaleMode` | `linear`, `nearest` |
| `autoGenerateMipmaps` | Generate mipmaps on upload |

```ts
texture.source.scaleMode = 'linear';
texture.source.wrapMode = 'repeat';
```

---

## Destroying Textures

### Via Assets

```ts
await Assets.unload('texture.png');
```

### Manual

```ts
texture.destroy();
```

---

## Unload from GPU Only

Keep in memory but free GPU resources:

```ts
texture.source.unload();
```

---

## Preparing Textures

Pre-upload textures to GPU to avoid lag:

```ts
import { PrepareSystem } from 'pixi.js';

renderer.prepare.add(texture);
await renderer.prepare.upload();
```

---

## Texture from Canvas

```ts
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d');
// Draw to canvas...

const source = new CanvasSource({ resource: canvas });
const texture = new Texture({ source });
```

---

## Texture from Video

```ts
const videoTexture = await Assets.load('video.mp4');
const sprite = new Sprite(videoTexture);

// Video textures auto-update
// Control playback via the source
videoTexture.source.resource.play();
```

---

## API Reference

- [Texture](https://pixijs.download/release/docs/rendering.Texture.html)
- [TextureSource](https://pixijs.download/release/docs/rendering.TextureSource.html)
- [RenderTexture](https://pixijs.download/release/docs/rendering.RenderTexture.html)
