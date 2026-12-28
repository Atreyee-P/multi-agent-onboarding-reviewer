import { z } from "zod";

export const CaseInputSchema = z.object({
  caseNumber: z.string().min(3), customerName: z.string().min(2),
  identityName: z.string().min(2), address: z.string().min(2),
  employer: z.string().min(2), documents: z.array(z.string()),
  riskFlags: z.array(z.string())
});
export type CaseInput = z.infer<typeof CaseInputSchema>;
export type AgentName = "Document Completeness Agent" | "Identity Consistency Agent" | "Risk Indicator Agent";
export type Finding = { agent: AgentName; status: "PASS" | "FLAG" | "ERROR"; summary: string; evidence: string[] };
export type Recommendation = "APPROVE" | "REJECT" | "REFER";
export type AutonomyMode = "HUMAN_APPROVAL_REQUIRED" | "HUMAN_REVIEW_ON_EXCEPTION";
export type TraceEntry = { step: string; status: "STARTED" | "COMPLETED" | "RETRY" | "STOPPED"; detail: string };
export type ReviewResult = {
  recommendation: Recommendation; rationale: string; findings: Finding[];
  trace: TraceEntry[]; status: "AWAITING_HUMAN" | "SYSTEM_APPROVED" | "MANUAL_REVIEW";
};
