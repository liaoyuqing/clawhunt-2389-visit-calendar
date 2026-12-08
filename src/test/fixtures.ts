import type { Lead, Visit, VisitStatus } from '../types';
import type { VisitsApi } from '../api/visitsApi';

export const OWN_LEADS: Lead[] = [
  { id: 'L-2026-0101', company: '云岚智造', ownerId: 'me', ownerName: '林岚', contactName: '陈女士', contactPhone: '138****2041', stage: '需求确认' },
  { id: 'L-2026-0102', company: '合川精密', ownerId: 'me', ownerName: '林岚', contactName: '许先生', contactPhone: '139****3077', stage: '方案报价' },
];

export const OTHER_LEADS: Lead[] = [
  { id: 'L-2026-0201', company: '鼎新物流', ownerId: 'u-2041', ownerName: '周启', contactName: '方先生', contactPhone: '130****7781', stage: '需求确认' },
];

export function makeVisit(overrides: Partial<Visit> = {}): Visit {
  const start = overrides.start ?? new Date(2026, 2, 9, 10, 0).toISOString();
  const end = overrides.end ?? new Date(2026, 2, 9, 11, 0).toISOString();
  return {
    id: 'V-T-001',
    leadId: 'L-2026-0101',
    company: '云岚智造',
    start,
    end,
    hostId: 'me',
    hostName: '林岚',
    visitorCount: 4,
    spaceIds: ['SP-A101'],
    status: 'scheduled',
    ...overrides,
  };
}

export function visitOfStatus(status: VisitStatus, index: number): Visit {
  const start = new Date(2026, 2, 9 + index, 10, 0).toISOString();
  const end = new Date(2026, 2, 9 + index, 11, 0).toISOString();
  return makeVisit({
    id: 'V-T-' + status,
    company: '状态样例 ' + status,
    status,
    start,
    end,
  });
}

type ApiOverrides = Partial<VisitsApi>;

export function makeApi(overrides: ApiOverrides = {}): VisitsApi {
  const base: VisitsApi = {
    listVisits: vi.fn(async () => [] as Visit[]),
    searchLeads: vi.fn(async () => OWN_LEADS.slice()),
    listSpaces: vi.fn(async () => []),
    createVisit: vi.fn(async (input) =>
      makeVisit({
        id: 'V-T-NEW',
        leadId: input.leadId,
        company: input.company,
        start: input.start,
        status: 'scheduled',
      }),
    ),
    checkIn: vi.fn(async (visitId: string) => makeVisit({ id: visitId, status: 'checked_in' })),
    submitResult: vi.fn(async (input) => makeVisit({ id: input.visitId, status: 'completed' })),
    reschedule: vi.fn(async (input) => makeVisit({ id: input.visitId, start: input.start })),
    cancel: vi.fn(async (visitId: string) => makeVisit({ id: visitId, status: 'cancelled', cancelReason: '客户临时调整' })),
  };
  return { ...base, ...overrides };
}
