import "dotenv/config";
import express from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import cors from "cors";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { CaseInputSchema, type AutonomyMode } from "./contracts";
import { runReview } from "./workflow";

const app = express();
const db = new PrismaClient();
app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173" }));
app.use(express.json({ limit: "12mb" }));

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.get("/api/cases", async (_req, res) => {
  const cases = await db.case.findMany({ include: { uploadedDocuments: { orderBy: { uploadedAt: "desc" } } }, orderBy: { createdAt: "asc" } });
  res.json(cases.map((item) => ({ ...item, documents: JSON.parse(item.documents), riskFlags: JSON.parse(item.riskFlags) })));
});
app.post("/api/cases", async (req, res) => {
  const parsed = CaseInputSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  try {
    const created = await db.case.create({ data: { ...parsed.data, documents: JSON.stringify(parsed.data.documents), riskFlags: JSON.stringify(parsed.data.riskFlags) } });
    return res.status(201).json({ ...created, documents: parsed.data.documents, riskFlags: parsed.data.riskFlags });
  } catch {
    return res.status(409).json({ error: "Case number already exists or could not be saved." });
  }
});

// Store validated synthetic case documents locally. Only PDF, PNG and JPEG are accepted.
app.post("/api/cases/:id/documents", async (req, res) => {
  const parsed = z.object({
    fileName: z.string().min(1).max(180),
    mimeType: z.enum(["application/pdf", "image/png", "image/jpeg"]),
    contentBase64: z.string().min(1).max(11_500_000)
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Provide a PDF, PNG or JPEG file under 8 MB." });
  const item = await db.case.findUnique({ where: { id: req.params.id } });
  if (!item) return res.status(404).json({ error: "Case not found." });
  try {
    const bytes = Buffer.from(parsed.data.contentBase64, "base64");
    if (!bytes.length || bytes.length > 8 * 1024 * 1024) return res.status(413).json({ error: "File must be smaller than 8 MB." });
    const signatures: Record<string, Buffer> = {
      "application/pdf": Buffer.from("%PDF-"),
      "image/png": Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      "image/jpeg": Buffer.from([0xff, 0xd8, 0xff])
    };
    const signature = signatures[parsed.data.mimeType];
    if (!signature || !bytes.subarray(0, signature.length).equals(signature)) {
  return res.status(400).json({
    error: "File contents do not match the declared file type."
  });
}
    const uploadDir = path.resolve(process.cwd(), "uploads");
    await fs.mkdir(uploadDir, { recursive: true });
    const storedName = `${randomUUID()}${parsed.data.mimeType === "application/pdf" ? ".pdf" : parsed.data.mimeType === "image/png" ? ".png" : ".jpg"}`;
    await fs.writeFile(path.join(uploadDir, storedName), bytes, { flag: "wx" });
    const document = await db.uploadedDocument.create({ data: {
      caseId: item.id, originalName: path.basename(parsed.data.fileName), storedName,
      mimeType: parsed.data.mimeType, sizeBytes: bytes.length
    } });
    return res.status(201).json(document);
  } catch {
    return res.status(500).json({ error: "Document could not be stored." });
  }
});

app.post("/api/cases/:id/review", async (req, res) => {
  const parsed = z.object({ mode: z.enum(["HUMAN_APPROVAL_REQUIRED", "HUMAN_REVIEW_ON_EXCEPTION"]) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid autonomy mode." });
  const item = await db.case.findUnique({ where: { id: req.params.id } });
  if (!item) return res.status(404).json({ error: "Case not found." });
  const result = runReview({
    caseNumber: item.caseNumber, customerName: item.customerName, identityName: item.identityName,
    address: item.address, employer: item.employer,
    documents: JSON.parse(item.documents) as string[], riskFlags: JSON.parse(item.riskFlags) as string[]
  }, parsed.data.mode as AutonomyMode);
  const saved = await db.reviewRun.create({ data: {
    caseId: item.id, mode: parsed.data.mode, recommendation: result.recommendation,
    rationale: result.rationale, status: result.status,
    findings: JSON.stringify(result.findings), trace: JSON.stringify(result.trace)
  }});
  return res.status(201).json({ id: saved.id, ...result });
});
app.post("/api/runs/:id/decision", async (req, res) => {
  const parsed = z.object({ decision: z.enum(["APPROVE", "REJECT", "REFER"]), note: z.string().max(500).default("") }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid human decision." });
  const run = await db.reviewRun.findUnique({ where: { id: req.params.id } });
  if (!run) return res.status(404).json({ error: "Review run not found." });
  const saved = await db.humanDecision.create({ data: { runId: run.id, ...parsed.data } });
  return res.status(201).json(saved);
});
const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => console.log(`API listening on http://localhost:${port}`));
