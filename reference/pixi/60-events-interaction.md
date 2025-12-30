# Events & Interaction

PixiJS provides a flexible, performant event system for mouse and touch input.

---

## Basic Usage

```ts
const sprite = new Sprite(texture);
sprite.eventMode = 'static';
sprite.on('pointerdown', () => {
  console.log('Clicked!');
});
```

---

## Event Modes

| Mode | Description |
|------|-------------|
| `none` | Ignores all events (including children) |
| `passive` | (default) Ignores self, children can receive events |
| `auto` | Hit tested only if parent is interactive |
| `static` | Emits events, suitable for non-moving elements |
| `dynamic` | Like static, plus synthetic events when idle |

```ts
sprite.eventMode = 'static'; // Most common for buttons
```

---

## Event Types

### Pointer Events (Recommended)

| Event | Description |
|-------|-------------|
| `pointerdown` | Pointer pressed |
| `pointerup` | Pointer released over object |
| `pointerupoutside` | Released outside object |
| `pointermove` | Pointer moves over object |
| `pointerover` | Pointer enters object |
| `pointerout` | Pointer leaves object |
| `pointerenter` | Enters (doesn't bubble) |
| `pointerleave` | Leaves (doesn't bubble) |
| `pointertap` | Quick tap |
| `globalpointermove` | Every move, regardless of hit |

### Mouse Events

| Event | Description |
|-------|-------------|
| `mousedown`, `mouseup` | Mouse button events |
| `mousemove`, `mouseover`, `mouseout` | Movement events |
| `click`, `rightclick` | Click events |
| `wheel` | Mouse wheel |
| `globalmousemove` | Global mouse movement |

### Touch Events

| Event | Description |
|-------|-------------|
| `touchstart`, `touchend` | Touch events |
| `touchmove` | Touch movement |
| `touchcancel` | Touch cancelled |
| `tap` | Quick touch |
| `globaltouchmove` | Global touch movement |

---

## Listening to Events

### Using `on()` / `off()`

```ts
const handler = (e) => console.log('clicked');
sprite.on('pointerdown', handler);
sprite.once('pointerdown', handler); // Once only
sprite.off('pointerdown', handler);
```

### DOM-style

```ts
sprite.addEventListener('click', (event) => {
  console.log('Clicked!', event.detail);
}, { once: true });
```

### Callbacks

```ts
sprite.onclick = (event) => {
  console.log('Clicked!');
};
```

---

## Hit Testing

Events use hit testing to determine which object is under the pointer:

```ts
// Skip children for hit testing
sprite.interactiveChildren = false;

// Custom hit area
sprite.hitArea = new Rectangle(0, 0, 100, 100);
```

---

## Custom Cursors

```ts
sprite.eventMode = 'static';
sprite.cursor = 'pointer';
sprite.cursor = 'url(my-cursor.png), auto';
```

### Default Cursors

```ts
// Set defaults for all interactive objects
app.renderer.events.cursorStyles.default = 'url(default.png), auto';
app.renderer.events.cursorStyles.hover = 'url(hover.png), auto';

sprite.cursor = 'hover'; // Uses custom 'hover' cursor
```

---

## Checking Interactivity

```ts
if (sprite.isInteractive()) {
  // true if eventMode is static or dynamic
}
```

---

## Global Events

For events regardless of hit object:

```ts
sprite.eventMode = 'static';
sprite.on('globalpointermove', (event) => {
  console.log('Pointer moved anywhere!', event);
});
```

---

## Performance Tips

| Tip | Reason |
|-----|--------|
| `interactiveChildren = false` | Skips crawling children |
| Set `hitArea` | Avoids bounds calculation |
| Use `static` for non-moving | Avoid synthetic events |
| Remove unused listeners | Prevent memory leaks |

---

## Example: Button

```ts
const button = new Sprite(texture);
button.eventMode = 'static';
button.cursor = 'pointer';

button.on('pointerover', () => {
  button.tint = 0xffff00; // Highlight
});

button.on('pointerout', () => {
  button.tint = 0xffffff; // Normal
});

button.on('pointerdown', () => {
  button.scale.set(0.95); // Pressed
});

button.on('pointerup', () => {
  button.scale.set(1); // Released
  console.log('Button clicked!');
});
```

---

## API Reference

- [EventSystem](https://pixijs.download/release/docs/events.EventSystem.html)
- [FederatedPointerEvent](https://pixijs.download/release/docs/events.FederatedPointerEvent.html)
