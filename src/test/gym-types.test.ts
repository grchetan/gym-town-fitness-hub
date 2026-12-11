import { describe, expect, it } from "vitest";
import {
  addDaysToDateString,
  calculateExpiryDate,
  getMemberExpiryStatus,
  normalizeIndianPhone,
} from "@/lib/gym-types";

describe("Gym subscription date & phone helpers", () => {
  it("calculates 1 month from 11 Dec to 11 Jan and reminder 1 day prior (10 Jan)", () => {
    const expiry = calculateExpiryDate("2026-12-11", 30, 1, 0);
    expect(expiry).toBe("2027-01-11");

    const reminderDate = addDaysToDateString(expiry, -1);
    expect(reminderDate).toBe("2027-01-10");

    const statusOnReminderDay = getMemberExpiryStatus(expiry, "2027-01-10");
    expect(statusOnReminderDay.status).toBe("expiring_tomorrow");
    expect(statusOnReminderDay.daysLeft).toBe(1);
  });

  it("adds bonus days cleanly on top of calendar months", () => {
    const expiry = calculateExpiryDate("2026-12-11", 30, 1, 5);
    expect(expiry).toBe("2027-01-16");
  });

  it("clamps month-end dates like 31 Jan + 1 month cleanly", () => {
    const expiry = calculateExpiryDate("2026-01-31", 30, 1, 0);
    expect(expiry).toBe("2026-02-28");
  });

  it("normalizes Indian 10-digit and +91 phone numbers", () => {
    expect(normalizeIndianPhone("9876543210")).toBe("919876543210");
    expect(normalizeIndianPhone("+91 98765 43210")).toBe("919876543210");
    expect(normalizeIndianPhone("09876543210")).toBe("919876543210");
  });
});
