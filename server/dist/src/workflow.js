"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runReview = runReview;
const zod_1 = require("zod");
const agents_1 = require("./agents");
const FindingSchema = zod_1.z.object({
    agent: zod_1.z.enum(["Document Completeness Agent", "Identity Consistency Agent", "Risk Indicator Agent"]),
    status: zod_1.z.enum(["PASS", "FLAG", "ERROR"]), summary: zod_1.z.string(), evidence: zod_1.z.array(zod_1.z.string())
});
const agentTeam = [
    { name: "Document Completeness Agent", execute: agents_1.documentCompletenessAgent },
    { name: "Identity Consistency Agent", execute: agents_1.identityConsistencyAgent },
    { name: "Risk Indicator Agent", execute: agents_1.riskIndicatorAgent }
];
function runReview(input, mode) {
    const findings = [];
    const trace = [];
    let stoppedForFailure = false;
    for (const agent of agentTeam) {
        trace.push({ step: agent.name, status: "STARTED", detail: "Supervisor handed over validated case data." });
        let accepted;
        for (let attempt = 1; attempt <= 2; attempt++) {
            try {
                const candidate = agent.execute(input);
                const parsed = FindingSchema.safeParse(candidate);
                if (!parsed.success)
                    throw new Error("Agent output did not match the finding contract.");
                accepted = parsed.data;
                break;
            }
            catch (error) {
                trace.push({ step: agent.name, status: "RETRY", detail: `Attempt ${attempt} failed: ${error instanceof Error ? error.message : "Unknown error"}` });
            }
        }
        if (!accepted) {
            stoppedForFailure = true;
            findings.push({ agent: agent.name, status: "ERROR", summary: "Agent failed or returned incomplete output after retry.", evidence: [] });
            trace.push({ step: agent.name, status: "STOPPED", detail: "Supervisor stopped automated processing and escalated the case." });
            break;
        }
        findings.push(accepted);
        trace.push({ step: agent.name, status: "COMPLETED", detail: accepted.summary });
    }
    const decision = (0, agents_1.recommendationAgent)(findings);
    if (stoppedForFailure)
        decision.recommendation = "REFER";
    const status = mode === "HUMAN_APPROVAL_REQUIRED" ? "AWAITING_HUMAN"
        : decision.recommendation === "APPROVE" && !stoppedForFailure ? "SYSTEM_APPROVED" : "MANUAL_REVIEW";
    trace.push({ step: "Recommendation Agent", status: "COMPLETED", detail: decision.rationale });
    trace.push({ step: "Supervisor", status: "COMPLETED", detail: `Workflow ended with ${decision.recommendation}; state is ${status}.` });
    return { ...decision, findings, trace, status };
}
