import dayjs from 'dayjs';
import { createDemoVisits, MOCK_SPACES } from '../mocks/visits';
import { fetchMyLeads } from './leads';
import { countChars } from '../utils/text';
import { SlotConflictError, ValidationError } from '../types';
import type { CreateVisitInput, ConflictInfo, Lead, RescheduleInput, ResultInput, SpaceUnit, Visit } from '../types';

export interface VisitListParams {
  from: string;
  to: string;
  hostId?: string;
}

export interface LeadSearchParams {
  keyword?: string;
  ownerId: string;
}

/** 页面全部数据都经这个接口取；接真实后端时只替换实现，组件与测试不动。 */
export interface VisitsApi {
  listVisits(params: VisitListParams): Promise<Visit[]>;
  searchLeads(params: LeadSearchParams): Promise<Lead[]>;
  listSpaces(): Promise<SpaceUnit[]>;
  createVisit(input: CreateVisitInput): Promise<Visit>;
  checkIn(visitId: string): Promise<Visit>;
  submitResult(input: ResultInput): Promise<Visit>;
  reschedule(input: RescheduleInput): Promise<Visit>;
  cancel(visitId: string, reason: string): Promise<Visit>;
}

export const ACTIVE_STATUSES: Visit['status'][] = ['scheduled', 'checked_in'];

export function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return dayjs(aStart).isBefore(dayjs(bEnd)) && dayjs(bStart).isBefore(dayjs(aEnd));
}

/** 同接待人，或同一空间单元，时段相交即冲突；已取消与已完成不占时段。 */
export function findConflicts(visits: Visit[], input: { start: string; end: string; hostId: string; spaceIds: string[]; ignoreId?: string }): ConflictInfo[] {
  return visits
    .filter((visit) => visit.id !== input.ignoreId)
    .filter((visit) => ACTIVE_STATUSES.includes(visit.status))
    .filter((visit) => overlaps(input.start, input.end, visit.start, visit.end))
    .filter((visit) => visit.hostId === input.hostId || visit.spaceIds.some((id) => input.spaceIds.includes(id)))
    .map((visit) => ({ company: visit.company, start: visit.start, end: visit.end }));
}

const wait = (ms = 40) => new Promise<void>((resolve) => { setTimeout(resolve, ms); });

export function createMockApi(seed: Visit[] = createDemoVisits()): VisitsApi {
  let visits = seed.slice();
  let sequence = visits.length;

  return {
    async listVisits(params: VisitListParams): Promise<Visit[]> {
      await wait();
      const from = dayjs(params.from);
      const to = dayjs(params.to);
      return visits
        .filter((visit) => !dayjs(visit.start).isBefore(from) && dayjs(visit.start).isBefore(to))
        .filter((visit) => (params.hostId ? visit.hostId === params.hostId : true))
        .sort((a, b) => (dayjs(a.start).valueOf() - dayjs(b.start).valueOf()));
    },

    async searchLeads(params: LeadSearchParams): Promise<Lead[]> {
      await wait(20);
      // 过滤发生在数据层，返回的数组里不含他人线索；页面拿到什么就渲染什么。
      return fetchMyLeads(params.ownerId, params.keyword ?? '');
    },

    async listSpaces(): Promise<SpaceUnit[]> {
      await wait(20);
      return MOCK_SPACES.slice();
    },

    async createVisit(input: CreateVisitInput): Promise<Visit> {
      await wait();
      const end = dayjs(input.start).add(input.durationMinutes, 'minute').toISOString();
      const conflicts = findConflicts(visits, { start: input.start, end, hostId: input.hostId, spaceIds: input.spaceIds });
      if (conflicts.length > 0) throw new SlotConflictError(conflicts);
      sequence += 1;
      const visit: Visit = {
        id: 'V-2389-' + String(sequence).padStart(3, '0'),
        leadId: input.leadId,
        company: input.company,
        start: input.start,
        end,
        hostId: input.hostId,
        hostName: input.hostName,
        visitorCount: input.visitorCount,
        spaceIds: input.spaceIds,
        status: 'scheduled',
      };
      visits = visits.concat(visit);
      return visit;
    },

    async checkIn(visitId: string): Promise<Visit> {
      await wait();
      const target = visits.find((visit) => visit.id === visitId);
      if (!target) throw new ValidationError('visitId', '预约不存在');
      if (target.status !== 'scheduled') throw new ValidationError('status', '只有待确认的预约可以签到');
      const next: Visit = { ...target, status: 'checked_in' };
      visits = visits.map((visit) => (visit.id === visitId ? next : visit));
      return next;
    },

    async submitResult(input: ResultInput): Promise<Visit> {
      await wait();
      const summaryLength = countChars(input.summary.trim());
      if (summaryLength < 20) throw new ValidationError('summary', '到访小结不少于 20 字');
      const target = visits.find((visit) => visit.id === input.visitId);
      if (!target) throw new ValidationError('visitId', '预约不存在');
      const next: Visit = {
        ...target,
        status: 'completed',
        result: {
          intention: input.intention,
          seats: input.seats,
          moveInMonth: input.moveInMonth,
          concerns: input.concerns,
          summary: input.summary,
          registeredAt: new Date().toISOString(),
        },
      };
      visits = visits.map((visit) => (visit.id === input.visitId ? next : visit));
      return next;
    },

    async reschedule(input: RescheduleInput): Promise<Visit> {
      await wait();
      const target = visits.find((visit) => visit.id === input.visitId);
      if (!target) throw new ValidationError('visitId', '预约不存在');
      const end = dayjs(input.start).add(input.durationMinutes, 'minute').toISOString();
      const conflicts = findConflicts(visits, { start: input.start, end, hostId: input.hostId, spaceIds: target.spaceIds, ignoreId: target.id });
      if (conflicts.length > 0) throw new SlotConflictError(conflicts);
      const next: Visit = { ...target, start: input.start, end, hostId: input.hostId, hostName: input.hostName };
      visits = visits.map((visit) => (visit.id === input.visitId ? next : visit));
      return next;
    },

    async cancel(visitId: string, reason: string): Promise<Visit> {
      await wait();
      if (countChars(reason.trim()) < 2) throw new ValidationError('cancelReason', '取消原因必填');
      const target = visits.find((visit) => visit.id === visitId);
      if (!target) throw new ValidationError('visitId', '预约不存在');
      const next: Visit = { ...target, status: 'cancelled', cancelReason: reason.trim() };
      visits = visits.map((visit) => (visit.id === visitId ? next : visit));
      return next;
    },
  };
}

/** 页面默认使用的 mock 实例：替换为真实 HTTP 实现即可对接后端。 */
export const api: VisitsApi = createMockApi();
