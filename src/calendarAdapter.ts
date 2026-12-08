import dayjs from 'dayjs';
import { STATUS_STYLE } from './statusStyle';
import type { Visit } from './types';

export const BUSINESS_START_HOUR = 9;
export const BUSINESS_END_HOUR = 21;
export const SLOT_MINUTES = 30;

export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  classNames: string[];
  extendedProps: { visit: Visit; status: string };
}

/** 预约 → FullCalendar 事件；已取消的预约同样保留在日历上（带删除线），不参与新建冲突判定。 */
export function toCalendarEvents(visits: Visit[]): CalendarEvent[] {
  return visits.map((visit) => ({
    id: visit.id,
    title: visit.company,
    start: visit.start,
    end: visit.end,
    classNames: ['visit-chip', 'visit-chip--' + visit.status],
    extendedProps: { visit, status: visit.status },
  }));
}

/** 空白处点击的时刻吸附到最近的下一个 30 分钟刻度，并夹在营业时段 09:00-21:00 内。 */
export function snapToSlot(date: Date): Date {
  const base = dayjs(date).second(0).millisecond(0);
  const minutes = base.minute();
  const snapped = minutes % SLOT_MINUTES === 0 ? base : base.add(SLOT_MINUTES - (minutes % SLOT_MINUTES), 'minute');
  const dayStart = snapped.startOf('day').add(BUSINESS_START_HOUR, 'hour');
  const dayEnd = snapped.startOf('day').add(BUSINESS_END_HOUR, 'hour');
  if (snapped.isBefore(dayStart)) return dayStart.toDate();
  if (!snapped.isBefore(dayEnd)) return dayEnd.subtract(SLOT_MINUTES, 'minute').toDate();
  return snapped.toDate();
}

export function isBusinessSlot(date: Date): boolean {
  const hour = dayjs(date).hour();
  return hour >= BUSINESS_START_HOUR && hour < BUSINESS_END_HOUR;
}

/** 结束时刻 = 开始 + 时长（30 / 60 / 90 / 120 分钟）。 */
export function endOf(startIso: string, durationMinutes: number): string {
  return dayjs(startIso).add(durationMinutes, 'minute').toISOString();
}

/** 周视图里出现过的状态，按固定顺序返回，用于图例计数。 */
export function statusesPresent(visits: Visit[]): string[] {
  const seen = new Set(visits.map((v) => v.status));
  return Object.keys(STATUS_STYLE).filter((status) => seen.has(status as Visit['status']));
}