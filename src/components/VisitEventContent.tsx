import { blockStyle, STATUS_STYLE } from '../statusStyle';
import { hhmm } from '../utils/week';
import type { Visit } from '../types';

interface VisitEventContentProps {
  visit: Visit;
}

/**
 * 周/日视图里的一块预约。
 * 五态样式直接取自 STATUS_STYLE，并通过 data-status 暴露给测试与截图核对。
 */
export function VisitEventContent({ visit }: VisitEventContentProps) {
  const visual = STATUS_STYLE[visit.status];
  const minutes = Math.round((Date.parse(visit.end) - Date.parse(visit.start)) / 60000);
  const compact = minutes <= 30;
  return (
    <div
      className={compact ? 'visit-block visit-block--compact' : 'visit-block'}
      data-testid="visit-block"
      data-status={visit.status}
      data-visit-id={visit.id}
      data-start={visit.start}
      data-end={visit.end}
      data-line-through={visual.lineThrough ? 'true' : 'false'}
      data-bg={visual.bg}
      data-fg={visual.fg}
      data-host={visit.hostId}
      aria-label={visit.company + ' ' + visual.label + ' ' + hhmm(visit.start) + ' 至 ' + hhmm(visit.end)}
      style={blockStyle(visit.status)}
    >
      <span className="visit-block__time">{hhmm(visit.start)}-{hhmm(visit.end)}</span>
      <span className="visit-block__company">{visit.company}</span>
      {compact ? null : <span className="visit-block__meta">{visit.hostName} 接待 · {visit.visitorCount} 人</span>}
    </div>
  );
}