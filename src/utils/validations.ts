import { Claim, Clinician } from "../types/models";

// ─── HELPERS ─────────────────────────────────────────────

const isValidDate = (dateStr: string): boolean => {
  const date = new Date(dateStr);
  return !isNaN(date.getTime());
};

const isFutureDate = (dateStr: string): boolean => {
  return new Date(dateStr) > new Date();
};

const isPastDate = (dateStr: string): boolean => {
  return new Date(dateStr) < new Date();
};

const isValidPatientId = (patientId: string): boolean => {
  return /^HC-[A-Z0-9]{6}$/.test(patientId);
};

// ─── CLAIM VALIDATION ────────────────────────────────────

export function validateClaim(
  claim: Claim,
  knownLocationIds: string[]
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // claimAmount debe ser > 0
  if (claim.claimAmount <= 0) {
    errors.push("claimAmount must be greater than 0");
  }

  // submissionDate no debe ser una fecha futura
  if (!isValidDate(claim.submissionDate)) {
    errors.push("submissionDate is not a valid date");
  } else if (isFutureDate(claim.submissionDate)) {
    errors.push("submissionDate cannot be a future date");
  }

  // locationId debe coincidir con una clínica conocida
  if (!knownLocationIds.includes(claim.locationId)) {
    errors.push(`locationId "${claim.locationId}" is not a known clinic`);
  }

  // Si status === "denied", denialReason debe estar presente
  if (claim.status === "denied" && !claim.denialReason) {
    errors.push("denialReason is required when status is denied");
  }

  // patientId debe cumplir el formato HC- + 6 caracteres alfanuméricos
  if (!isValidPatientId(claim.patientId)) {
    errors.push(`patientId "${claim.patientId}" must match format HC-XXXXXX`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// ─── CLINICIAN VALIDATION ────────────────────────────────

export function validateClinician(
  clinician: Clinician
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  const validRoles = [
    "physician",
    "nurse_practitioner",
    "nurse",
    "medical_assistant",
  ];

  // cmeHoursRequired debe ser >= 0
  if (clinician.cmeHoursRequired < 0) {
    errors.push("cmeHoursRequired must be >= 0");
  }

  // cmeHoursLogged debe ser >= 0
  if (clinician.cmeHoursLogged < 0) {
    errors.push("cmeHoursLogged must be >= 0");
  }

  // licenceExpiryDate debe ser válida — fechas pasadas se marcan como vencidas
  if (!isValidDate(clinician.licenceExpiryDate)) {
    errors.push("licenceExpiryDate is not a valid date");
  } else if (isPastDate(clinician.licenceExpiryDate)) {
    errors.push(`licenceExpiryDate is expired: ${clinician.licenceExpiryDate}`);
  }

  // role debe ser uno de los cuatro valores definidos
  if (!validRoles.includes(clinician.role)) {
    errors.push(`role "${clinician.role}" is not a valid clinician role`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// ─── THRESHOLD CHECKS ────────────────────────────────────

export function isDenialRateAboveThreshold(
  rate: number,
  threshold: number = 8
): boolean {
  return rate > threshold;
}

export function isNoShowRateAboveThreshold(
  rate: number,
  threshold: number = 20
): boolean {
  return rate > threshold;
}