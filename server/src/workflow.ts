import { z } from "zod";
import { documentCompletenessAgent, identityConsistencyAgent, riskIndicatorAgent, recommendationAgent } from "./agents";
import type { AgentName, AutonomyMode, CaseInput, Finding, ReviewResult, TraceEntry } from "./contracts";

const FindingSchema = z.object({
  agent: z.enum(["Document Completeness Agent", "Identity Consistency Agent", "Risk Indicator Agent"]),
  status: z.enum(["PASS", "FLAG", "ERROR"]), summary: z.string(), evidence: z.array(z.string())
});
type Agent = { name: AgentName; execute: (input: CaseInput) => Finding };

const agentTeam: Agent[] = [
  { name: "Document Completeness Agent", execute: documentCompletenessAgent },
  { name: "Identity Consistency Agent", execute: identityConsistencyAgent },
  { name: "Risk Indicator Agent", execute: riskIndicatorAgent }
];

export function runReview(input: CaseInput, mode: AutonomyMode): ReviewResult {
  const findings: Finding[] = [];
  const trace: TraceEntry[] = [];
  let stoppedForFailure = false;

  for (const agent of agentTeam) {
    trace.push({ step: agent.name, status: "STARTED", detail: "Supervisor handed over validated case data." });
    let accepted: Finding | undefined;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const candidate: unknown = agent.execute(input);
        const parsed = FindingSchema.safeParse(candidate);
        if (!parsed.success) throw new Error("Agent output did not match the finding contract.");
        accepted = parsed.data;
        break;
      } catch (error) {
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

  const decision = recommendationAgent(findings);
  if (stoppedForFailure) decision.recommendation = "REFER";
  const status = mode === "HUMAN_APPROVAL_REQUIRED" ? "AWAITING_HUMAN"
    : decision.recommendation === "APPROVE" && !stoppedForFailure ? "SYSTEM_APPROVED" : "MANUAL_REVIEW";
  trace.push({ step: "Recommendation Agent", status: "COMPLETED", detail: decision.rationale });
  trace.push({ step: "Supervisor", status: "COMPLETED", detail: `Workflow ended with ${decision.recommendation}; state is ${status}.` });
  return { ...decision, findings, trace, status };
}
