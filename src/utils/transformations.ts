import {
  Claim,
  Appointment,
  Clinician,
  Location,
  CMEReport,
  CMEStatus,
  ClinicianRole,
} from "../types/models";

// ─── HELPERS ─────────────────────────────────────────────

const daysBetween = (dateA: string, dateB: string): number => {
  const a = new Date(dateA);
  const b = new Date(dateB);
  const diff = b.getTime() - a.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
};

const roundTo2 = (n: number): number => Math.round(n * 100) / 100;
const roundTo1 = (n: number): number => Math.round(n * 10) / 10;

// ─── DENIAL RATE ─────────────────────────────────────────

export function calculateDenialRate(claims: Claim[]): number {
  if (claims.length === 0) {
    throw new Error("Cannot calculate denial rate: claims array is empty");
  }
  const denied = claims.filter((c) => c.status === "denied").length;
  return roundTo2((denied / claims.length) * 100);
}

export function denialRateByPayer(claims: Claim[]): Record<string, number> {
  const grouped = claims.reduce((acc, claim) => {
    if (!acc[claim.payerName]) acc[claim.payerName] = [];
    acc[claim.payerName].push(claim);
    return acc;
  }, {} as Record<string, Claim[]>);

  const result: Record<string, number> = {};
  for (const payer in grouped) {
    result[payer] = calculateDenialRate(grouped[payer]);
  }
  return result;
}

export function denialRateByLocation(claims: Claim[]): Record<string, number> {
  const grouped = claims.reduce((acc, claim) => {
    if (!acc[claim.locationId]) acc[claim.locationId] = [];
    acc[claim.locationId].push(claim);
    return acc;
  }, {} as Record<string, Claim[]>);

  const result: Record<string, number> = {};
  for (const locationId in grouped) {
    result[locationId] = calculateDenialRate(grouped[locationId]);
  }
  return result;
}

export function flagHighDenialPayers(
  claims: Claim[],
  threshold: number = 8
): string[] {
  const rates = denialRateByPayer(claims);
  return Object.entries(rates)
    .filter(([_, rate]) => rate > threshold)
    .map(([payer]) => payer);
}

// ─── NO-SHOW COST ────────────────────────────────────────

export function calculateNoShowCost(
  appointments: Appointment[],
  location: Location,
  weekEndingDate: string
): number {
  const endDate = new Date(weekEndingDate);
  const startDate = new Date(weekEndingDate);
  startDate.setDate(startDate.getDate() - 6); // 7 días inclusive

  const noShows = appointments.filter((apt) => {
    if (apt.locationId !== location.locationId) return false;
    if (apt.status !== "no_show") return false;
    const aptDate = new Date(apt.scheduledDate);
    return aptDate >= startDate && aptDate <= endDate;
  });

  const total = noShows.reduce((acc, apt) => {
    return acc + location.averageConsultationFee[apt.serviceType];
  }, 0);

  return roundTo2(total);
}

export function noShowRateByLocation(
  appointments: Appointment[]
): Record<string, number> {
  const grouped = appointments.reduce((acc, apt) => {
    if (!acc[apt.locationId]) acc[apt.locationId] = [];
    acc[apt.locationId].push(apt);
    return acc;
  }, {} as Record<string, Appointment[]>);

  const result: Record<string, number> = {};

  for (const locationId in grouped) {
    const total = grouped[locationId].length;
    const noShows = grouped[locationId].filter(
      (apt) => apt.status === "no_show"
    ).length;
    result[locationId] = roundTo2((noShows / total) * 100);
  }

  return result;  // ← este return faltaba
}

export function flagHighNoShowLocations(
  appointments: Appointment[],
  threshold: number = 20
): string[] {
  const rates = noShowRateByLocation(appointments);
  return Object.entries(rates)
    .filter(([_, rate]) => rate > threshold)
    .map(([locationId]) => locationId);
}

// ─── CME COMPLIANCE ──────────────────────────────────────

export function generateCMEReport(
  clinicians: Clinician[],
  asOfDate: string
): CMEReport[] {
  return clinicians.map((clinician) => {
    const cycleEndDate = new Date(clinician.cmeYearStartDate);
    cycleEndDate.setFullYear(cycleEndDate.getFullYear() + 1);
    cycleEndDate.setDate(cycleEndDate.getDate() - 1);
    const cycleEndStr = cycleEndDate.toISOString().split("T")[0];

    const daysRemainingInCycle = Math.max(0, daysBetween(asOfDate, cycleEndStr));
    const licenceDaysRemaining = daysBetween(asOfDate, clinician.licenceExpiryDate);

    const hoursRemaining = Math.max(
      0,
      clinician.cmeHoursRequired - clinician.cmeHoursLogged
    );

    const percentComplete =
      clinician.cmeHoursRequired === 0
        ? 100
        : roundTo1((clinician.cmeHoursLogged / clinician.cmeHoursRequired) * 100);

    const totalCycleDays = daysBetween(clinician.cmeYearStartDate, cycleEndStr);
    const daysElapsed = daysBetween(clinician.cmeYearStartDate, asOfDate);
    const yearPercentElapsed = roundTo1(
      Math.min(100, (daysElapsed / totalCycleDays) * 100)
    );

    let complianceStatus: CMEStatus;
    const cycleEnded = new Date(asOfDate) > cycleEndDate;

    if (clinician.cmeHoursLogged >= clinician.cmeHoursRequired) {
      complianceStatus = "complete";
    } else if (cycleEnded) {
      complianceStatus = "overdue";
    } else if (yearPercentElapsed - percentComplete > 15) {
      complianceStatus = "at_risk";
    } else {
      complianceStatus = "on_track";
    }

    return {
      clinicianId: clinician.clinicianId,
      fullName: `${clinician.firstName} ${clinician.lastName}`,
      role: clinician.role,
      locationId: clinician.locationId,
      hoursRequired: clinician.cmeHoursRequired,
      hoursLogged: clinician.cmeHoursLogged,
      hoursRemaining,
      percentComplete,
      daysRemainingInCycle,
      complianceStatus,
      licenceExpiryDate: clinician.licenceExpiryDate,
      licenceDaysRemaining,
    };
  });
}

export function getCliniciansAtRisk(
  clinicians: Clinician[],
  asOfDate: string
): Clinician[] {
  const report = generateCMEReport(clinicians, asOfDate);
  return clinicians.filter((clinician) => {
    const entry = report.find((r) => r.clinicianId === clinician.clinicianId);
    return (
      entry?.complianceStatus === "at_risk" ||
      entry?.complianceStatus === "overdue"
    );
  });
}

export function getCliniciansWithExpiringLicences(
  clinicians: Clinician[],
  asOfDate: string,
  daysThreshold: number = 90
): Clinician[] {
  return clinicians.filter((clinician) => {
    const daysUntilExpiry = daysBetween(asOfDate, clinician.licenceExpiryDate);
    return daysUntilExpiry >= 0 && daysUntilExpiry <= daysThreshold;
  });
}