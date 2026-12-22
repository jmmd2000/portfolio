import postgres from "postgres";
import type { Page } from "@playwright/test";
import { e2eEnvironment } from "./environment";

interface PlumSetup {
  food: number;
  happiness: number;
  energy: number;
  /** She sleeps at night and when tired. Unless a test says otherwise, she's kept awake, whatever time it runs */
  asleep?: boolean;
}

export async function setPlum({ food, happiness, energy, asleep = false }: PlumSetup): Promise<void> {
  const client = postgres(e2eEnvironment.DATABASE_URL_TEST_E2E, { max: 1, onnotice: () => {} });
  const awakeUntil = asleep ? null : new Date(Date.now() + 24 * 60 * 60 * 1000);
  try {
    await client`insert into plum (id, food, happiness, energy, awake_until) values (1, ${food}, ${happiness}, ${energy}, ${awakeUntil})
      on conflict (id) do update set food = excluded.food, happiness = excluded.happiness, energy = excluded.energy, awake_until = excluded.awake_until`;
  } finally {
    await client.end();
  }
}

/** Drags the ball up and lets go at speed */
export async function throwBall(page: Page): Promise<void> {
  const ball = await page.locator(".plum-ball").boundingBox();
  if (!ball) throw new Error("The ball isn't on the page");
  const start = { x: ball.x + ball.width / 2, y: ball.y + ball.height / 2 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  // Small waits between moves, so the pointer has a speed when it lets go
  for (let step = 1; step <= 4; step++) {
    await page.mouse.move(start.x - 60 * step, start.y - 50 * step);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
}
