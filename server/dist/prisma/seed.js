"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const client_1 = require("@prisma/client");
const db = new client_1.PrismaClient();
async function main() {
    await db.case.upsert({
        where: { caseNumber: "SYN-1001" }, update: {},
        create: { caseNumber: "SYN-1001", customerName: "Aarav Sen", identityName: "Aarav Sen",
            address: "12 Example Road, Kolkata", employer: "Example Analytics Ltd",
            documents: JSON.stringify(["identity", "address", "employment"]), riskFlags: "[]" }
    });
    await db.case.upsert({
        where: { caseNumber: "SYN-1002" }, update: {},
        create: { caseNumber: "SYN-1002", customerName: "Mira Das", identityName: "Mira D.",
            address: "Address not verified", employer: "Unknown",
            documents: JSON.stringify(["identity"]), riskFlags: JSON.stringify(["address_mismatch", "unverified_employer"]) }
    });
    await db.case.upsert({
        where: { caseNumber: "SYN-1003" },
        update: {},
        create: {
            caseNumber: "SYN-1003",
            customerName: "Ishita Mukherjee",
            identityName: "Ishita Mukherjee",
            address: "27 Green Park Road, Durgapur",
            employer: "NovaTech Solutions Ltd",
            documents: JSON.stringify(["identity", "address", "employment"]),
            riskFlags: "[]"
        }
    });
    await db.case.upsert({
        where: { caseNumber: "SYN-1004" },
        update: {},
        create: {
            caseNumber: "SYN-1004",
            customerName: "Arjun Ghosh",
            identityName: "Arjun Kumar Ghosh",
            address: "19 River View Lane, Siliguri",
            employer: "Horizon Trading Pvt Ltd",
            documents: JSON.stringify(["identity", "address", "employment"]),
            riskFlags: JSON.stringify(["identity_mismatch"])
        }
    });
    await db.case.upsert({
        where: { caseNumber: "SYN-1005" },
        update: {},
        create: {
            caseNumber: "SYN-1005",
            customerName: "Tanisha Roy",
            identityName: "Tanisha Roy",
            address: "56 Sunrise Avenue, Asansol",
            employer: "BluePeak Manufacturing Ltd",
            documents: JSON.stringify(["identity"]),
            riskFlags: JSON.stringify(["unverified_employer", "address_verification_pending"])
        }
    });
    console.log("Seeded five synthetic cases.");
}
main().finally(() => db.$disconnect());
