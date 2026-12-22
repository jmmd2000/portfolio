import { describe, expect, it } from "vitest";
import { ballRadius, isResting, stepSeconds, type Playground } from "./ballPhysics";
import { chaseSprites, spritePixel } from "./chaseSprites";
import { callBack, letOut, stepChase, type Chase } from "./plumChase";

const playground = { width: 1200, height: 700, pixel: 4 };
const floor = playground.height - ballRadius(playground);

/** Every window width from a small phone to a wide screen, 10px apart */
const windows: Playground[] = Array.from({ length: 225 }, (_, index) => {
  const width = 320 + index * 10;
  return { width, height: 700, pixel: spritePixel(width) };
});

function runFor(chase: Chase, seconds: number, within: Playground = playground): Chase {
  let moved = chase;
  for (let step = 0; step < Math.round(seconds / stepSeconds); step++) moved = stepChase(moved, within);
  return moved;
}

/** Whether she's sitting right beside the still ball, close enough for her sprite to overlap it, and stays there */
function hasSettled(chase: Chase, within: Playground): boolean {
  const later = runFor(chase, 1, within);
  const touching = Math.abs(chase.ball.x - chase.plum.x) < (chaseSprites.sit.frameWidth / 2) * within.pixel;
  return chase.plum.phase === "sitting" && later.plum.phase === "sitting" && isResting(chase.ball, within) && touching;
}

describe("letOut", () => {
  it("jumps out under the pen, with the ball lying on the bottom towards the middle of the window", () => {
    const chase = letOut(200, playground);

    expect(chase.plum).toMatchObject({ phase: "jumpingOut", x: 200, facing: "right" });
    expect(chase.ball.x).toBeGreaterThan(200);
    expect(chase.ball.y).toBe(floor);
  });

  it("keeps her inside the window when the pen is off to one side", () => {
    expect(letOut(-500, playground).plum.x).toBeGreaterThan(0);
  });

  it("starts the ball inside the window, and she reaches it, at any width and wherever her pen is", () => {
    const failures = windows.flatMap(within =>
      [0, 0.25, 0.5, 0.75, 1].flatMap(share => {
        const chase = letOut(within.width * share, within);
        const inside = chase.ball.x >= ballRadius(within) && chase.ball.x <= within.width - ballRadius(within);
        return inside && hasSettled(runFor(chase, 6, within), within) ? [] : [{ width: within.width, share }];
      })
    );

    expect(failures).toEqual([]);
  });
});

describe("stepChase", () => {
  it("runs to the ball after jumping out, pounces on it, then sits by it", () => {
    const chase = letOut(200, playground);

    expect(runFor(chase, 0.7).plum.phase).toBe("running");
    const caught = runFor(chase, 3);

    expect(caught.plum.phase).toBe("sitting");
    expect(Math.abs(caught.ball.x - caught.plum.x)).toBeLessThanOrEqual(14 * playground.pixel);
  });

  it("chases the ball again when it's thrown, facing the way she runs", () => {
    const sitting = runFor(letOut(200, playground), 3);

    const thrown = runFor({ ...sitting, ball: { ...sitting.ball, velocityX: -1500, velocityY: -800 } }, 0.2);

    expect(thrown.plum.phase).toBe("running");
    expect(thrown.plum.facing).toBe("left");
  });

  it("stops the ball the moment she pounces on it", () => {
    const chase = letOut(200, playground);
    let before: Chase = { ...chase, ball: { ...chase.ball, x: 1100, velocityX: -900 } };
    let after = stepChase(before, playground);
    while (after.plum.phase !== "pouncing") {
      before = after;
      after = stepChase(before, playground);
    }

    expect(before.ball.velocityX).not.toBe(0);
    expect(after.ball.velocityX).toBe(0);
  });

  it("reaches a ball lying anywhere along the bottom, at any width", () => {
    const failures = windows.flatMap(within => {
      const radius = ballRadius(within);
      const start = letOut(within.width / 2, within);
      return Array.from({ length: 21 }, (_, index) => radius + ((within.width - 2 * radius) * index) / 20).flatMap(x => {
        const chase = { ...start, ball: { x, y: within.height - radius, velocityX: 0, velocityY: 0 } };
        return hasSettled(runFor(chase, 6, within), within) ? [] : [{ width: within.width, x }];
      });
    });

    expect(failures).toEqual([]);
  });

  it("reaches a thrown ball wherever it stops, at any width", () => {
    const failures = windows.flatMap(within => {
      const sitting = runFor(letOut(within.width / 2, within), 6, within);
      return [-2600, -1300, -400, 400, 1300, 2600].flatMap(velocityX => {
        const thrown = { ...sitting, ball: { x: within.width / 2, y: 300, velocityX, velocityY: -500 } };
        return hasSettled(runFor(thrown, 12, within), within) ? [] : [{ width: within.width, velocityX }];
      });
    });

    expect(failures).toEqual([]);
  });

  it("sits and waits while the visitor holds the ball", () => {
    const running = runFor(letOut(200, playground), 0.8);

    const waiting = runFor({ ...running, ballHeld: true, ball: { x: 1000, y: 100, velocityX: 0, velocityY: 0 } }, 1);

    expect(waiting.plum.phase).toBe("sitting");
    expect(waiting.ball).toEqual({ x: 1000, y: 100, velocityX: 0, velocityY: 0 });
  });
});

describe("in a window that gets narrower", () => {
  const narrow = { ...playground, width: 600 };

  it("keeps her inside the window, even beside a ball she'd have no reason to run to", () => {
    const sitting = runFor(letOut(200, playground), 3);
    const beyondTheSide = { ...sitting, plum: { ...sitting.plum, x: 660 }, ball: { ...sitting.ball, x: 590 } };

    expect(runFor(beyondTheSide, 1, narrow).plum.x).toBeLessThan(narrow.width);
  });

  it("still gets her home when her pen's old place is outside it", () => {
    const walking = callBack(runFor(letOut(200, playground), 3), 1100, playground);

    expect(runFor(walking, 10, narrow).plum.phase).toBe("home");
  });
});

describe("callBack", () => {
  it("walks her back under the pen, where she jumps in and is home", () => {
    const sitting = runFor(letOut(200, playground), 3);

    const walking = runFor(callBack(sitting, 900, playground), 0.5);
    expect(walking.plum).toMatchObject({ phase: "walkingBack", facing: "right" });

    const home = runFor(walking, 6);
    expect(home.plum).toMatchObject({ phase: "home", x: 900 });
  });
});
