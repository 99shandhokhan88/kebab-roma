import { describe, expect, it } from "vitest";
import { isLateNight, isOpenNow, nextChange, openState, romeWallClock, weeklySchedule } from "@/lib/opening-hours";

// mercoledì 10 dicembre 2026 (inverno: Roma = UTC+1)
const at = (romeTime: string) => new Date(`2026-12-10T${romeTime}:00+01:00`);

describe("ora di Roma indipendente dal fuso del server", () => {
  it("romeWallClock riporta l'ora locale di Roma", () => {
    const d = romeWallClock(new Date("2026-12-10T23:30:00Z"));
    expect([d.getDate(), d.getHours(), d.getMinutes()]).toEqual([11, 0, 30]);
    const summer = romeWallClock(new Date("2026-07-10T22:30:00Z")); // UTC+2
    expect([summer.getDate(), summer.getHours()]).toEqual([11, 0]);
  });
});

describe("aperto ora", () => {
  it("orario semplice", () => {
    expect(isOpenNow("Mo-Su 11:00-23:00", at("12:00"))).toBe(true);
    expect(isOpenNow("Mo-Su 11:00-23:00", at("23:30"))).toBe(false);
  });

  it("orario che passa la mezzanotte", () => {
    expect(isOpenNow("Mo-Su 11:00-03:00", at("01:30"))).toBe(true);
    expect(isOpenNow("Mo-Su 11:00-03:00", at("04:00"))).toBe(false);
  });

  it("pausa pranzo", () => {
    const hours = "Mo-Sa 11:30-15:00,18:00-23:30";
    expect(isOpenNow(hours, at("16:00"))).toBe(false);
    expect(isOpenNow(hours, at("19:00"))).toBe(true);
  });

  it("orari mancanti o non validi = sconosciuto, mai 'aperto'", () => {
    expect(openState(null, at("12:00"))).toBe("unknown");
    expect(openState("quando ci va", at("12:00"))).toBe("unknown");
    expect(isOpenNow(null, at("12:00"))).toBe(false);
  });
});

describe("notturno (aperto tra le 02:00 e le 05:00)", () => {
  it.each([
    ["Mo-Su 11:00-03:00", true],
    ["Mo-Th 11:00-24:00; Fr-Sa 11:00-05:00; Su 12:00-24:00", true],
    ["Mo-Su 00:00-24:00", true],
    ["Tu-Su 17:00-02:30", true],
    ["Mo-Su 11:00-01:30", false],
    ["Mo-Su 11:00-24:00", false],
    ["Mo-Sa 11:30-15:00,18:00-23:30", false],
    [null, false],
  ])("%s → %s", (hours, expected) => {
    expect(isLateNight(hours)).toBe(expected);
  });
});

describe("prossimo cambio", () => {
  it("dice quando chiude", () => {
    expect(nextChange("Mo-Su 11:00-03:00", at("22:00"))).toEqual({ open: true, at: "03:00" });
    expect(nextChange("Mo-Su 11:00-03:00", at("05:00"))).toEqual({ open: false, at: "11:00" });
  });
});

describe("orario settimanale", () => {
  it("unisce gli orari che passano la mezzanotte", () => {
    const week = weeklySchedule("Mo-Th 11:00-24:00; Fr-Sa 11:00-05:00; Su 12:00-24:00")!;
    expect(week[0]!.intervals).toEqual([{ from: "11:00", to: "00:00" }]);
    expect(week[4]!.intervals).toEqual([{ from: "11:00", to: "05:00" }]);
  });

  it("pausa pranzo e giorni di chiusura", () => {
    const week = weeklySchedule("Tu-Sa 11:30-15:00,18:00-23:30")!;
    expect(week[0]!.intervals).toEqual([]);
    expect(week[1]!.intervals).toEqual([
      { from: "11:30", to: "15:00" },
      { from: "18:00", to: "23:30" },
    ]);
  });

  it("aperto 24 ore", () => {
    expect(weeklySchedule("Mo-Su 00:00-24:00")![2]!.allDay).toBe(true);
  });

  it("senza orari → null", () => {
    expect(weeklySchedule(null)).toBeNull();
  });
});
