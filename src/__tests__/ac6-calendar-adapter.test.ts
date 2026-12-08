import { endOf, isBusinessSlot, snapToSlot, statusesPresent, toCalendarEvents } from '../calendarAdapter';
import { STATUS_ORDER, STATUS_STYLE } from '../statusStyle';
import { visitOfStatus } from '../test/fixtures';

describe('日历适配与时段吸附', () => {
  it('空白点击吸附到 30 分钟刻度：14:10 落到 14:30，14:00 保持不动', () => {
    expect(snapToSlot(new Date(2026, 2, 9, 14, 10)).getMinutes()).toBe(30);
    expect(snapToSlot(new Date(2026, 2, 9, 14, 10)).getHours()).toBe(14);
    const exact = snapToSlot(new Date(2026, 2, 9, 14, 0));
    expect(exact.getHours()).toBe(14);
    expect(exact.getMinutes()).toBe(0);
  });

  it('营业时段外的点击被夹回 09:00 与 20:30', () => {
    const early = snapToSlot(new Date(2026, 2, 9, 7, 20));
    expect(early.getHours()).toBe(9);
    expect(early.getMinutes()).toBe(0);
    const late = snapToSlot(new Date(2026, 2, 9, 22, 10));
    expect(late.getHours()).toBe(20);
    expect(late.getMinutes()).toBe(30);
    expect(isBusinessSlot(new Date(2026, 2, 9, 20, 0))).toBe(true);
    expect(isBusinessSlot(new Date(2026, 2, 9, 21, 0))).toBe(false);
  });

  it('时长换算结束时刻，30 / 60 / 90 / 120 分钟都对得上', () => {
    const start = new Date(2026, 2, 9, 10, 0).toISOString();
    [30, 60, 90, 120].forEach((duration) => {
      const end = new Date(endOf(start, duration));
      expect((end.getTime() - new Date(start).getTime()) / 60000).toBe(duration);
    });
  });

  it('状态表覆盖 5 个状态，且每个状态都有文案与色值', () => {
    expect(STATUS_ORDER).toHaveLength(5);
    STATUS_ORDER.forEach((status) => {
      const visual = STATUS_STYLE[status];
      expect(visual.label.length).toBeGreaterThan(0);
      expect(visual.bg).toMatch(/^#[0-9A-F]{6}$/i);
      expect(visual.fg).toMatch(/^#[0-9A-F]{6}$/i);
    });
  });

  it('一周数据里五种状态都出现过', () => {
    const visits = STATUS_ORDER.map((status, index) => visitOfStatus(status, index));
    expect(statusesPresent(visits)).toEqual(STATUS_ORDER);
    expect(toCalendarEvents(visits)).toHaveLength(5);
  });
});
