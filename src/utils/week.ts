import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';

dayjs.extend(isoWeek);

export type DateLike = Date | string | dayjs.Dayjs;

export function mondayOf(date: DateLike): dayjs.Dayjs {
  return dayjs(date).startOf('isoWeek');
}

export function weekRange(monday: dayjs.Dayjs): { from: string; to: string } {
  return { from: monday.startOf('day').toISOString(), to: monday.add(7, 'day').startOf('day').toISOString() };
}

export function dayRange(date: DateLike): { from: string; to: string } {
  return { from: dayjs(date).startOf('day').toISOString(), to: dayjs(date).add(1, 'day').startOf('day').toISOString() };
}

export function shiftDays(date: DateLike, days: number): Date {
  return dayjs(date).add(days, 'day').toDate();
}

export function hhmm(iso: string): string {
  return dayjs(iso).format('HH:mm');
}

export function dateText(iso: string): string {
  return dayjs(iso).format('YYYY-MM-DD');
}

export function weekTitle(monday: dayjs.Dayjs): string {
  const last = monday.add(6, 'day');
  return monday.format('YYYY-MM-DD') + ' 至 ' + last.format('YYYY-MM-DD') + ' · 第 ' + monday.isoWeek() + ' 周';
}

/** 把 ISO 时刻转成 datetime-local 需要的本地时间串，避免时区偏移导致的错位。 */
export function toLocalInput(iso: string): string {
  return dayjs(iso).format('YYYY-MM-DDTHH:mm');
}

export function fromLocalInput(value: string): string {
  return new Date(value).toISOString();
}

export function isoAt(monday: dayjs.Dayjs, dayOffset: number, hour: number, minute: number): string {
  return monday.add(dayOffset, 'day').hour(hour).minute(minute).second(0).millisecond(0).toISOString();
}