# Assets

The `Assets` singleton streamlines resource loading in PixiJS with Promise-based, cache-aware asset management.

---

## Basic Usage

```ts
import { Assets, Sprite } from 'pixi.js';

const texture = await Assets.load('path/to/hero.png');
const sprite = new Sprite(texture);
```

---

## Key Capabilities

- **Asynchronous loading** via Promises/async-await
- **Caching** prevents redundant network requests
- **Built-in support** for common formats
- **Custom parsers** and **resolvers**
- **Background loading** and **smart fallbacks**

---

## Supported File Types

| Type | Extensions | Loader |
|------|------------|--------|
| Textures | `.png`, `.jpg`, `.gif`, `.webp`, `.avif`, `.svg` | `loadTextures`, `loadSvg` |
| Video | `.mp4`, `.m4v`, `.webm`, `.ogg`, `.mov` | `loadVideoTextures` |
| Sprite Sheets | `.json` | `spritesheetAsset` |
| Bitmap Fonts | `.fnt`, `.xml`, `.txt` | `loadBitmapFont` |
| Web Fonts | `.ttf`, `.otf`, `.woff`, `.woff2` | `loadWebFont` |
| JSON | `.json` | `loadJson` |
| Text | `.txt` | `loadTxt` |
| Compressed | `.basis`, `.dds`, `.ktx`, `.ktx2` | Requires import |

---

## Loading Assets

```ts
// Single asset
const texture = await Assets.load('path/to/bunny.png');

// Multiple assets
const textures = await Assets.load(['bunny.png', 'cat.png']);
const bunny = new Sprite(textures['bunny.png']);
```

### Repeated Loads Are Cached

```ts
const p1 = await Assets.load('bunny.png');
const p2 = await Assets.load('bunny.png');
console.log(p1 === p2); // true
```

---

## Asset Aliases

```ts
await Assets.load({ alias: 'bunny', src: 'path/to/bunny.png' });
const texture = Assets.get('bunny');
```

---

## Retrieving Loaded Assets

```ts
await Assets.load('bunny.png');
const texture = Assets.get('bunny.png');
```

---

## Unloading Assets

```ts
await Assets.load('bunny.png');
// ... use the asset ...
await Assets.unload('bunny.png'); // Removes from cache, frees memory
```

---

## Initialization Options

```ts
await Assets.init({
  basePath: 'https://cdn.example.com/assets/',
  defaultSearchParams: 'v=1.0',
  skipDetections: false,
  manifest: manifestObject,
  preferences: { /* loader preferences */ },
});
```

| Option | Description |
|--------|-------------|
| `basePath` | Prefix for all relative paths |
| `defaultSearchParams` | URL parameters for all assets |
| `skipDetections` | Skip format detection |
| `manifest` | Asset bundle manifest |
| `preferences` | Loader-specific options |

---

## Progress Tracking

```ts
Assets.load('large-file.png', (progress) => {
  console.log(`Loading: ${progress * 100}%`);
});
```

---

## Adding Custom Assets

```ts
Assets.add({ alias: 'myTexture', src: 'texture.png' });
Assets.add([
  { alias: 'texture1', src: 'tex1.png' },
  { alias: 'texture2', src: 'tex2.png' },
]);
```

---

## Related Topics

- [41-manifest-bundles.md](./41-manifest-bundles.md) - Organize assets in bundles
- [42-resolver.md](./42-resolver.md) - Asset resolution and format selection
- [43-background-loader.md](./43-background-loader.md) - Background loading
- [44-compressed-textures.md](./44-compressed-textures.md) - Compressed formats
- [45-svgs.md](./45-svgs.md) - SVG loading options

---

## API Reference

- [Assets](https://pixijs.download/release/docs/assets.Assets.html)
