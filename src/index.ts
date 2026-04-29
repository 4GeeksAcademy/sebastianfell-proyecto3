import { filterClaims, sortClaimsById, groupClaimsBy } from "./utils/collections";
import { findClaimById, binarySearchClaimById } from "./utils/search";
import {
  calculateDenialRate,
  denialRateByPayer,
  denialRateByLocation,
  flagHighDenialPayers,
  calculateNoShowCost,
  noShowRateByLocation,
  flagHighNoShowLocations,
  generateCMEReport,
  getCliniciansAtRisk,
  getCliniciansWithExpiringLicences,
} from "./utils/transformations";
import { validateClaim, validateClinician } from "./utils/validations";
import { Claim, Appointment, Clinician, Location } from "./types/models";

// ─── DATOS DE EJEMPLO ────────────────────────────────────

const sampleLocations: Location[] = [
  {
    locationId: "us-tx-001",
    name: "HealthCore Austin Central",
    city: "Austin",
    stateOrCountry: "TX",
    country: "US",
    phone: "(512) 340-8800",
    averageConsultationFee: {
      primary_care: 180, chronic_disease: 220, preventive: 150,
      specialist: 320, womens_health: 240, paediatric: 175, mental_health: 200,
    },
  },
  {
    locationId: "us-fl-001",
    name: "HealthCore Miami",
    city: "Miami",
    stateOrCountry: "FL",
    country: "US",
    phone: "(305) 510-7700",
    averageConsultationFee: {
      primary_care: 195, chronic_disease: 235, preventive: 160,
      specialist: 340, womens_health: 255, paediatric: 185, mental_health: 215,
    },
  },
  {
    locationId: "us-ga-001",
    name: "HealthCore Atlanta",
    city: "Atlanta",
    stateOrCountry: "GA",
    country: "US",
    phone: "(404) 330-9900",
    averageConsultationFee: {
      primary_care: 170, chronic_disease: 210, preventive: 145,
      specialist: 310, womens_health: 230, paediatric: 165, mental_health: 190,
    },
  },
];

const sampleClaims: Claim[] = [
  { claimId: "CLM-000001", patientId: "HC-A3F291", locationId: "us-tx-001", serviceType: "primary_care", payerName: "BlueCross", payerId: "BC001", submissionDate: "2025-03-10", claimAmount: 180, status: "approved", resubmitted: false },
  { claimId: "CLM-000002", patientId: "HC-B7K442", locationId: "us-fl-001", serviceType: "specialist", payerName: "Aetna", payerId: "AET002", submissionDate: "2025-03-11", claimAmount: 340, status: "denied", denialReason: "missing_authorisation", resubmitted: false },
  { claimId: "CLM-000003", patientId: "HC-C2M881", locationId: "us-ga-001", serviceType: "chronic_disease", payerName: "Medicare", payerId: "MED003", submissionDate: "2025-03-12", claimAmount: 210, status: "approved", resubmitted: false },
  { claimId: "CLM-000004", patientId: "HC-D9P553", locationId: "us-tx-001", serviceType: "preventive", payerName: "BlueCross", payerId: "BC001", submissionDate: "2025-03-13", claimAmount: 150, status: "denied", denialReason: "coding_error", resubmitted: true },
  { claimId: "CLM-000005", patientId: "HC-E4Q117", locationId: "us-fl-001", serviceType: "mental_health", payerName: "Cigna", payerId: "CIG004", submissionDate: "2025-03-14", claimAmount: 215, status: "pending", resubmitted: false },
];

const sampleAppointments: Appointment[] = [
  { appointmentId: "APT-000001", patientId: "HC-A3F291", locationId: "us-tx-001", serviceType: "primary_care", scheduledDate: "2025-03-10", scheduledTime: "09:00", status: "completed", confirmedAt: "2025-03-09T14:00:00Z" },
  { appointmentId: "APT-000002", patientId: "HC-F6R228", locationId: "us-fl-001", serviceType: "specialist", scheduledDate: "2025-03-11", scheduledTime: "11:30", status: "no_show", noShowReason: "Patient did not call to cancel" },
  { appointmentId: "APT-000003", patientId: "HC-G1S774", locationId: "us-tx-001", serviceType: "chronic_disease", scheduledDate: "2025-03-12", scheduledTime: "14:00", status: "no_show", noShowReason: "Unreachable before appointment" },
  { appointmentId: "APT-000004", patientId: "HC-H8T390", locationId: "us-ga-001", serviceType: "preventive", scheduledDate: "2025-03-13", scheduledTime: "10:00", status: "completed", confirmedAt: "2025-03-12T09:30:00Z" },
  { appointmentId: "APT-000005", patientId: "HC-I5U661", locationId: "us-fl-001", serviceType: "mental_health", scheduledDate: "2025-03-14", scheduledTime: "16:00", status: "no_show", noShowReason: "Transportation issue reported" },
];

