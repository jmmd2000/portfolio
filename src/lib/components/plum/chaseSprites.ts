import ball from "$lib/assets/plum/ball.png";
import jump from "$lib/assets/plum/jump.png";
import pounce from "$lib/assets/plum/pounce.png";
import run from "$lib/assets/plum/run.png";
import sit from "$lib/assets/plum/sit.png";
import walk from "$lib/assets/plum/walk.png";
import type { SpriteSheet } from "./penSprites";

export type ChaseSprite = "run" | "walk" | "jump" | "pounce" | "sit";

function sheet(src: string, durations: number[]): SpriteSheet {
  return { src, frameWidth: 40, frameHeight: 32, durations };
}

/** Plum side on and facing right, for when she's out of her pen. She's mirrored to face left */
export const chaseSprites: Record<ChaseSprite, SpriteSheet> = {
  run: sheet(run, Array(8).fill(70)),
  // A paw on the ground goes back 9 pixels in 4 frames, so at her walking speed it stays where it landed
  walk: sheet(walk, Array(8).fill(50)),
  jump: sheet(jump, [140, 90, 120, 100, 180]),
  pounce: sheet(pounce, [240, 240, 90, 320]),
  // She breathes, flicks her tail, blinks slowly and turns an ear
  sit: sheet(sit, [1500, 1100, 900, 150, 170, 150, 900, 220, 620, 220, 1100, 130]),
};

/** The ball, its seam turning a little in each frame. The site picks the frame from how far it has rolled */
export const ballSheet: SpriteSheet = { src: ball, frameWidth: 8, frameHeight: 8, durations: Array(6).fill(0) };

/** How many sprite pixels the ball rolls before it shows its next frame */
export const ballPixelsPerFrame = 2;

/**
 * The size of one sprite pixel out of the pen, in CSS pixels: 0.2% of the window's width, from 3 to 6. It's always
 * a whole number, so neighbouring frames never show at the edges.
 */
export function spritePixel(windowWidth: number): number {
  return Math.round(Math.min(Math.max(windowWidth * 0.002, 3), 6));
}
