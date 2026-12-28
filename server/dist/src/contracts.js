"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CaseInputSchema = void 0;
const zod_1 = require("zod");
exports.CaseInputSchema = zod_1.z.object({
    caseNumber: zod_1.z.string().min(3), customerName: zod_1.z.string().min(2),
    identityName: zod_1.z.string().min(2), address: zod_1.z.string().min(2),
    employer: zod_1.z.string().min(2), documents: zod_1.z.array(zod_1.z.string()),
    riskFlags: zod_1.z.array(zod_1.z.string())
});