const sampleClinicians: Clinician[] = [
  { clinicianId: "CLN-000001", firstName: "Marcus", lastName: "Reid", role: "physician", locationId: "us-tx-001", licenceState: "TX", licenceExpiryDate: "2026-06-30", cmeHoursRequired: 40, cmeHoursLogged: 28, cmeYearStartDate: "2025-01-01" },
  { clinicianId: "CLN-000002", firstName: "Sandra", lastName: "Flores", role: "nurse_practitioner", locationId: "us-fl-001", licenceState: "FL", licenceExpiryDate: "2025-05-15", cmeHoursRequired: 30, cmeHoursLogged: 6, cmeYearStartDate: "2025-01-01" },
  { clinicianId: "CLN-000003", firstName: "David", lastName: "Okafor", role: "physician", locationId: "us-ga-001", licenceState: "GA", licenceExpiryDate: "2027-01-01", cmeHoursRequired: 40, cmeHoursLogged: 40, cmeYearStartDate: "2025-01-01" },
];

const knownLocationIds = sampleLocations.map((l) => l.locationId);
const asOfDate = "2025-04-29";

// ─── VALIDATIONS ─────────────────────────────────────────

console.log("═══════════════════════════════════");
console.log("  VALIDATIONS");
console.log("═══════════════════════════════════");
sampleClaims.forEach((claim) => {
  const result = validateClaim(claim, knownLocationIds);
  console.log(`${claim.claimId}: ${result.valid ? "✅ valid" : "❌ " + result.errors.join(", ")}`);
});

// ─── COLLECTIONS ─────────────────────────────────────────

console.log("\n═══════════════════════════════════");
console.log("  COLLECTIONS");
console.log("═══════════════════════════════════");
const deniedClaims = filterClaims(sampleClaims, { status: "denied" });
console.log(`Denied claims: ${deniedClaims.map((c) => c.claimId).join(", ")}`);

const blueCrossClaims = filterClaims(sampleClaims, { payerName: "BlueCross" });
console.log(`BlueCross claims: ${blueCrossClaims.map((c) => c.claimId).join(", ")}`);

const grouped = groupClaimsBy(sampleClaims, "payerName");
console.log(`Grouped by payer: ${Object.keys(grouped).join(", ")}`);

// ─── SEARCH ──────────────────────────────────────────────

console.log("\n═══════════════════════════════════");
console.log("  SEARCH");
console.log("═══════════════════════════════════");
const found = findClaimById(sampleClaims, "CLM-000003");
console.log(`findClaimById CLM-000003: ${found ? "✅ found" : "❌ not found"}`);

const sorted = sortClaimsById(sampleClaims, "asc");
const idx = binarySearchClaimById(sorted, "CLM-000004");
console.log(`binarySearch CLM-000004: index ${idx}`);

// ─── DENIAL RATES ────────────────────────────────────────

console.log("\n═══════════════════════════════════");
console.log("  DENIAL RATES");
console.log("═══════════════════════════════════");
console.log(`Overall denial rate: ${calculateDenialRate(sampleClaims)}%`);
console.log("By payer:", denialRateByPayer(sampleClaims));
console.log("By location:", denialRateByLocation(sampleClaims));
console.log(`High denial payers: ${flagHighDenialPayers(sampleClaims).join(", ") || "none"}`);

// ─── NO-SHOW COSTS ───────────────────────────────────────

console.log("\n═══════════════════════════════════");
console.log("  NO-SHOW COSTS");
console.log("═══════════════════════════════════");
const austinCost = calculateNoShowCost(sampleAppointments, sampleLocations[0], "2025-03-14");
console.log(`Austin no-show cost (week ending 2025-03-14): $${austinCost}`);
console.log("No-show rate by location:", noShowRateByLocation(sampleAppointments));
console.log(`High no-show locations: ${flagHighNoShowLocations(sampleAppointments).join(", ") || "none"}`);

// ─── CME COMPLIANCE ──────────────────────────────────────

console.log("\n═══════════════════════════════════");
console.log("  CME COMPLIANCE");
console.log("═══════════════════════════════════");
const cmeReport = generateCMEReport(sampleClinicians, asOfDate);
cmeReport.forEach((r) => {
  console.log(`${r.fullName}: ${r.percentComplete}% complete — ${r.complianceStatus} (${r.hoursLogged}/${r.hoursRequired}h)`);
});

const atRisk = getCliniciansAtRisk(sampleClinicians, asOfDate);
console.log(`\nAt risk: ${atRisk.map((c) => c.firstName).join(", ") || "none"}`);

const expiring = getCliniciansWithExpiringLicences(sampleClinicians, asOfDate, 90);
console.log(`Licences expiring in 90 days: ${expiring.map((c) => c.firstName).join(", ") || "none"}`);