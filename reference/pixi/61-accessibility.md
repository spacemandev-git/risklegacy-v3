# Accessibility

PixiJS includes built-in accessibility support through DOM overlays for screen readers and keyboard navigation.

> **Note**: Accessibility is opt-in to reduce bundle size.

---

## Enabling Accessibility

```ts
import 'pixi.js/accessibility';
import { Container } from 'pixi.js';

const button = new Container();
button.accessible = true;
```

---

## How It Works

PixiJS places DOM `<div>` elements over your canvas, aligned to accessible objects. These elements:
- Receive keyboard focus via `tabIndex`
- Announce content to screen readers
- Dispatch pointer events
- Use `aria-live` and `aria-label`

---

## Configuration

```ts
const app = new Application();

await app.init({
  accessibilityOptions: {
    enabledByDefault: true,
    activateOnTab: false,
    deactivateOnMouseMove: false,
    debug: true, // Show overlays
  },
});
```

### Programmatic Control

```ts
app.renderer.accessibility.setAccessibilityEnabled(true);
```

---

## Making Objects Accessible

```ts
const button = new Container();
button.accessible = true;
button.accessibleTitle = 'Play Button';
button.accessibleHint = 'Press to start the game';
button.tabIndex = 0;

app.stage.addChild(button);
```

---

## Accessible Properties

| Property | Description |
|----------|-------------|
| `accessible` | Enable accessibility |
| `accessibleTitle` | Sets screen reader title |
| `accessibleHint` | Sets aria-label |
| `accessibleText` | Alternative inner text |
| `accessibleType` | Tag name ('button', 'div', etc.) |
| `accessiblePointerEvents` | CSS pointer-events value |
| `tabIndex` | Keyboard focus order |
| `accessibleChildren` | Enable for children |

---

## Example: Accessible Button

```ts
import 'pixi.js/accessibility';
import { Container, Graphics, Text } from 'pixi.js';

const button = new Container();
button.accessible = true;
button.accessibleTitle = 'Start Game';
button.accessibleHint = 'Press Enter or click to begin';
button.tabIndex = 1;
button.accessibleType = 'button';

const bg = new Graphics().rect(0, 0, 200, 60).fill(0x3366ff);
const label = new Text({ text: 'Start', style: { fill: 'white' } });
label.x = 70;
label.y = 15;

button.addChild(bg, label);
button.eventMode = 'static';
button.on('click', startGame);

app.stage.addChild(button);
```

---

## Keyboard Navigation

With accessibility enabled, users can:
- Tab through interactive elements
- Press Enter/Space to activate
- Use arrow keys (if implemented)

---

## Debug Mode

Show accessibility overlays:

```ts
await app.init({
  accessibilityOptions: {
    debug: true,
  },
});
```

---

## API Reference

- [AccessibilitySystem](https://pixijs.download/release/docs/accessibility.AccessibilitySystem.html)
- [AccessibleOptions](https://pixijs.download/release/docs/accessibility.AccessibleOptions.html)
