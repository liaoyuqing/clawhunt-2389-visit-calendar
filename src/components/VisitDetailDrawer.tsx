import { useEffect, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { Tag } from 'tdesign-react';
import { SlotConflictError, ValidationError } from '../types';
import type { ConflictInfo, SpaceUnit, Visit } from '../types';
import type { VisitsApi } from '../api/visitsApi';
import { STATUS_STYLE } from '../statusStyle';
import { hhmm } from '../utils/week';

interface VisitDetailDrawerProps {
  visible: boolean;
  visit: Visit | null;
  api: VisitsApi;
  spaces: SpaceUnit[];
  onClose: () => void;
  onChanged: (visit: Visit) => void;
  onOpenResult: (visit: Visit) => void;
}

const TAG_THEME: Record<Visit['status'], 'primary' | 'success' | 'default' | 'danger' | 'warning'> = {
  scheduled: 'primary',
  checked_in: 'success',
  completed: 'default',
  no_show: 'danger',
  cancelled: 'warning',
};

function timeSlots(): string[] {
  const slots: string[] = [];
  for (let hour = 9; hour < 21; hour += 1) {
    slots.push(String(hour).padStart(2, '0') + ':00');
    slots.push(String(hour).padStart(2, '0') + ':30');
  }
  return slots;
}

export function VisitDetailDrawer({ visible, visit, api, spaces, onClose, onChanged, onOpenResult }: VisitDetailDrawerProps) {
  const [panel, setPanel] = useState<'none' | 'reschedule' | 'cancel'>('none');
  const [dateValue, setDateValue] = useState('');
  const [timeValue, setTimeValue] = useState('10:00');
  const [duration, setDuration] = useState(60);
  const [cancelReason, setCancelReason] = useState('');
  const [conflict, setConflict] = useState<ConflictInfo[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible || !visit) return;
    setPanel('none');
    setDateValue(dayjs(visit.start).format('YYYY-MM-DD'));
    setTimeValue(dayjs(visit.start).format('HH:mm'));
    setDuration(Math.max(30, dayjs(visit.end).diff(dayjs(visit.start), 'minute')));
    setCancelReason('');
    setConflict([]);
    setError('');
    setBusy(false);
  }, [visible, visit]);

  const spaceNames = useMemo(() => {
    if (!visit) return '';
    const names = spaces.filter((space) => visit.spaceIds.includes(space.id)).map((space) => space.name);
    return names.length > 0 ? names.join('、') : '未指定';
  }, [spaces, visit]);

  if (!visible || !visit) return null;

  // 收起后再取一次引用，闭包里就能用非空类型。
  const currentVisit = visit;

  const visual = STATUS_STYLE[currentVisit.status];

  async function checkIn() {
    setBusy(true);
    setError('');
    try {
      const updated = await api.checkIn(currentVisit.id);
      onChanged(updated);
    } catch (error_) {
      setError(error_ instanceof ValidationError ? error_.message : '操作失败，请稍后重试');
    } finally {
      setBusy(false);
    }
  }

  async function submitReschedule() {
    setError('');
    setConflict([]);
    const composed = dateValue + 'T' + timeValue + ':00';
    const parsed = new Date(composed);
    if (Number.isNaN(parsed.valueOf())) {
      setError('请选择新的开始时间');
      return;
    }
    setBusy(true);
    try {
      const updated = await api.reschedule({
        visitId: currentVisit.id,
        start: parsed.toISOString(),
        durationMinutes: duration,
        hostId: currentVisit.hostId,
        hostName: currentVisit.hostName,
      });
      onChanged(updated);
      setPanel('none');
    } catch (error_) {
      if (error_ instanceof SlotConflictError) setConflict(error_.conflicts);
      else if (error_ instanceof ValidationError) setError(error_.message);
      else setError('改期失败，请稍后重试');
    } finally {
      setBusy(false);
    }
  }

  async function submitCancel() {
    setError('');
    setBusy(true);
    try {
      const updated = await api.cancel(currentVisit.id, cancelReason);
      onChanged(updated);
      setPanel('none');
    } catch (error_) {
      setError(error_ instanceof ValidationError ? error_.message : '取消失败，请稍后重试');
    } finally {
      setBusy(false);
    }
  }

  const cancelReady = cancelReason.trim().length >= 2;

  return (
    <div className="drawer-mask" data-testid="visit-detail-drawer" role="dialog" aria-modal="true" aria-label="预约详情" data-visit-id={currentVisit.id}>
      <section className="drawer">
        <header className="drawer__head">
          <div>
            <h2 className="drawer__title">{currentVisit.company}</h2>
            <p className="drawer__sub">{dayjs(currentVisit.start).format('YYYY-MM-DD')} · {hhmm(currentVisit.start)}-{hhmm(currentVisit.end)}</p>
          </div>
          <button type="button" className="drawer__close" aria-label="关闭抽屉" onClick={onClose}>×</button>
        </header>

        <div className="drawer__body">
          <div className="status-row">
            <Tag theme={TAG_THEME[currentVisit.status]} variant="light" size="medium">{visual.label}</Tag>
            <span className="status-row__code">状态码 {visual.code}</span>
          </div>

          <dl className="info-grid">
            <div><dt>接待人</dt><dd>{currentVisit.hostName}</dd></div>
            <div><dt>来访人数</dt><dd>{currentVisit.visitorCount} 人</dd></div>
            <div className="info-grid__wide"><dt>展示空间</dt><dd>{spaceNames}</dd></div>
            {currentVisit.cancelReason && <div className="info-grid__wide"><dt>取消原因</dt><dd>{currentVisit.cancelReason}</dd></div>}
          </dl>

          {currentVisit.result && (
            <div className="result-card" data-testid="result-card">
              <h3 className="result-card__title">到访结果</h3>
              <p>意向等级 {currentVisit.result.intention} · 意向 {currentVisit.result.seats} 个工位 · 计划 {currentVisit.result.moveInMonth || '待确认'} 入驻</p>
              <p>顾虑：{currentVisit.result.concerns.length > 0 ? currentVisit.result.concerns.join('、') : '无'}</p>
              <p className="result-card__summary">小结：{currentVisit.result.summary}</p>
            </div>
          )}

          {conflict.length > 0 && (
            <div className="alert alert--warning" data-testid="reschedule-conflict" role="alert">
              <div className="alert__head">目标时段冲突，改期未生效</div>
              <ul className="alert__list">
                {conflict.slice(0, 3).map((item) => (
                  <li key={item.company + item.start}>{hhmm(item.start)}-{hhmm(item.end)} 已安排「{item.company}」的参观</li>
                ))}
              </ul>
            </div>
          )}
          {error && <div className="alert alert--error" data-testid="detail-error" role="alert">{error}</div>}

          {panel === 'reschedule' && (
            <div className="panel" data-testid="reschedule-panel">
              <div className="field-row">
                <div className="field">
                  <label className="field__label" htmlFor="reschedule-date">改期到</label>
                  <input id="reschedule-date" type="date" className="input" data-testid="reschedule-date" value={dateValue} onChange={(event) => setDateValue(event.target.value)} />
                </div>
                <div className="field">
                  <label className="field__label" htmlFor="reschedule-time">开始时间</label>
                  <select id="reschedule-time" className="input" data-testid="reschedule-time" value={timeValue} onChange={(event) => setTimeValue(event.target.value)}>
                    {timeSlots().map((slot) => (<option key={slot} value={slot}>{slot}</option>))}
                  </select>
                </div>
                <div className="field">
                  <label className="field__label" htmlFor="reschedule-duration">时长</label>
                  <select id="reschedule-duration" className="input" data-testid="reschedule-duration" value={duration} onChange={(event) => setDuration(Number(event.target.value))}>
                    {[30, 60, 90, 120].map((item) => (<option key={item} value={item}>{item} 分钟</option>))}
                  </select>
                </div>
              </div>
              <div className="panel__foot">
                <button type="button" className="btn btn--ghost" onClick={() => setPanel('none')}>放弃改期</button>
                <button type="button" className="btn btn--primary" data-testid="submit-reschedule" onClick={submitReschedule} disabled={busy}>确认改期</button>
              </div>
            </div>
          )}

          {panel === 'cancel' && (
            <div className="panel" data-testid="cancel-panel">
              <div className="field">
                <label className="field__label" htmlFor="cancel-reason">取消原因（必填）</label>
                <textarea id="cancel-reason" className="textarea" rows={3} data-testid="cancel-reason" value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} />
                <p className="field__hint">取消会保留记录并进入删除线状态，客户仍可在日历上看到该时段已被占用。</p>
              </div>
              <div className="panel__foot">
                <button type="button" className="btn btn--ghost" onClick={() => setPanel('none')}>返回</button>
                <button type="button" className="btn btn--danger" data-testid="confirm-cancel" onClick={submitCancel} disabled={!cancelReady || busy}>确认取消预约</button>
              </div>
            </div>
          )}
        </div>

        <footer className="drawer__foot">
          <button type="button" className="btn btn--ghost" data-testid="check-in" onClick={checkIn} disabled={currentVisit.status !== 'scheduled' || busy}>签到</button>
          <button type="button" className="btn btn--primary" data-testid="mark-complete" onClick={() => onOpenResult(visit)} disabled={currentVisit.status === 'cancelled' || currentVisit.status === 'completed'}>
            标记完成
          </button>
          <button type="button" className="btn btn--ghost" data-testid="open-reschedule" onClick={() => setPanel(panel === 'reschedule' ? 'none' : 'reschedule')} disabled={currentVisit.status === 'cancelled'}>
            改期
          </button>
          <button type="button" className="btn btn--danger-ghost" data-testid="open-cancel" onClick={() => setPanel(panel === 'cancel' ? 'none' : 'cancel')} disabled={currentVisit.status === 'cancelled'}>
            取消预约
          </button>
        </footer>
      </section>
    </div>
  );
}