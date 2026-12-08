import { useEffect, useMemo, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import zhCnLocale from '@fullcalendar/core/locales/zh-cn';
import dayjs from 'dayjs';
import { Alert } from 'tdesign-react';
import { api } from '../../../api/visitsApi';
import { NewVisitDrawer } from '../../../components/NewVisitDrawer';
import { StatusLegend } from '../../../components/StatusLegend';
import { VisitDetailDrawer } from '../../../components/VisitDetailDrawer';
import { VisitEventContent } from '../../../components/VisitEventContent';
import { VisitResultForm } from '../../../components/VisitResultForm';
import { snapToSlot, toCalendarEvents } from '../../../calendarAdapter';
import { CURRENT_USER, HOSTS } from '../../../mocks/visits';
import { STATUS_ORDER, STATUS_STYLE } from '../../../statusStyle';
import { dayRange, mondayOf, shiftDays, weekRange, weekTitle } from '../../../utils/week';
import type { SpaceUnit, Visit } from '../../../types';

type ViewMode = 'week' | 'day';
type Role = 'advisor' | 'supervisor';

const WEEKDAY_TEXT = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

export function VisitsPage() {
  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [cursor, setCursor] = useState<Date>(() => new Date());
  const [role, setRole] = useState<Role>('advisor');
  const [hostFilter, setHostFilter] = useState('all');
  const [visits, setVisits] = useState<Visit[]>([]);
  const [spaces, setSpaces] = useState<SpaceUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [newOpen, setNewOpen] = useState(false);
  const [newStart, setNewStart] = useState<string | undefined>(undefined);
  const [newLeadId, setNewLeadId] = useState<string | undefined>(undefined);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [resultVisit, setResultVisit] = useState<Visit | null>(null);
  const [pendingVisit, setPendingVisit] = useState<string | null>(null);
  const [pendingResult, setPendingResult] = useState(false);

  const effectiveHost = role === 'advisor' ? CURRENT_USER.id : hostFilter;

  // 截图与内容核对用的深链：view / role / new / at / lead / visit / result
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'day') setViewMode('day');
    if (params.get('role') === 'supervisor') setRole('supervisor');
    const at = params.get('at');
    if (at) {
      const parsed = new Date(at);
      if (!Number.isNaN(parsed.valueOf())) {
        setNewStart(parsed.toISOString());
        setNewOpen(true);
      }
    }
    const lead = params.get('lead');
    if (lead) setNewLeadId(lead);
    const visitParam = params.get('visit');
    if (visitParam) setPendingVisit(visitParam);
    if (params.get('result') === '1') setPendingResult(true);
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const range = viewMode === 'week' ? weekRange(mondayOf(cursor)) : dayRange(cursor);
    api
      .listVisits({ ...range, hostId: effectiveHost === 'all' ? undefined : effectiveHost })
      .then((rows) => {
        if (!alive) return;
        setVisits(rows);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setVisits([]);
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [viewMode, cursor, effectiveHost]);

  useEffect(() => {
    let alive = true;
    api
      .listSpaces()
      .then((rows) => {
        if (alive) setSpaces(rows);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!pendingVisit) return;
    const target = pendingVisit === 'first'
      ? visits.find((visit) => visit.status === 'checked_in') ?? visits[0]
      : visits.find((visit) => visit.id === pendingVisit);
    if (!target) return;
    setPendingVisit(null);
    if (pendingResult) {
      setPendingResult(false);
      setResultVisit(target);
    } else {
      setDetailId(target.id);
    }
  }, [pendingVisit, pendingResult, visits]);

  const events = useMemo(() => toCalendarEvents(visits), [visits]);

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    STATUS_ORDER.forEach((status) => {
      map[status] = visits.filter((visit) => visit.status === status).length;
    });
    return map;
  }, [visits]);

  const rangeLabel = useMemo(() => {
    if (viewMode === 'week') return weekTitle(mondayOf(cursor));
    const index = (dayjs(cursor).day() + 6) % 7;
    return dayjs(cursor).format('YYYY-MM-DD') + ' · ' + WEEKDAY_TEXT[index];
  }, [viewMode, cursor]);

  const detailVisit = useMemo(() => visits.find((visit) => visit.id === detailId) ?? null, [visits, detailId]);

  function openNew(startIso: string) {
    setNewStart(startIso);
    setNewLeadId(undefined);
    setNewOpen(true);
  }

  function shift(step: number) {
    setCursor((prev) => (viewMode === 'week' ? shiftDays(mondayOf(prev), step * 7) : shiftDays(prev, step)));
  }

  function patchVisit(next: Visit) {
    setVisits((prev) => prev.map((visit) => (visit.id === next.id ? next : visit)));
  }

  return (
    <div className="page" data-testid="visits-page" data-ready={loading ? 'false' : 'true'} data-count={visits.length}>
      <header className="page-head">
        <div>
          <h1 className="page-head__title">参观预约日历</h1>
          <p className="page-head__sub">
            会员空间平台 · 销售工作台 /sales/visits · {loading ? '加载中' : '当前视图 ' + visits.length + ' 条预约'}
          </p>
        </div>
        <div className="page-head__actions">
          <label className="role-switch">
            <input
              type="checkbox"
              data-testid="role-toggle"
              checked={role === 'supervisor'}
              onChange={(event) => setRole(event.target.checked ? 'supervisor' : 'advisor')}
            />
            <span>{role === 'supervisor' ? '主管视角 · 可看团队日程' : '顾问视角 · 只显示本人日程'}</span>
          </label>
          <button type="button" className="btn btn--primary" data-testid="new-visit" onClick={() => openNew(snapToSlot(new Date()).toISOString())}>
            新建预约
          </button>
        </div>
      </header>

      <section className="toolbar">
        <div className="toolbar__group">
          <button type="button" className="btn btn--ghost btn--square" data-testid="prev" aria-label="上一段" onClick={() => shift(-1)}>‹</button>
          <button type="button" className="btn btn--ghost" data-testid="today" onClick={() => setCursor(new Date())}>今天</button>
          <button type="button" className="btn btn--ghost btn--square" data-testid="next" aria-label="下一段" onClick={() => shift(1)}>›</button>
          <span className="toolbar__range" data-testid="range-label">{rangeLabel}</span>
        </div>
        <div className="toolbar__group">
          <div className="seg" role="tablist" aria-label="视图切换">
            <button type="button" role="tab" aria-selected={viewMode === 'week'} data-testid="view-week" className={'seg__item' + (viewMode === 'week' ? ' seg__item--on' : '')} onClick={() => setViewMode('week')}>
              周视图
            </button>
            <button type="button" role="tab" aria-selected={viewMode === 'day'} data-testid="view-day" className={'seg__item' + (viewMode === 'day' ? ' seg__item--on' : '')} onClick={() => setViewMode('day')}>
              日视图
            </button>
          </div>
          {role === 'supervisor' && (
            <div className="toolbar__host">
              <label htmlFor="host-filter">接待人</label>
              <select id="host-filter" className="input input--sm" data-testid="host-filter" value={hostFilter} onChange={(event) => setHostFilter(event.target.value)}>
                <option value="all">全部接待人</option>
                {HOSTS.map((host) => (
                  <option key={host.id} value={host.id}>{host.name}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      </section>

      <section className="stats" data-testid="status-stats">
        {STATUS_ORDER.map((status) => (
          <div key={status} className="stats__item" data-status={status} style={{ borderTopColor: STATUS_STYLE[status].dot }}>
            <span className="stats__value" data-testid={'stat-' + status}>{counts[status] ?? 0}</span>
            <span className="stats__label">{STATUS_STYLE[status].label}</span>
          </div>
        ))}
      </section>

      <StatusLegend visits={visits} />

      <section className="calendar-shell" data-testid="calendar-shell">
        <FullCalendar
          key={viewMode + '-' + effectiveHost + '-' + cursor.toISOString()}
          plugins={[timeGridPlugin, interactionPlugin]}
          initialView={viewMode === 'week' ? 'timeGridWeek' : 'timeGridDay'}
          initialDate={cursor}
          locale={zhCnLocale}
          headerToolbar={false}
          allDaySlot={false}
          slotMinTime="09:00:00"
          slotMaxTime="21:00:00"
          slotDuration="00:30:00"
          slotLabelFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
          eventTimeFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
          nowIndicator
          selectable
          expandRows
          height="660px"
          events={events}
          eventContent={(arg) => <VisitEventContent visit={arg.event.extendedProps.visit as Visit} />}
          eventClick={(arg) => setDetailId((arg.event.extendedProps.visit as Visit).id)}
          select={(arg) => openNew(snapToSlot(arg.start).toISOString())}
          dateClick={(arg) => openNew(snapToSlot(arg.date).toISOString())}
        />
      </section>

      <Alert
        className="demo-note"
        theme="info"
        message="本页数据全部来自 mock 接口层，可对接 GET /api/sales/visits 等真实接口；线索搜索固定带 owner_id=me，创建预约撞时段时后端返回 409 SLOT_CONFLICT，抽屉内提示且不落库。"
      />

      <NewVisitDrawer
        visible={newOpen}
        api={api}
        currentUser={CURRENT_USER}
        hosts={HOSTS}
        initialStart={newStart}
        initialLeadId={newLeadId}
        onClose={() => {
          setNewOpen(false);
          setNewStart(undefined);
          setNewLeadId(undefined);
        }}
        onCreated={(visit) => setVisits((prev) => prev.concat(visit))}
      />

      <VisitDetailDrawer
        visible={detailVisit !== null}
        visit={detailVisit}
        api={api}
        spaces={spaces}
        onClose={() => setDetailId(null)}
        onChanged={patchVisit}
        onOpenResult={(visit) => {
          setDetailId(null);
          setResultVisit(visit);
        }}
      />

      {resultVisit && (
        <div className="drawer-mask drawer-mask--top" role="dialog" aria-modal="true" aria-label="到访结果登记" data-testid="result-drawer">
          <section className="drawer">
            <header className="drawer__head">
              <div>
                <h2 className="drawer__title">到访结果登记</h2>
                <p className="drawer__sub">小结不足 20 字时无法提交，前后端同一校验口径</p>
              </div>
              <button type="button" className="drawer__close" aria-label="关闭抽屉" onClick={() => setResultVisit(null)}>×</button>
            </header>
            <div className="drawer__body">
              <VisitResultForm
                visit={resultVisit}
                api={api}
                onSubmitted={(next) => {
                  patchVisit(next);
                  setResultVisit(null);
                }}
                onSkip={() => setResultVisit(null)}
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}