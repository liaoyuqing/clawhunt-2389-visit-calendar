import { STATUS_ORDER, STATUS_STYLE } from '../statusStyle';
import type { Visit } from '../types';

interface StatusLegendProps {
  visits: Visit[];
}

/** 图例同时充当 AC1 的机器可读对照：每个状态的色值与本周条数。 */
export function StatusLegend({ visits }: StatusLegendProps) {
  return (
    <ul className="legend" data-testid="status-legend">
      {STATUS_ORDER.map((status) => {
        const visual = STATUS_STYLE[status];
        const count = visits.filter((visit) => visit.status === status).length;
        return (
          <li key={status} className="legend__item" data-testid="legend-item" data-status={status} data-bg={visual.bg} data-fg={visual.fg}>
            <span className="legend__dot" style={{ background: visual.dot }} aria-hidden="true" />
            <span className="legend__label">{visual.label}</span>
            <span className="legend__count" data-testid="legend-count">{count}</span>
            <span className="legend__note">{visual.note}</span>
          </li>
        );
      })}
    </ul>
  );
}
