# Compressed Textures

Compressed textures reduce memory usage and GPU upload time, especially on mobile devices.

---

## Supported Formats

| Format | Extension | Description |
|--------|-----------|-------------|
| **DDS** | `.dds` | DirectDraw Surface, DXT variants (S3TC) |
| **KTX** | `.ktx` | Khronos format, ETC support |
| **KTX2** | `.ktx2` | Modern container, Basis Universal |
| **Basis** | `.basis` | Highly compressed, multi-GPU transcode |

---

## Registering Loaders

PixiJS does **not** automatically include compressed texture support. Import loaders **before** loading assets:

```ts
import 'pixi.js/dds';
import 'pixi.js/ktx';
import 'pixi.js/ktx2';
import 'pixi.js/basis';
```

> **Note**: Only import loaders for formats you use.

---

## Loading Compressed Textures

```ts
import 'pixi.js/ktx2';
import { Assets } from 'pixi.js';

await Assets.load('textures/background.ktx2');
```

PixiJS automatically handles parsing and GPU-compatible transcoding.

---

## Multi-Format Fallback

Reference multiple formats in your manifest:

```json
{
  "bundles": [
    {
      "name": "scene",
      "assets": [
        {
          "alias": "bg",
          "src": ["assets/bg.ktx2", "assets/bg.basis", "assets/bg.png"]
        }
      ]
    }
  ]
}
```

PixiJS loads the best supported format, falling back to PNG if needed.

---

## Integration with AssetPack

[AssetPack](https://pixijs.io/assetpack) automatically generates compressed texture variants:

- Converts `.png`/`.jpg` to `.basis`, `.ktx2`, `.dds`
- Same manifest workflow
- Automatic best-format selection

---

## Benefits

| Benefit | Description |
|---------|-------------|
| Reduced memory | 4-8x smaller than uncompressed |
| Faster uploads | Less data to transfer to GPU |
| Better mobile performance | Critical for mobile games |
| Streaming support | Load mipmaps progressively |

---

## Choosing Formats

| Device Target | Recommended Format |
|---------------|-------------------|
| Modern browsers | KTX2 with Basis |
| WebGL 1 | Basis (transcodes to device format) |
| Desktop focus | DDS/KTX |
| Cross-platform | Basis (best compatibility) |

---

## API Reference

- [Assets](https://pixijs.download/release/docs/assets.Assets.html)
