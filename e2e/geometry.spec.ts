import { expect, test } from "@playwright/test";

import {
  boxDistance,
  coverCrop,
  NO_CROP,
  parseObjectPosition,
  poseBetween,
  rotateAngle,
  turnedBox,
} from "../registry/ombra/geometry";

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
    const crop = NO_CROP;

    expect(poseBetween({ x: 100, y: 100, width: 200, height: 200 }, home, crop).transform).toBe(
      "translate(0px, 0px) scale(0.5)",
    );
    expect(
      poseBetween({ x: 100, y: 100, width: 200, height: 200, angle: -4 }, home, crop).transform,
    ).toBe("translate(0px, 0px) rotate(-4deg) scale(0.5)");
  });
});

// MAR-598: the morph starts from the crop a thumbnail's `object-position` shows, not a centred one.
test.describe("cover crop at an object position", () => {
  // A 400 by 200 photo in a 100 by 100 frame is drawn 200 by 100, so half its width is cut.
  const crop = (position: string) =>
    coverCrop(
      { width: 400, height: 200 },
      { width: 100, height: 100 },
      parseObjectPosition(position),
    );

  const expectCrop = (
    actual: ReturnType<typeof coverCrop>,
    expected: ReturnType<typeof coverCrop>,
  ) => {
    for (const side of ["top", "right", "bottom", "left"] as const) {
      expect(actual[side]).toBeCloseTo(expected[side]);
    }
  };

  test("centres the crop by default and at the centre", () => {
    expectCrop(coverCrop({ width: 400, height: 200 }, { width: 100, height: 100 }), {
      top: 0,
      right: 0.25,
      bottom: 0,
      left: 0.25,
    });
    expectCrop(crop("50% 50%"), { top: 0, right: 0.25, bottom: 0, left: 0.25 });
    // A value it cannot read is centred.
    expectCrop(crop(""), { top: 0, right: 0.25, bottom: 0, left: 0.25 });
  });

  // Browsers compute `object-position` keywords to percentages: `top` is `50% 0%`.
  test("keeps the top of a tall photo at top", () => {
    // A 200 by 400 photo in a 100 by 100 frame: half its height is cut, all of it below.
    const position = parseObjectPosition("50% 0%");

    expectCrop(coverCrop({ width: 200, height: 400 }, { width: 100, height: 100 }, position), {
      top: 0,
      right: 0,
      bottom: 0.5,
      left: 0,
    });
  });

  test("cuts only the left at bottom right, 100% 100%", () => {
    expectCrop(crop("100% 100%"), { top: 0, right: 0, bottom: 0, left: 0.5 });
  });

  test("splits the cut by a percentage", () => {
    expectCrop(crop("25% 50%"), { top: 0, right: 0.375, bottom: 0, left: 0.125 });
  });

  test("moves the crop by pixel offsets, from either edge", () => {
    // The photo's left edge 20px left of the frame's: 20 of its 200 drawn pixels are cut.
    expectCrop(crop("-20px 0px"), { top: 0, right: 0.4, bottom: 0, left: 0.1 });
    // `right -20px top`: the photo's right edge 20px past the frame's.
    expectCrop(crop("calc(100% + 20px) 0%"), { top: 0, right: 0.1, bottom: 0, left: 0.4 });
    // 20px left of centred: the 50px cut each side becomes 70px and 30px.
    expectCrop(crop("calc(50% - 20px) 0%"), { top: 0, right: 0.15, bottom: 0, left: 0.35 });
    // An offset past the frame's edge leaves a gap there, as the thumbnail shows it.
    expectCrop(crop("30px 0px"), { top: 0, right: 0.65, bottom: 0, left: -0.15 });
  });

  test("puts the visible part of an off-centre crop on the target", () => {
    const home = { x: 0, y: 0, width: 400, height: 200 };
    const target = { x: 10, y: 20, width: 100, height: 100 };
    const pose = poseBetween(target, home, crop("100% 100%"));

    // Scaled by 0.5 about the photo's centre (200, 100), the visible part, x 200 to 400, sits
    // at x 200 to 300 with its centre at (250, 100). The target's centre is (60, 70).
    expect(pose.transform).toBe("translate(-190px, -30px) scale(0.5)");
    expect(pose.clipPath).toBe("inset(0% 0% 0% 50% round 12px)");
  });
});
