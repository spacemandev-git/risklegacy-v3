# Resolver

The PixiJS asset system uses `UnresolvedAsset` and `ResolvedAsset` to support multi-format assets, conditional loading, and runtime optimization.

---

## Resolution Process

1. **UnresolvedAsset Creation**: Normalize asset definitions
2. **Source Expansion**: Expand wildcards into candidate URLs
3. **Best-Match Selection**: Choose optimal source based on platform
4. **ResolvedAsset Output**: Final URL with metadata

---

## UnresolvedAsset Structure

| Field | Type | Description |
|-------|------|-------------|
| `alias` | `string \| string[]` | Reference name(s) |
| `src` | `string \| string[]` | Path(s) with optional wildcards |
| `loadParser` | `string` (optional) | Specific parser to use |
| `data` | `any` (optional) | Extra loader options |

---

## Basic Examples

### Single Asset

```ts
await Assets.load({
  alias: 'bunny',
  src: 'images/bunny.png',
});
```

### With Explicit Parser

```ts
await Assets.load({
  alias: 'bunny',
  src: 'images/bunny.png',
  loadParser: 'loadTextures',
  data: {
    alphaMode: 'no-premultiply-alpha',
  },
});
```

---

## Wildcards for Multi-Format

```ts
await Assets.load({
  alias: 'bunny',
  src: 'images/bunny@{0.5,1,2}x.{png,webp}',
});
```

Expands to:
- `images/bunny@0.5x.png`
- `images/bunny@0.5x.webp`
- `images/bunny@1x.png`
- `images/bunny@1x.webp`
- `images/bunny@2x.png`
- `images/bunny@2x.webp`

PixiJS selects the best match based on:
- WebP support
- Device pixel ratio
- Configuration preferences

---

## Resolution Format

### Pixel Density

```ts
// Files: hero@1x.png, hero@2x.png
src: 'hero@{1,2}x.png'
```

### Image Format

```ts
// Files: background.png, background.webp
src: 'background.{png,webp}'
```

### Combined

```ts
// All combinations
src: 'sprite@{1,2}x.{png,webp,avif}'
```

---

## Manual Asset Resolution

```ts
// Check what would be loaded
const resolved = Assets.resolver.resolve('bunny');
console.log(resolved.src); // Actual URL that will load
```

---

## Configuring Preferences

```ts
await Assets.init({
  preferences: {
    resolution: window.devicePixelRatio,
    format: ['webp', 'png'], // Prefer webp, fallback to png
  },
});
```

---

## Integration with AssetPack

[AssetPack](https://pixijs.io/assetpack) generates UnresolvedAsset structures automatically using glob patterns:

```ts
// AssetPack scans directories and creates:
{
  alias: 'character',
  src: ['sprites/character.webp', 'sprites/character.png']
}
```

---

## API Reference

- [Assets](https://pixijs.download/release/docs/assets.Assets.html)
