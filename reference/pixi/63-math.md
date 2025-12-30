# Math Utilities

PixiJS includes math utilities for 2D transformations and geometry.

---

## Matrix

The `Matrix` class represents 2D affine transformations:

```
| a  c  tx |
| b  d  ty |
| 0  0  1  |
```

```ts
import { Matrix, Point } from 'pixi.js';

const matrix = new Matrix();
matrix.translate(10, 20).scale(2, 2);

const point = new Point(5, 5);
const result = matrix.apply(point); // (20, 30)
```

### Matrix Operations

```ts
matrix.translate(x, y);   // Move
matrix.scale(sx, sy);     // Scale
matrix.rotate(angle);     // Rotate (radians)
matrix.append(other);     // Combine: this = this * other
matrix.prepend(other);    // Combine: this = other * this
matrix.invert();          // Invert transformation
matrix.identity();        // Reset to identity
```

---

## Point

```ts
import { Point } from 'pixi.js';

const point = new Point(5, 10);
point.set(20, 30);
point.x = 100;
point.y = 200;

const clone = point.clone();
point.copyFrom(other);
point.copyTo(other);
point.equals(other); // boolean
```

### Shared Point

```ts
const temp = Point.shared; // Reusable, resets to (0,0)
temp.set(100, 200);
```

---

## ObservablePoint

Triggers callback when values change:

```ts
import { ObservablePoint } from 'pixi.js';

const observer = {
  _onUpdate: (point) => console.log(`Updated: ${point.x}, ${point.y}`),
};

const reactive = new ObservablePoint(observer, 1, 2);
reactive.set(3, 4); // Triggers callback
```

---

## Shapes

### Rectangle

```ts
import { Rectangle } from 'pixi.js';

const rect = new Rectangle(10, 10, 100, 50);
rect.contains(20, 20); // true
rect.width;
rect.height;
rect.x;
rect.y;
```

### Circle

```ts
import { Circle } from 'pixi.js';

const circle = new Circle(50, 50, 25);
circle.contains(50, 75); // true
```

### Ellipse

```ts
import { Ellipse } from 'pixi.js';

const ellipse = new Ellipse(0, 0, 20, 10);
ellipse.contains(5, 0); // true
```

### Polygon

```ts
import { Polygon } from 'pixi.js';

const polygon = new Polygon([0, 0, 100, 0, 100, 100, 0, 100]);
polygon.contains(50, 50); // true
```

### RoundedRectangle

```ts
import { RoundedRectangle } from 'pixi.js';

const roundRect = new RoundedRectangle(0, 0, 100, 100, 10);
roundRect.contains(10, 10); // true
```

### Triangle

```ts
import { Triangle } from 'pixi.js';

const triangle = new Triangle(0, 0, 100, 0, 50, 100);
triangle.contains(50, 50); // true
```

---

## Math Extras (Optional)

Import for additional Point and Rectangle methods:

```ts
import 'pixi.js/math-extras';
```

### Enhanced Point Methods

| Method | Description |
|--------|-------------|
| `add(other)` | Add vectors |
| `subtract(other)` | Subtract vectors |
| `multiply(other)` | Component-wise multiply |
| `multiplyScalar(n)` | Scale by scalar |
| `dot(other)` | Dot product |
| `cross(other)` | Cross product (z-component) |
| `normalize()` | Unit vector |
| `magnitude()` | Length |
| `magnitudeSquared()` | Squared length |
| `project(onto)` | Project onto vector |
| `reflect(normal)` | Reflect across normal |

### Enhanced Rectangle Methods

| Method | Description |
|--------|-------------|
| `containsRect(other)` | Contains another rect |
| `equals(other)` | Equal dimensions |
| `intersection(other)` | Overlapping area |
| `union(other)` | Encompassing rect |

---

## API Reference

- [Matrix](https://pixijs.download/release/docs/maths.Matrix.html)
- [Point](https://pixijs.download/release/docs/maths.Point.html)
- [Rectangle](https://pixijs.download/release/docs/maths.Rectangle.html)
- [Circle](https://pixijs.download/release/docs/maths.Circle.html)
- [Polygon](https://pixijs.download/release/docs/maths.Polygon.html)
