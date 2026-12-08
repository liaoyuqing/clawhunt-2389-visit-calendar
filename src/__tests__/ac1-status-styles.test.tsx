import { render, screen } from '@testing-library/react';
import { VisitEventContent } from '../components/VisitEventContent';
import { StatusLegend } from '../components/StatusLegend';
import { STATUS_ORDER, STATUS_STYLE, minVisualDiff, visualDiff } from '../statusStyle';
import { toCalendarEvents } from '../calendarAdapter';
import { visitOfStatus } from '../test/fixtures';
import type { VisitStatus } from '../types';

const STATUSES = STATUS_ORDER.slice();

function renderFive() {
  render(
    <div>
      {STATUSES.map((status, index) => (
        <VisitEventContent key={status} visit={visitOfStatus(status, index)} />
      ))}
    </div>,
  );
  return screen.getAllByTestId('visit-block');
}

describe('AC1 周视图五态样式各不相同', () => {
  it('五种状态渲染出的块按固定顺序带各自的 data-status', () => {
    const blocks = renderFive();
    expect(blocks).toHaveLength(5);
    expect(blocks.map((block) => block.getAttribute('data-status'))).toEqual([
      'scheduled',
      'checked_in',
      'completed',
      'no_show',
      'cancelled',
    ]);
  });

  it('五个块的底色两两不同，文字色也两两不同', () => {
    const blocks = renderFive();
    const backgrounds = blocks.map((block) => block.getAttribute('data-bg'));
    const colors = blocks.map((block) => block.getAttribute('data-fg'));
    expect(backgrounds).toEqual(['#EAF1FF', '#E6F7F0', '#F1F2F4', '#FDECEC', '#F7F8FA']);
    expect(colors).toEqual(['#1D4ED8', '#047857', '#6B7280', '#B91C1C', '#9CA3AF']);
    expect(new Set(backgrounds).size).toBe(5);
    expect(new Set(colors).size).toBe(5);
    expect(new Set([...backgrounds, ...colors]).size).toBe(10);
  });

  it('只有已取消的块带删除线，未到访与已完成都不带', () => {
    const blocks = renderFive();
    const cancelled = blocks[4] as HTMLElement;
    const noShow = blocks[3] as HTMLElement;
    const completed = blocks[2] as HTMLElement;
    expect(cancelled.getAttribute('data-line-through')).toBe('true');
    expect(cancelled.style.textDecoration).toBe('line-through');
    expect(noShow.getAttribute('data-line-through')).toBe('false');
    expect(completed.getAttribute('data-line-through')).toBe('false');
    expect(noShow.style.textDecoration).toBe('none');
    expect(noShow.getAttribute('data-bg')).not.toBe(completed.getAttribute('data-bg'));
  });

  it('样式表里任意两态的差异维度不少于 2，避免只换个文字色冒充不同样式', () => {
    expect(minVisualDiff()).toBeGreaterThanOrEqual(2);
    expect(visualDiff('scheduled', 'checked_in')).toBeGreaterThanOrEqual(2);
    expect(visualDiff('no_show', 'cancelled')).toBeGreaterThanOrEqual(2);
  });

  it('图例把五态的中文文案与色值同时暴露出来，供机器核对', () => {
    const visits = STATUSES.map((status, index) => visitOfStatus(status, index));
    render(<StatusLegend visits={visits} />);
    const items = screen.getAllByTestId('legend-item');
    expect(items.map((item) => item.getAttribute('data-status'))).toEqual(STATUSES as VisitStatus[]);
    expect(new Set(items.map((item) => item.getAttribute('data-bg'))).size).toBe(5);
    expect(STATUS_STYLE.cancelled.label).toBe('已取消');
    expect(screen.getAllByTestId('legend-count').map((node) => node.textContent)).toEqual(['1', '1', '1', '1', '1']);
  });

  it('日历事件映射为 5 条独立事件，已取消的事件同样保留在日历上', () => {
    const visits = STATUSES.map((status, index) => visitOfStatus(status, index));
    const events = toCalendarEvents(visits);
    expect(events).toHaveLength(5);
    expect(events.map((event) => event.classNames.join(' '))).toEqual([
      'visit-chip visit-chip--scheduled',
      'visit-chip visit-chip--checked_in',
      'visit-chip visit-chip--completed',
      'visit-chip visit-chip--no_show',
      'visit-chip visit-chip--cancelled',
    ]);
    expect(events.filter((event) => event.extendedProps.status === 'cancelled')).toHaveLength(1);
  });
});