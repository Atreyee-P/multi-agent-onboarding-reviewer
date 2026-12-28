# Multi-Agent Onboarding Case Reviewer

**Project owner: Atreyee**

A full-stack demonstration that reviews synthetic banking onboarding cases using specialised agents coordinated by a TypeScript supervisor.

## Technology
- React + TypeScript + Vite
- Node.js + Express + TypeScript
- SQLite relational database + Prisma
- Custom TypeScript agent orchestration
- Deterministic mocked AI logic; no API key is needed

## Architecture
The React client communicates with an Express API. It can send supporting PDF/image files to a validated upload endpoint. The API stores file bytes locally and records file metadata in the relational database. The API validates incoming case data and calls the supervisor. The supervisor runs the document, identity and risk agents in a controlled sequence. Their typed findings are passed to a recommendation agent. The supervisor records an execution trace, applies the selected autonomy mode and persists the review run. Recommendations are separate from human decisions.

## Agent responsibilities and contracts
- **Document Completeness Agent**: input is a validated case; checks required document metadata; output is a typed PASS/FLAG finding with evidence.
- **Identity Consistency Agent**: compares the synthetic customer profile name with the identity name; outputs a typed finding and evidence.
- **Risk Indicator Agent**: reviews supplied synthetic risk flags; outputs a typed finding and evidence.
- **Recommendation Agent**: consumes all findings; outputs APPROVE, REJECT or REFER with an explanation. The current demo uses APPROVE when all checks pass and REFER when any check flags or errors. REJECT is reserved for a future explicit policy rule, rather than inferred from arbitrary data.
- **Supervisor**: owns sequencing, retry limits, validation, termination, trace recording and autonomy-mode handling. Agents cannot approve an account or perform external actions.

Each agent has a distinct goal, typed input, typed output and defined place in the workflow. The deterministic mock agents make results reproducible. A production LLM adapter could assist with document extraction or summarisation, but policy decisions should remain controlled by reviewed rules.

## Workflow
1. User selects an existing synthetic case or creates a new one.
2. Backend validates the case with Zod.
3. Supervisor invokes the three review agents in sequence.
4. Each agent's structured finding is recorded and handed to the recommendation agent.
5. Supervisor creates a consolidated recommendation and execution trace.
6. In `HUMAN_APPROVAL_REQUIRED`, the result remains awaiting a human decision.
7. In `HUMAN_REVIEW_ON_EXCEPTION`, only a clean case is marked system-approved in this demonstration; flagged or failed cases are routed to manual review.
8. Human decisions are stored separately from agent recommendations.

## Failure handling and termination
The supervisor retries an agent once if it throws or returns an invalid result. If it still cannot provide a valid finding, the supervisor records an ERROR finding, stops further automated processing and routes the case to manual review. A completed run terminates after the recommendation and status are recorded.

## Run locally
Requires Node.js 20 or later.

```bash
npm install
cp .env.example .env
cp .env.example server/.env
npm run db:push
npm run db:seed
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.
Open http://localhost:5173. API health endpoint: http://localhost:4000/api/health.

## Tests and build
```bash
npm test
npm run build
```

## Synthetic data and assumptions
Seed data includes five fictional cases: SYN-1001 (complete and consistent), SYN-1002 (name mismatch, missing document metadata and risk flags), SYN-1003 (complete and consistent), SYN-1004 (identity mismatch), and SYN-1005 (missing address/employment document metadata and risk flags). Seeding uses idempotent Prisma `upsert` operations; existing records are not overwritten because each `update` object is empty. No real customer or banking information is used. Uploaded sample files should also be synthetic and must not contain real personal information. The application accepts PDF, PNG and JPEG supporting files up to 8 MB per file. Files are stored locally under `server/uploads/`, with metadata (original filename, MIME type, size and upload time) recorded in the `UploadedDocument` relational table. The demo does not perform OCR, malware scanning or document-content verification.

## Completed functionality
- Select seeded synthetic cases and create additional synthetic cases.
- Upload PDF, PNG and JPEG supporting documents to a selected case, with an 8 MB size limit and basic MIME/signature validation.
- View profile, identity, address, employment, document metadata and risk flags.
- Run three specialised agents and a recommendation stage.
- View agent findings, evidence and execution trace.
- Choose either required-human-approval or review-on-exception mode.
- Record a separate human decision.
- Persist cases, runs and decisions in SQLite.
- Automated tests for clean-case and exception-case workflow behaviour.

## Known limitations
This is an interview/demo application, not a production banking system. Agent logic is deterministic and mocked rather than LLM-powered. It does not implement OCR, authoritative identity checks, a real regulatory risk model, authentication, role-based access, or a full case-history screen. `REJECT` is a supported decision value for a human reviewer, but the current recommendation policy returns APPROVE or REFER only.

## Security and productionisation
Use synthetic data only. Before any real deployment, add authentication, role-based access control, encryption in transit and at rest, private production-grade document storage, malware scanning, secrets management, data minimisation and retention controls, immutable audit logs, monitoring, backups, vulnerability testing, policy/compliance review and human oversight. Replace local SQLite with managed PostgreSQL and introduce versioned migrations. Integrate only approved identity and document verification providers.

## AI assistance disclosure

Development assistance was obtained using ChatGPT for troubleshooting, code suggestions and documentation review. The project owner is responsible for reviewing, understanding, testing and explaining the submitted implementation. Any further AI assistance or external code used during development should be disclosed accurately in the assessment.

## Safe autonomy progression
Start in shadow mode and compare agent findings with trained reviewers. Measure false positives and false negatives, evaluate drift, define narrow policy thresholds and obtain compliance approval before automating any bounded low-risk path. Keep uncertain or exceptional cases in a human queue. Maintain explainable evidence, audit logs, monitoring, kill switches and rollback.
