import { expect, it } from "vitest";
import { groupThousands, moneyDigits } from "./money";

it("reads Indonesian thousands dots as thousands", () => {
  expect(moneyDigits("18.000")).toBe("18000");
  expect(moneyDigits("Rp 1.250.000")).toBe("1250000");
  expect(moneyDigits("007")).toBe("7");
  expect(moneyDigits("0")).toBe("0");
  expect(moneyDigits("")).toBe("");
  expect(moneyDigits("-5.000")).toBe("5000");
  expect(groupThousands("1250000")).toBe("1.250.000");
  expect(groupThousands("-5000")).toBe("-5.000");
});

it("keeps a minus sign only where a price difference allows it", () => {
  expect(moneyDigits("-2.000", true)).toBe("-2000");
  expect(moneyDigits("-", true)).toBe("-");
  expect(moneyDigits("0-", true)).toBe("-");
});
