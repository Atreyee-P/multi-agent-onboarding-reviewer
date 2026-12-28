"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const workflow_1 = require("./workflow");
const cleanCase = {
    caseNumber: "SYN-TEST-01", customerName: "Riya Sen", identityName: "Riya Sen",
    address: "1 Sample Street, Kolkata", employer: "Sample Analytics Ltd",
    documents: ["identity", "address", "employment"], riskFlags: []
};
(0, vitest_1.describe)("multi-agent onboarding workflow", () => {
    (0, vitest_1.it)("runs three agents and waits for a human in approval-required mode", () => {
        const result = (0, workflow_1.runReview)(cleanCase, "HUMAN_APPROVAL_REQUIRED");
        (0, vitest_1.expect)(result.findings).toHaveLength(3);
        (0, vitest_1.expect)(result.recommendation).toBe("APPROVE");
        (0, vitest_1.expect)(result.status).toBe("AWAITING_HUMAN");
        (0, vitest_1.expect)(result.trace.length).toBeGreaterThan(3);
    });
    (0, vitest_1.it)("refers cases with missing documents in exception mode", () => {
        const result = (0, workflow_1.runReview)({ ...cleanCase, documents: ["identity"] }, "HUMAN_REVIEW_ON_EXCEPTION");
        (0, vitest_1.expect)(result.recommendation).toBe("REFER");
        (0, vitest_1.expect)(result.status).toBe("MANUAL_REVIEW");
    });
});
