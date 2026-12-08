import { useEffect, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { SlotConflictError, ValidationError } from '../types';
import type { ConflictInfo, HostOption, Lead, SpaceUnit, Visit } from '../types';
import type { VisitsApi } from '../api/visitsApi';
import { hhmm } from '../utils/week';

interface NewVisitDrawerProps {
  visible: boolean;
  api: VisitsApi;
  currentUser: HostOption;
  hosts: HostOption[];
  initialStart?: string;
  initialLeadId?: string;
  onClose: () => void;
  onCreated: (visit: Visit) => void;
}

const DURATIONS = [30, 60, 90, 120];

function buildTimeSlots(): string[] {
  const slots: string[] = [];
  for (let hour = 9; hour < 21; hour += 1) {
    slots.push(String(hour).padStart(2, '0') + ':00');
    slots.push(String(hour).padStart(2, '0') + ':30');
  }
  return slots;
}

const TIME_SLOTS = buildTimeSlots();

/** 把点击/预填时刻对齐到 30 分钟刻度：已经对齐就不再抬到下一格。 */
function alignTime(date: dayjs.Dayjs): string {
  const minute = date.minute() >= 30 ? 30 : 0;
  return date.minute(minute).second(0).millisecond(0).format('HH:mm');
}

/**
 * 新建预约抽屉。
 * 线索范围：请求固定带 ownerId = 当前用户，并且只在数据层（api/leads.ts）过滤；
 * 组件不做二次过滤，避免「渲染时兜底」掩盖数据层越权。
 * 冲突：服务端返回 409（SlotConflictError）时在抽屉内提示，保留用户已填内容且不自动重试。
 */
export function NewVisitDrawer({ visible, api, currentUser, hosts, initialStart, initialLeadId, onClose, onCreated }: NewVisitDrawerProps) {
  const [leadKeyword, setLeadKeyword] = useState('');
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [dateValue, setDateValue] = useState('');
  const [timeValue, setTimeValue] = useState('10:00');
  const [duration, setDuration] = useState(60);
  const [hostId, setHostId] = useState(currentUser.id);
  const [visitorCount, setVisitorCount] = useState(3);
  const [spaceIds, setSpaceIds] = useState<string[]>([]);
  const [spaces, setSpaces] = useState<SpaceUnit[]>([]);
  const [conflict, setConflict] = useState<ConflictInfo[]>([]);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const start = initialStart ? dayjs(initialStart) : dayjs().add(1, 'hour');
    setDateValue(start.format('YYYY-MM-DD'));
    setTimeValue(alignTime(start));
    setDuration(60);
    setHostId(currentUser.id);
    setVisitorCount(3);
    setSpaceIds([]);
    setLeadKeyword('');
    setSelectedLead(null);
    setConflict([]);
    setSubmitError('');
    setSubmitting(false);
  }, [visible, initialStart, currentUser.id]);

  useEffect(() => {
    if (!visible) return undefined;
    let alive = true;
    setLeadsLoading(true);
    api
      .searchLeads({ keyword: leadKeyword, ownerId: currentUser.id })
      .then((rows) => {
        if (!alive) return;
        setLeads(rows);
        setLeadsLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setLeads([]);
        setLeadsLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [visible, leadKeyword, currentUser.id, api]);

  useEffect(() => {
    if (!visible) return undefined;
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
  }, [visible, api]);

  // 预选线索：等默认列表回来后再认领，保证抽屉打开即选中
  useEffect(() => {
    if (!visible || !initialLeadId || selectedLead) return;
    const matched = leads.find((lead) => lead.id === initialLeadId);
    if (matched) setSelectedLead(matched);
  }, [visible, initialLeadId, leads, selectedLead]);

  const startIso = useMemo(() => {
    if (!dateValue) return '';
    const composed = dateValue + 'T' + timeValue + ':00';
    const parsed = new Date(composed);
    return Number.isNaN(parsed.valueOf()) ? '' : parsed.toISOString();
  }, [dateValue, timeValue]);

  const endIso = useMemo(() => (startIso ? dayjs(startIso).add(duration, 'minute').toISOString() : ''), [startIso, duration]);

  function toggleSpace(spaceId: string) {
    setSpaceIds((prev) => (prev.includes(spaceId) ? prev.filter((item) => item !== spaceId) : prev.concat(spaceId)));
  }

  async function submit() {
    setConflict([]);
    setSubmitError('');
    if (!selectedLead) {
      setSubmitError('请选择本人名下线索');
      return;
    }
    if (!startIso) {
      setSubmitError('请选择开始时间');
      return;
    }
    setSubmitting(true);
    try {
      const visit = await api.createVisit({
        leadId: selectedLead.id,
        company: selectedLead.company,
        start: startIso,
        durationMinutes: duration,
        hostId,
        hostName: hosts.find((host) => host.id === hostId)?.name ?? currentUser.name,
        visitorCount,
        spaceIds,
      });
      onCreated(visit);
      onClose();
    } catch (error) {
      if (error instanceof SlotConflictError) {
        setConflict(error.conflicts);
      } else if (error instanceof ValidationError) {
        setSubmitError(error.message);
      } else {
        setSubmitError('提交失败，请稍后重试');
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (!visible) return null;

  return (
    <div className="drawer-mask" data-testid="new-visit-drawer" role="dialog" aria-modal="true" aria-label="新建参观预约" data-start-iso={startIso} data-end-iso={endIso}>
      <section className="drawer">
        <header className="drawer__head">
          <div>
            <h2 className="drawer__title">新建参观预约</h2>
            <p className="drawer__sub">预约归属 {currentUser.name}，线索仅显示本人名下</p>
          </div>
          <button type="button" className="drawer__close" aria-label="关闭抽屉" onClick={onClose}>
            ×
          </button>
        </header>

        <div className="drawer__body">
          {conflict.length > 0 && (
            <div className="alert alert--warning" data-testid="conflict-alert" role="alert">
              <div className="alert__head">时段冲突，预约未创建</div>
              <ul className="alert__list" data-testid="conflict-list">
                {conflict.slice(0, 3).map((item) => (
                  <li key={item.company + item.start}>{hhmm(item.start)}-{hhmm(item.end)} 已安排「{item.company}」的参观</li>
                ))}
              </ul>
              <p className="alert__foot">请调整开始时间、时长或接待人后重新提交，本次未生成任何预约。</p>
            </div>
          )}
          {submitError && (
            <div className="alert alert--error" data-testid="form-error" role="alert">
              {submitError}
            </div>
          )}

          <div className="field">
            <label className="field__label" htmlFor="lead-search">线索（只列本人名下）</label>
            <input
              id="lead-search"
              className="input"
              data-testid="lead-search"
              value={leadKeyword}
              onChange={(event) => setLeadKeyword(event.target.value)}
              aria-label="搜索本人名下线索"
            />
            <ul className="lead-list" role="listbox" data-testid="lead-listbox" aria-label="本人名下线索">
              {leads.map((lead) => (
                <li
                  key={lead.id}
                  role="option"
                  data-testid="lead-option"
                  data-lead-id={lead.id}
                  aria-selected={selectedLead?.id === lead.id}
                  className={'lead-item' + (selectedLead?.id === lead.id ? ' lead-item--active' : '')}
                  onClick={() => setSelectedLead(lead)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') setSelectedLead(lead);
                  }}
                  tabIndex={0}
                >
                  <span className="lead-item__company">{lead.company}</span>
                  <span className="lead-item__meta">{lead.contactName} · {lead.stage}</span>
                </li>
              ))}
              {!leadsLoading && leads.length === 0 && (
                <li className="lead-empty" data-testid="lead-empty">
                  {leadKeyword.trim() ? '未找到本人名下线索' : '暂无本人名下线索，请先领取'}
                </li>
              )}
            </ul>
            <p className="field__hint" data-testid="lead-scope">共 {leads.length} 条本人名下线索</p>
          </div>

          <div className="field-row">
            <div className="field">
              <label className="field__label" htmlFor="visit-date">开始日期</label>
              <input id="visit-date" type="date" className="input" data-testid="date-input" value={dateValue} onChange={(event) => setDateValue(event.target.value)} />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="visit-time">开始时间</label>
              <select id="visit-time" className="input" data-testid="time-select" value={timeValue} onChange={(event) => setTimeValue(event.target.value)}>
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>{slot}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field__label" htmlFor="visit-duration">时长</label>
              <select id="visit-duration" className="input" data-testid="duration-select" value={duration} onChange={(event) => setDuration(Number(event.target.value))}>
                {DURATIONS.map((item) => (
                  <option key={item} value={item}>{item} 分钟</option>
                ))}
              </select>
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label className="field__label" htmlFor="visit-host">接待人</label>
              <select id="visit-host" className="input" data-testid="host-select" value={hostId} onChange={(event) => setHostId(event.target.value)}>
                {hosts.map((host) => (
                  <option key={host.id} value={host.id}>{host.name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field__label" htmlFor="visit-visitors">来访人数</label>
              <input
                id="visit-visitors"
                type="number"
                min={1}
                max={50}
                className="input"
                data-testid="visitor-count"
                value={visitorCount}
                onChange={(event) => setVisitorCount(Math.max(1, Number(event.target.value) || 1))}
              />
            </div>
          </div>

          <div className="field">
            <span className="field__label">计划展示的空间单元（可多选）</span>
            <div className="space-grid" data-testid="space-grid">
              {spaces.map((space) => (
                <label key={space.id} className={'space-check' + (spaceIds.includes(space.id) ? ' space-check--on' : '')}>
                  <input
                    type="checkbox"
                    data-testid={'space-' + space.id}
                    checked={spaceIds.includes(space.id)}
                    onChange={() => toggleSpace(space.id)}
                  />
                  <span className="space-check__name">{space.name}</span>
                  <span className="space-check__meta">{space.floor} · {space.areaM2} 平方米</span>
                </label>
              ))}
            </div>
            <p className="field__hint">空间数据来自房态接口，本单以 mock 提供 8 个单元。</p>
          </div>
        </div>

        <footer className="drawer__foot">
          <button type="button" className="btn btn--ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn--primary" data-testid="submit-visit" onClick={submit} disabled={submitting}>
            {submitting ? '提交中' : '提交预约'}
          </button>
        </footer>
      </section>
    </div>
  );
}
