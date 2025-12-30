# Background Loader

Load assets in the background while your application runs, avoiding loading screen delays.

---

## Loading Bundles in Background

```ts
const manifest = {
  bundles: [
    {
      name: 'home-screen',
      assets: [
        { alias: 'flowerTop', src: 'https://pixijs.com/assets/flowerTop.png' },
      ],
    },
    {
      name: 'game-screen',
      assets: [
        { alias: 'eggHead', src: 'https://pixijs.com/assets/eggHead.png' },
      ],
    },
  ],
};

// Initialize with manifest
await Assets.init({ manifest });

// Start background loading
Assets.backgroundLoadBundle(['game-screen']);

// Load immediately needed assets
const resources = await Assets.loadBundle('home-screen');

// When user navigates to game, assets may already be loaded
const gameAssets = await Assets.loadBundle('game-screen'); // Fast!
```

---

## Loading Individual Assets

```ts
// Start background loading
Assets.backgroundLoad({
  alias: 'flowerTop',
  src: 'https://pixijs.com/assets/flowerTop.png',
});

Assets.backgroundLoad({
  alias: 'eggHead',
  src: 'https://pixijs.com/assets/eggHead.png',
});

// When needed, they may already be cached
const texture = await Assets.load('flowerTop');
```

---

## Use Cases

| Scenario | Approach |
|----------|----------|
| Game with multiple levels | Background load next level while playing |
| Multi-screen app | Background load adjacent screens |
| Large assets | Pre-load during idle time |
| Reduce loading screens | Spread loading across app lifetime |

---

## Example: Level Preloading

```ts
async function startLevel(levelNumber) {
  // Load current level
  const assets = await Assets.loadBundle(`level-${levelNumber}`);
  
  // Start background loading next level
  if (levelNumber < maxLevels) {
    Assets.backgroundLoadBundle([`level-${levelNumber + 1}`]);
  }
  
  // Initialize level with assets
  initLevel(assets);
}
```

---

## Example: Tab-Based App

```ts
// On app start, load first tab
const homeAssets = await Assets.loadBundle('home');
showHomeTab(homeAssets);

// Background load other tabs
Assets.backgroundLoadBundle(['profile', 'settings', 'shop']);

// Tab switches are instant
function switchToProfile() {
  const profileAssets = await Assets.loadBundle('profile');
  showProfileTab(profileAssets);
}
```

---

## API Reference

- [Assets](https://pixijs.download/release/docs/assets.Assets.html)
- [BackgroundLoader](https://pixijs.download/release/docs/assets.BackgroundLoader.html)
