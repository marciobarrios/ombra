import { expect, test } from "@playwright/test";

import { boxDistance, poseBetween, rotateAngle, turnedBox } from "../registry/ombra/geometry";

// MAR-413: the morph opens from and closes onto a turned thumbnail, so it reads the turn and
// the upright box under the larger bounding rect.
test.describe("turned boxes", () => {
  test("reads the turn on the screen's plane from a computed rotate value", () => {
    expect(rotateAngle("none")).toBe(0);
    expect(rotateAngle("4deg")).toBe(4);
    expect(rotateAngle("-4deg")).toBe(-4);
    expect(rotateAngle("z 3deg")).toBe(3);
    expect(rotateAngle("0 0 1 3deg")).toBe(3);
    // A turn about another axis does not turn the box on screen.
    expect(rotateAngle("x 30deg")).toBe(0);
    expect(rotateAngle("1 1 0 30deg")).toBe(0);
  });

  test("finds the upright box inside a turned element's bounding rect", () => {
    const radians = (30 * Math.PI) / 180;
    // The bounding rect of a 200 by 100 box turned by 30 degrees.
    const width = 200 * Math.cos(radians) + 100 * Math.sin(radians);
    const height = 200 * Math.sin(radians) + 100 * Math.cos(radians);
    const rect = { x: 10, y: 20, width, height };
    const box = turnedBox(rect, 200, 100, 30);

    expect(box.width).toBeCloseTo(200);
    expect(box.height).toBeCloseTo(100);
    expect(box.x + box.width / 2).toBeCloseTo(10 + width / 2);
    expect(box.y + box.height / 2).toBeCloseTo(20 + height / 2);
    expect(box.angle).toBe(30);

    // A hover zoom grows the rect but not the layout size, and the box grows with the rect.
    const zoomed = turnedBox({ ...rect, width: width * 1.1, height: height * 1.1 }, 200, 100, 30);

    expect(zoomed.width).toBeCloseTo(220);
    expect(zoomed.height).toBeCloseTo(110);
  });

  test("a turn counts in the distance by how far it moves a corner", () => {
    const box = { x: 0, y: 0, width: 300, height: 400 };

    expect(boxDistance(box, { ...box, angle: 0 })).toBe(0);
    expect(boxDistance(box, { ...box, angle: 360 })).toBeCloseTo(0);
    // Half the diagonal, 250px, turned by 2 degrees.
    expect(boxDistance(box, { ...box, angle: 2 })).toBeCloseTo((250 * 2 * Math.PI) / 180);
  });

  test("a pose onto a turned box turns between its translate and scale", () => {
    const home = { x: 0, y: 0, width: 400, height: 400 };
    const crop = { inline: 0, block: 0 };

    expect(poseBetween({ x: 100, y: 100, width: 200, height: 200 }, home, crop).transform).toBe(
      "translate(0px, 0px) scale(0.5)",
    );
    expect(
      poseBetween({ x: 100, y: 100, width: 200, height: 200, angle: -4 }, home, crop).transform,
    ).toBe("translate(0px, 0px) rotate(-4deg) scale(0.5)");
  });
});
