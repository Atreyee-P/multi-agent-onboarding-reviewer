"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const promises_1 = __importDefault(require("node:fs/promises"));
const node_path_1 = __importDefault(require("node:path"));
const node_crypto_1 = require("node:crypto");
const cors_1 = __importDefault(require("cors"));
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const contracts_1 = require("./contracts");
const workflow_1 = require("./workflow");
const app = (0, express_1.default)();
const db = new client_1.PrismaClient();
app.use((0, cors_1.default)({ origin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173" }));
app.use(express_1.default.json({ limit: "12mb" }));
app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.get("/api/cases", async (_req, res) => {
    const cases = await db.case.findMany({ include: { uploadedDocuments: { orderBy: { uploadedAt: "desc" } } }, orderBy: { createdAt: "asc" } });
    res.json(cases.map((item) => ({ ...item, documents: JSON.parse(item.documents), riskFlags: JSON.parse(item.riskFlags) })));
});
app.post("/api/cases", async (req, res) => {
    const parsed = contracts_1.CaseInputSchema.safeParse(req.body);
    if (!parsed.success)
        return res.status(400).json({ error: parsed.error.flatten() });
    try {
        const created = await db.case.create({ data: { ...parsed.data, documents: JSON.stringify(parsed.data.documents), riskFlags: JSON.stringify(parsed.data.riskFlags) } });
        return res.status(201).json({ ...created, documents: parsed.data.documents, riskFlags: parsed.data.riskFlags });
    }
    catch {
        return res.status(409).json({ error: "Case number already exists or could not be saved." });
    }
});
// Store validated synthetic case documents locally. Only PDF, PNG and JPEG are accepted.
app.post("/api/cases/:id/documents", async (req, res) => {
    const parsed = zod_1.z.object({
        fileName: zod_1.z.string().min(1).max(180),
        mimeType: zod_1.z.enum(["application/pdf", "image/png", "image/jpeg"]),
        contentBase64: zod_1.z.string().min(1).max(11_500_000)
    }).safeParse(req.body);
    if (!parsed.success)
        return res.status(400).json({ error: "Provide a PDF, PNG or JPEG file under 8 MB." });
    const item = await db.case.findUnique({ where: { id: req.params.id } });
    if (!item)
        return res.status(404).json({ error: "Case not found." });
    try {
        const bytes = Buffer.from(parsed.data.contentBase64, "base64");
        if (!bytes.length || bytes.length > 8 * 1024 * 1024)
            return res.status(413).json({ error: "File must be smaller than 8 MB." });
        const signatures = {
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
        const uploadDir = node_path_1.default.resolve(process.cwd(), "uploads");
        await promises_1.default.mkdir(uploadDir, { recursive: true });
        const storedName = `${(0, node_crypto_1.randomUUID)()}${parsed.data.mimeType === "application/pdf" ? ".pdf" : parsed.data.mimeType === "image/png" ? ".png" : ".jpg"}`;
        await promises_1.default.writeFile(node_path_1.default.join(uploadDir, storedName), bytes, { flag: "wx" });
        const document = await db.uploadedDocument.create({ data: {
                caseId: item.id, originalName: node_path_1.default.basename(parsed.data.fileName), storedName,
                mimeType: parsed.data.mimeType, sizeBytes: bytes.length
            } });
        return res.status(201).json(document);
    }
    catch {
        return res.status(500).json({ error: "Document could not be stored." });
    }
});
app.post("/api/cases/:id/review", async (req, res) => {
    const parsed = zod_1.z.object({ mode: zod_1.z.enum(["HUMAN_APPROVAL_REQUIRED", "HUMAN_REVIEW_ON_EXCEPTION"]) }).safeParse(req.body);
    if (!parsed.success)
        return res.status(400).json({ error: "Invalid autonomy mode." });
    const item = await db.case.findUnique({ where: { id: req.params.id } });
    if (!item)
        return res.status(404).json({ error: "Case not found." });
    const result = (0, workflow_1.runReview)({
        caseNumber: item.caseNumber, customerName: item.customerName, identityName: item.identityName,
        address: item.address, employer: item.employer,
        documents: JSON.parse(item.documents), riskFlags: JSON.parse(item.riskFlags)
    }, parsed.data.mode);
    const saved = await db.reviewRun.create({ data: {
            caseId: item.id, mode: parsed.data.mode, recommendation: result.recommendation,
            rationale: result.rationale, status: result.status,
            findings: JSON.stringify(result.findings), trace: JSON.stringify(result.trace)
        } });
    return res.status(201).json({ id: saved.id, ...result });
});
app.post("/api/runs/:id/decision", async (req, res) => {
    const parsed = zod_1.z.object({ decision: zod_1.z.enum(["APPROVE", "REJECT", "REFER"]), note: zod_1.z.string().max(500).default("") }).safeParse(req.body);
    if (!parsed.success)
        return res.status(400).json({ error: "Invalid human decision." });
    const run = await db.reviewRun.findUnique({ where: { id: req.params.id } });
    if (!run)
        return res.status(404).json({ error: "Review run not found." });
    const saved = await db.humanDecision.create({ data: { runId: run.id, ...parsed.data } });
    return res.status(201).json(saved);
});
const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => console.log(`API listening on http://localhost:${port}`));
