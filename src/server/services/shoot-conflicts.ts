import type { ShootDoc } from "@/types/domain";

export interface CrewConflict {
  crewUid: string;
  crewName: string;
  conflictingShootId: string;
  conflictingShootTitle: string;
  conflictingBrandName: string;
  startsAt: string;
  endsAt: string;
}

/**
 * Detects overlapping crew assignments across non-cancelled shoots.
 * Intervals [aStart, aEnd) and [bStart, bEnd) overlap when aStart < bEnd && bStart < aEnd.
 */
export function detectCrewConflicts(params: {
  shootId?: string;
  startsAt: string;
  endsAt: string;
  crewUids: string[];
  existingShoots: ShootDoc[];
}): CrewConflict[] {
  const startMs = Date.parse(params.startsAt);
  const endMs = Date.parse(params.endsAt);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || params.crewUids.length === 0) {
    return [];
  }

  const targetCrew = new Set(params.crewUids);
  const conflicts: CrewConflict[] = [];

  for (const shoot of params.existingShoots) {
    if (params.shootId && shoot.id === params.shootId) continue;
    if (shoot.status === "CANCELLED") continue;

    const sStart = Date.parse(shoot.startsAt);
    const sEnd = Date.parse(shoot.endsAt);
    if (Number.isNaN(sStart) || Number.isNaN(sEnd)) continue;

    if (startMs < sEnd && sStart < endMs) {
      for (const member of shoot.crew) {
        if (targetCrew.has(member.uid)) {
          conflicts.push({
            crewUid: member.uid,
            crewName: member.name,
            conflictingShootId: shoot.id,
            conflictingShootTitle: shoot.title,
            conflictingBrandName: shoot.brandName,
            startsAt: shoot.startsAt,
            endsAt: shoot.endsAt,
          });
        }
      }
    }
  }

  return conflicts;
}
