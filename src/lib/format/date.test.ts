import { describe, expect, it } from "vitest";

import { formatDateTime } from "./date";

describe("datas no fuso do espaço", () => {
  it("usa São Paulo por padrão", () => {
    expect(formatDateTime("2026-12-04T16:49:07Z")).toBe("04/12/2026, 13:49");
  });

  it("respeita outro fuso", () => {
    expect(formatDateTime("2026-12-04T16:49:07Z", "America/Manaus")).toBe("04/12/2026, 12:49");
  });
});
