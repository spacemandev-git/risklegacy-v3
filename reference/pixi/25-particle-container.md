# Particle Container

High-performance particle system for rendering vast numbers of lightweight visuals.

> **Note**: The Particle API is stable but **experimental** and may evolve in future versions.

---

## Basic Usage

```ts
import { ParticleContainer, Particle, Texture } from 'pixi.js';

const texture = Texture.from('bunny.png');

const container = new ParticleContainer({
  dynamicProperties: {
    position: true,   // Updated every frame (default)
    vertex: false,    // Scale and rotation
    rotation: false,
    color: false,
  },
});

for (let i = 0; i < 100000; i++) {
  const particle = new Particle({
    texture,
    x: Math.random() * 800,
    y: Math.random() * 600,
  });
  container.addParticle(particle);
}

app.stage.addChild(container);
```

---

## Why Use ParticleContainer?

- **Extreme performance**: Render 100,000+ particles with high FPS
- **Lightweight design**: Particles are more efficient than Sprites
- **Fine-grained control**: Declare which properties update per frame

---

## Dynamic vs Static Properties

### Dynamic Properties
- Uploaded to GPU **every frame**
- Use for constantly changing values (position, rotation)

### Static Properties
- Uploaded only when `update()` is called
- Use for rarely changing values

```ts
const container = new ParticleContainer({
  dynamicProperties: {
    position: true,   // Updates every frame
    rotation: true,   // Updates every frame
    vertex: false,    // Static (scale/anchor)
    color: false,     // Static (tint/alpha)
  },
});

// After modifying static properties
container.update();
```

---

## Creating Particles

```ts
const particle = new Particle({
  texture: Texture.from('spark.png'),
  x: 200,
  y: 100,
  scaleX: 0.8,
  scaleY: 0.8,
  anchorX: 0.5,
  anchorY: 0.5,
  rotation: Math.PI / 4,
  tint: 0xff0000,
  alpha: 0.5,
});

// Shorthand
const particle = new Particle(Texture.from('spark.png'));
```

### Particle Interface

```ts
interface IParticle {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  anchorX: number;
  anchorY: number;
  rotation: number;
  color: number;     // Tint
  texture: Texture;
}
```

---

## Managing Particles

Particles are stored in `particleChildren` array (not `children`):

```ts
// Add particles
container.addParticle(particle);
container.addParticleAt(particle, index);

// Remove particles
container.removeParticle(particle);
container.removeParticleAt(index);
container.removeParticles(beginIndex, endIndex);

// Direct array access (fastest)
container.particleChildren.push(particle);
```

---

## Limitations

ParticleContainer does **not** support full Container API:

| ❌ Not Available | ✅ Use Instead |
|-----------------|----------------|
| `addChild()` | `addParticle()` |
| `removeChild()` | `removeParticle()` |
| `getChildAt()` | `particleChildren[index]` |
| `setChildIndex()` | `addParticleAt()` |
| `swapChildren()` | Manual array manipulation |

---

## Bounds

ParticleContainer doesn't calculate bounds automatically (for performance). Provide a `boundsArea`:

```ts
const container = new ParticleContainer();
container.boundsArea = new Rectangle(0, 0, 800, 600);
```

---

## Example: Animated Particles

```ts
const container = new ParticleContainer({
  dynamicProperties: { position: true, rotation: true },
});

const particles = [];
for (let i = 0; i < 10000; i++) {
  const p = new Particle({
    texture,
    x: Math.random() * 800,
    y: Math.random() * 600,
  });
  p.speed = Math.random() * 2;
  p.direction = Math.random() * Math.PI * 2;
  particles.push(p);
  container.addParticle(p);
}

app.ticker.add(() => {
  for (const p of particles) {
    p.x += Math.cos(p.direction) * p.speed;
    p.y += Math.sin(p.direction) * p.speed;
    p.rotation += 0.1;
    
    // Wrap around screen
    if (p.x < 0) p.x = 800;
    if (p.x > 800) p.x = 0;
    if (p.y < 0) p.y = 600;
    if (p.y > 600) p.y = 0;
  }
});

app.stage.addChild(container);
```

---

## API Reference

- [ParticleContainer](https://pixijs.download/release/docs/scene.ParticleContainer.html)
- [Particle](https://pixijs.download/release/docs/scene.Particle.html)
