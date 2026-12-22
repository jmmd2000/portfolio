import { describe, expect, it } from "vitest";
import { isHTTPSAddress } from "./httpsURL";

describe("isHTTPSAddress", () => {
  it("accepts a full https address", () => {
    expect(isHTTPSAddress("https://example.com")).toBe(true);
    expect(isHTTPSAddress("HTTPS://example.com/page?query=1#part")).toBe(true);
  });

  it("refuses an address with the wrong number of slashes", () => {
    expect(isHTTPSAddress("https:example.com")).toBe(false);
    expect(isHTTPSAddress("https:/example.com")).toBe(false);
    expect(isHTTPSAddress("https:///example.com")).toBe(false);
    expect(isHTTPSAddress("https:\\\\example.com")).toBe(false);
  });

  it("refuses an address with no host", () => {
    expect(isHTTPSAddress("https://")).toBe(false);
  });
});
