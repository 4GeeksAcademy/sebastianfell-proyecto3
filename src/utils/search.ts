import { Claim, Clinician } from "../types/models";
import { sortClaimsById } from "./collections";

// ─── LINEAR SEARCH ───────────────────────────────────────

export function findClaimById(
  claims: Claim[],
  claimId: string
): Claim | null {
  for (const claim of claims) {
    if (claim.claimId === claimId) return claim;
  }
  return null;
}

export function findClinicianById(
  clinicians: Clinician[],
  clinicianId: string
): Clinician | null {
  for (const clinician of clinicians) {
    if (clinician.clinicianId === clinicianId) return clinician;
  }
  return null;
}

// ─── BINARY SEARCH ───────────────────────────────────────

export function binarySearchClaimById(
  sortedClaims: Claim[],
  targetId: string
): number {
  let left = 0;
  let right = sortedClaims.length - 1;

  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    const midId = sortedClaims[mid].claimId;

    if (midId === targetId) return mid;

    if (midId < targetId) {
      left = mid + 1;  // busca en la mitad derecha
    } else {
      right = mid - 1; // busca en la mitad izquierda
    }
  }

  return -1; // no encontrado
}