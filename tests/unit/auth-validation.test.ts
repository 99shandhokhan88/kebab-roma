import { describe, expect, it } from "vitest";
import { emailLoginSchema, safeNextPath } from "@/lib/validation/auth";

describe("safeNextPath (niente open redirect)", () => {
  it.each([
    ["/account", "/account"],
    ["/kebabbari/spiedo-d-oro?tab=1", "/kebabbari/spiedo-d-oro?tab=1"],
    ["//evil.example.com", "/"],
    ["/\\evil.example.com", "/"],
    ["https://evil.example.com", "/"],
    ["account", "/"],
    ["/auth/callback", "/"],
    ["/a\r\nSet-Cookie: x", "/"],
    [undefined, "/"],
    [42, "/"],
  ])("%s → %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });
});

describe("emailLoginSchema", () => {
  it("normalizza l'email e il percorso", () => {
    const r = emailLoginSchema.parse({ email: "  Mario@Esempio.IT ", next: "//x" });
    expect(r).toEqual({ email: "mario@esempio.it", next: "/" });
  });

  it("rifiuta email non valide", () => {
    expect(emailLoginSchema.safeParse({ email: "non-una-email" }).success).toBe(false);
  });
});
