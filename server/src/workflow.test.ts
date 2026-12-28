import { describe, expect, it } from "vitest";
import { runReview } from "./workflow";
import type { CaseInput } from "./contracts";

const cleanCase: CaseInput = {
  caseNumber: "SYN-TEST-01", customerName: "Riya Sen", identityName: "Riya Sen",
  address: "1 Sample Street, Kolkata", employer: "Sample Analytics Ltd",
  documents: ["identity", "address", "employment"], riskFlags: []
};
describe("multi-agent onboarding workflow", () => {
  it("runs three agents and waits for a human in approval-required mode", () => {
    const result = runReview(cleanCase, "HUMAN_APPROVAL_REQUIRED");
    expect(result.findings).toHaveLength(3);
    expect(result.recommendation).toBe("APPROVE");
    expect(result.status).toBe("AWAITING_HUMAN");
    expect(result.trace.length).toBeGreaterThan(3);
  });
  it("refers cases with missing documents in exception mode", () => {
    const result = runReview({ ...cleanCase, documents: ["identity"] }, "HUMAN_REVIEW_ON_EXCEPTION");
    expect(result.recommendation).toBe("REFER");
    expect(result.status).toBe("MANUAL_REVIEW");
  });
});
