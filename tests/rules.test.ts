import { describe, expect, it } from "vitest";
import { freshAddress, LEVELS } from "../src/lib/levels";
import { addressReuse, amountMatch, timingWindow } from "../src/lib/rules";
import { play, shield, unshield, wait } from "./helpers";

const level = LEVELS[0]; // tolerance ±3, window 3, fees 1, budget 100, 10 ticks
const fresh1 = freshAddress(1);
const fresh2 = freshAddress(2);

describe("ADDRESS_REUSE", () => {
  it("fires when a withdrawal pays the address that funded a deposit", () => {
    const r = addressReuse(play([shield(50), wait(5), unshield(20, level.sourceAddress)], level));
    expect(r?.points).toBe(40);
    expect(r?.txIds).toEqual(["tx-1", "tx-3"]);
    expect(r?.links).toHaveLength(1);
    expect(r?.links[0]).toMatchObject({ from: "tx-1", to: "tx-3" });
    expect(r?.evidence[0]).toContain(level.sourceAddress);
  });

  it("fires when two withdrawals pay the same address", () => {
    const r = addressReuse(play([shield(90), unshield(30, fresh1), unshield(30, fresh1)], level));
    expect(r?.txIds).toEqual(["tx-2", "tx-3"]);
    expect(r?.evidence[0]).toContain("clusters");
  });

  it("stays silent with one fresh address per withdrawal", () => {
    expect(addressReuse(play([shield(90), unshield(30, fresh1), unshield(30, fresh2)], level))).toBeNull();
  });
});

describe("AMOUNT_MATCH", () => {
  // Two deposits so an exact-amount withdrawal (amount + fee) is affordable.
  it("fires on an exact match", () => {
    const r = amountMatch(play([shield(60), shield(30), unshield(60, fresh1)], level), level);
    expect(r?.points).toBe(35);
    expect(r?.txIds).toEqual(["tx-1", "tx-3"]);
    expect(r?.evidence[0]).toContain("exactly");
  });

  it("fires on a near-exact match at the tolerance edge (diff = 3)", () => {
    const r = amountMatch(play([shield(60), shield(30), unshield(57, fresh1)], level), level);
    expect(r?.evidence[0]).toContain("within 3");
  });

  it("stays silent just outside the tolerance (diff = 4)", () => {
    expect(amountMatch(play([shield(60), shield(30), unshield(56, fresh1)], level), level)).toBeNull();
  });

  it("ignores deposits made after the withdrawal", () => {
    expect(amountMatch(play([shield(50), unshield(20, fresh1), shield(20)], level), level)).toBeNull();
  });
});

describe("TIMING_WINDOW", () => {
  it("fires when the gap equals the window (inclusive)", () => {
    const r = timingWindow(play([shield(50), wait(2), unshield(20, fresh1)], level), level); // gap 3
    expect(r?.points).toBe(25);
    expect(r?.txIds).toEqual(["tx-1", "tx-3"]);
    expect(r?.evidence[0]).toContain("3 ticks");
  });

  it("stays silent one tick past the window", () => {
    expect(timingWindow(play([shield(50), wait(3), unshield(20, fresh1)], level), level)).toBeNull(); // gap 4
  });

  it("links every deposit inside the window", () => {
    const r = timingWindow(play([shield(40), shield(40), unshield(20, fresh1)], level), level);
    expect(r?.links.map((l) => l.from)).toEqual(["tx-1", "tx-2"]);
  });
});
