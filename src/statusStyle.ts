import type { CSSProperties } from 'react';
import type { VisitStatus } from './types';

export interface StatusVisual {
  /** 界面文案 */
  label: string;
  /** 接口状态码 */
  code: VisitStatus;
  /** 块底色 */
  bg: string;
  /** 文字色 */
  fg: string;
  /** 左侧色条与边框色 */
  border: string;
  /** 图例圆点色 */
  dot: string;
  /** 是否加删除线（仅已取消） */
  lineThrough: boolean;
  /** 透明度（已取消降到 0.7） */
  opacity: number;
  /** 样式口径说明，写进 README 与 AC 证据日志 */
  note: string;
}

/**
 * 五种状态的全部视觉差异集中在这一张表里：
 * 日历块、详情抽屉标签、图例、截图说明都从这里取值，避免两处色值漂移。
 * 维度：底色 / 文字色 / 边框色 / 删除线 / 透明度。
 */
export const STATUS_STYLE: Record<VisitStatus, StatusVisual> = {
  scheduled: {
    label: '待确认',
    code: 'scheduled',
    bg: '#EAF1FF',
    fg: '#1D4ED8',
    border: '#2563EB',
    dot: '#2563EB',
    lineThrough: false,
    opacity: 1,
    note: '蓝底蓝字、实线蓝边框',
  },
  checked_in: {
    label: '已到访',
    code: 'checked_in',
    bg: '#E6F7F0',
    fg: '#047857',
    border: '#059669',
    dot: '#059669',
    lineThrough: false,
    opacity: 1,
    note: '绿底绿字、实线绿边框',
  },
  completed: {
    label: '已完成',
    code: 'completed',
    bg: '#F1F2F4',
    fg: '#6B7280',
    border: '#9CA3AF',
    dot: '#6B7280',
    lineThrough: false,
    opacity: 1,
    note: '灰底灰字、灰色边框、无删除线',
  },
  no_show: {
    label: '未到访',
    code: 'no_show',
    bg: '#FDECEC',
    fg: '#B91C1C',
    border: '#DC2626',
    dot: '#DC2626',
    lineThrough: false,
    opacity: 1,
    note: '红底红字、红色边框、无删除线',
  },
  cancelled: {
    label: '已取消',
    code: 'cancelled',
    bg: '#F7F8FA',
    fg: '#9CA3AF',
    border: '#D1D5DB',
    dot: '#C4C7CE',
    lineThrough: true,
    opacity: 0.7,
    note: '浅灰底、灰字、删除线、透明度 0.7',
  },
};

export const STATUS_ORDER: VisitStatus[] = ['scheduled', 'checked_in', 'completed', 'no_show', 'cancelled'];

/** 日历块内联样式：底色、文字色、左侧色条、删除线、透明度。 */
export function blockStyle(status: VisitStatus): CSSProperties {
  const visual = STATUS_STYLE[status];
  return {
    background: visual.bg,
    color: visual.fg,
    borderLeft: '3px solid ' + visual.border,
    textDecoration: visual.lineThrough ? 'line-through' : 'none',
    opacity: visual.opacity,
  };
}

/** 两个状态在「底色 / 文字色 / 边框色 / 删除线」四维里有几维不同，用于 AC1 的差异化断言。 */
export function visualDiff(a: VisitStatus, b: VisitStatus): number {
  const left = STATUS_STYLE[a];
  const right = STATUS_STYLE[b];
  let diff = 0;
  if (left.bg !== right.bg) diff += 1;
  if (left.fg !== right.fg) diff += 1;
  if (left.border !== right.border) diff += 1;
  if (left.lineThrough !== right.lineThrough) diff += 1;
  return diff;
}

/** 五种状态两两比较里差异维度最少的一对，返回值应 >= 2。 */
export function minVisualDiff(): number {
  let min = 4;
  for (let i = 0; i < STATUS_ORDER.length; i += 1) {
    for (let j = i + 1; j < STATUS_ORDER.length; j += 1) {
      min = Math.min(min, visualDiff(STATUS_ORDER[i], STATUS_ORDER[j]));
    }
  }
  return min;
}
