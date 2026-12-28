"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.documentCompletenessAgent = documentCompletenessAgent;
exports.identityConsistencyAgent = identityConsistencyAgent;
exports.riskIndicatorAgent = riskIndicatorAgent;
exports.recommendationAgent = recommendationAgent;
function documentCompletenessAgent(input) {
    const required = ["identity", "address", "employment"];
    const missing = required.filter((item) => !input.documents.includes(item));
    return { agent: "Document Completeness Agent", status: missing.length ? "FLAG" : "PASS",
        summary: missing.length ? "Required document metadata is incomplete." : "Required document metadata is present.",
        evidence: missing.length ? [`Missing document types: ${missing.join(", ")}`] : ["Identity, address and employment metadata supplied."] };
}
function identityConsistencyAgent(input) {
    const matches = input.customerName.trim().toLowerCase() === input.identityName.trim().toLowerCase();
    return { agent: "Identity Consistency Agent", status: matches ? "PASS" : "FLAG",
        summary: matches ? "Profile and identity names match." : "Profile and identity names differ.",
        evidence: [`Profile name: ${input.customerName}`, `Identity name: ${input.identityName}`] };
}
function riskIndicatorAgent(input) {
    return { agent: "Risk Indicator Agent", status: input.riskFlags.length ? "FLAG" : "PASS",
        summary: input.riskFlags.length ? "Synthetic risk indicators require attention." : "No synthetic risk indicators were supplied.",
        evidence: input.riskFlags.length ? input.riskFlags : ["No risk flags supplied."] };
}
function recommendationAgent(findings) {
    const exceptions = findings.filter((item) => item.status !== "PASS");
    if (findings.some((item) => item.status === "ERROR")) {
        return { recommendation: "REFER", rationale: "At least one agent did not complete successfully. Manual review is required." };
    }
    if (exceptions.length) {
        return { recommendation: "REFER", rationale: `${exceptions.length} agent(s) raised findings. Refer this case for manual review.` };
    }
    return { recommendation: "APPROVE", rationale: "All specialised agents passed their checks. This is a recommendation, not an account-opening action." };
}
