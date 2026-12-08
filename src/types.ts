export type VisitStatus = 'scheduled' | 'checked_in' | 'completed' | 'no_show' | 'cancelled';

export type IntentionLevel = 'A' | 'B' | 'C' | 'D';

export interface Lead {
  id: string;
  company: string;
  ownerId: string;
  ownerName: string;
  contactName: string;
  contactPhone: string;
  stage: string;
}

export interface SpaceUnit {
  id: string;
  name: string;
  floor: string;
  areaM2: number;
  seats: number;
}

export interface VisitResult {
  intention: IntentionLevel;
  seats: number;
  moveInMonth: string;
  concerns: string[];
  summary: string;
  registeredAt: string;
}

export interface Visit {
  id: string;
  leadId: string;
  company: string;
  start: string;
  end: string;
  hostId: string;
  hostName: string;
  visitorCount: number;
  spaceIds: string[];
  status: VisitStatus;
  cancelReason?: string;
  result?: VisitResult;
}

export interface ConflictInfo {
  company: string;
  start: string;
  end: string;
}

export interface CreateVisitInput {
  leadId: string;
  company: string;
  start: string;
  durationMinutes: number;
  hostId: string;
  hostName: string;
  visitorCount: number;
  spaceIds: string[];
}

export interface RescheduleInput {
  visitId: string;
  start: string;
  durationMinutes: number;
  hostId: string;
  hostName: string;
}

export interface ResultInput {
  visitId: string;
  intention: IntentionLevel;
  seats: number;
  moveInMonth: string;
  concerns: string[];
  summary: string;
}

export interface HostOption {
  id: string;
  name: string;
}

export class SlotConflictError extends Error {
  readonly code = 'SLOT_CONFLICT';
  readonly conflicts: ConflictInfo[];

  constructor(conflicts: ConflictInfo[]) {
    super('时段冲突');
    this.name = 'SlotConflictError';
    this.conflicts = conflicts;
  }
}

export class ValidationError extends Error {
  readonly code = 'VALIDATION_FAILED';
  readonly field: string;

  constructor(field: string, message: string) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
  }
}
