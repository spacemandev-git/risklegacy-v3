# Manifests & Bundles

Organize assets into logical groups for efficient, structured loading.

---

## What Is a Manifest?

A descriptor object defining your asset loading strategy with grouped bundles:

```ts
const manifest = {
  bundles: [
    {
      name: 'load-screen',
      assets: [
        { alias: 'background', src: 'sunset.png' },
        { alias: 'bar', src: 'load-bar.{png,webp}' },
      ],
    },
    {
      name: 'game-screen',
      assets: [
        { alias: 'character', src: 'robot.png' },
        { alias: 'enemy', src: 'bad-guy.png' },
      ],
    },
  ],
};
```

---

## Initializing with Manifest

```ts
import { Assets } from 'pixi.js';

await Assets.init({ manifest });

// Load bundles by name
const loadScreenAssets = await Assets.loadBundle('load-screen');
const gameScreenAssets = await Assets.loadBundle('game-screen');
```

### Load Individual Assets

Even with a manifest, load individual assets by alias:

```ts
await Assets.init({ manifest });
const background = await Assets.load('background');
```

---

## What Is a Bundle?

A group of assets identified by a shared name. Can be defined in manifest or dynamically.

### Dynamic Bundle Registration

```ts
import { Assets } from 'pixi.js';

Assets.addBundle('animals', [
  { alias: 'bunny', src: 'bunny.png' },
  { alias: 'chicken', src: 'chicken.png' },
  { alias: 'thumper', src: 'thumper.png' },
]);

const assets = await Assets.loadBundle('animals');
```

---

## Format Wildcards

Use wildcards for multi-format support:

```ts
{
  alias: 'hero',
  src: 'hero.{webp,png}'  // Loads best supported format
}
```

PixiJS selects based on device capabilities.

---

## Bundle Progress

```ts
await Assets.loadBundle('game-screen', (progress) => {
  console.log(`Loading: ${Math.round(progress * 100)}%`);
});
```

---

## Background Loading

Pre-load bundles while showing other content:

```ts
await Assets.init({ manifest });

// Start background loading
Assets.backgroundLoadBundle(['game-screen']);

// Load immediately needed assets
const resources = await Assets.loadBundle('load-screen');
```

---

## AssetPack Integration

Use [AssetPack](https://pixijs.io/assetpack) to auto-generate manifests:

- Scans assets folder
- Generates optimized manifests
- Organizes by directory/pattern
- Reduces manual work

---

## Example: Game Loading Screen

```ts
const manifest = {
  bundles: [
    {
      name: 'preload',
      assets: [
        { alias: 'loading-bg', src: 'loading/background.png' },
        { alias: 'loading-bar', src: 'loading/bar.png' },
      ],
    },
    {
      name: 'level1',
      assets: [
        { alias: 'tileset', src: 'levels/1/tileset.png' },
        { alias: 'enemies', src: 'levels/1/enemies.json' },
        { alias: 'music', src: 'levels/1/music.mp3' },
      ],
    },
  ],
};

await Assets.init({ manifest });

// Show loading screen immediately
const preload = await Assets.loadBundle('preload');
showLoadingScreen(preload);

// Load level in background
await Assets.loadBundle('level1', updateLoadingProgress);

// Start game
startLevel1();
```

---

## API Reference

- [Assets](https://pixijs.download/release/docs/assets.Assets.html)
