import { expect, test } from "./fixtures";

const largeBody = JSON.stringify({ action: "a".repeat(5000) });

test("endpoints open to everyone refuse a large body, also when its size isn't given", async ({ request, baseURL }) => {
  const headers = { "content-type": "application/json" };
  for (const path of ["/api/plum", "/api/plum/throws", "/api/visits", "/admin/login"]) {
    const response = await request.post(path, { headers, data: largeBody });
    expect(response.status(), path).toBe(413);
  }

  // A stream has no size, so fetch sends it in chunks
  const chunkedRequest = { method: "POST", headers, body: new Blob([largeBody]).stream(), duplex: "half" };
  expect((await fetch(`${baseURL}/api/plum`, chunkedRequest)).status).toBe(413);
});
