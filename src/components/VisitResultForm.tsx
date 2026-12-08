import { useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { CONCERN_TAGS } from '../mocks/visits';
import { ValidationError } from '../types';
import { countChars } from '../utils/text';
import type { IntentionLevel, Visit } from '../types';
import type { VisitsApi } from '../api/visitsApi';

interface VisitResultFormProps {
  visit: Visit;
  api: VisitsApi;
  onSubmitted: (visit: Visit) => void;
  onSkip?: () => void;
}

const SUMMARY_MIN = 20;
const LEVELS: IntentionLevel[] = ['A', 'B', 'C', 'D'];

/**
 * 到访结果登记。
 * 小结按「用户可见字符」计数（countChars，emoji 算 1 个），trim 后不足 20 字提交按钮保持禁用；
 * 服务端 submitResult 会再校验一次，前后端同一口径。
 */
export function VisitResultForm({ visit, api, onSubmitted, onSkip }: VisitResultFormProps) {
  const [intention, setIntention] = useState<IntentionLevel>('B');
  const [seats, setSeats] = useState(6);
  const [moveInMonth, setMoveInMonth] = useState('');
  const [concerns, setConcerns] = useState<string[]>([]);
  const [summary, setSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const monthOptions = useMemo(() => {
    const list: string[] = [];
    for (let index = 0; index < 6; index += 1) list.push(dayjs().add(index, 'month').format('YYYY-MM'));
    return list;
  }, []);

  const summaryLength = countChars(summary.trim());
  const tooShort = summaryLength < SUMMARY_MIN;

  function toggleConcern(tag: string) {
    setConcerns((prev) => (prev.includes(tag) ? prev.filter((item) => item !== tag) : prev.concat(tag)));
  }

  async function submit() {
    if (tooShort) return;
    setSubmitting(true);
    setError('');
    try {
      const updated = await api.submitResult({
        visitId: visit.id,
        intention,
        seats,
        moveInMonth,
        concerns,
        summary: summary.trim(),
      });
      onSubmitted(updated);
    } catch (error_) {
      if (error_ instanceof ValidationError) setError(error_.message);
      else setError('提交失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="result-form" data-testid="result-form" data-visit-id={visit.id}>
      <p className="result-form__lead">
        {visit.company} · {visit.hostName} 接待 · {visit.visitorCount} 人到访
      </p>

      <div className="field">
        <span className="field__label">意向等级</span>
        <div className="radio-row" role="radiogroup" aria-label="意向等级">
          {LEVELS.map((level) => (
            <label key={level} className={'radio' + (intention === level ? ' radio--active' : '')}>
              <input
                type="radio"
                name="intention"
                value={level}
                data-testid={'intention-' + level}
                checked={intention === level}
                onChange={() => setIntention(level)}
              />
              <span className="radio__box">{level}</span>
              <span className="radio__text">{level} 级意向</span>
            </label>
          ))}
        </div>
      </div>

      <div className="field-row">
        <div className="field">
          <label className="field__label" htmlFor="result-seats">意向工位数</label>
          <input
            id="result-seats"
            type="number"
            min={0}
            max={200}
            className="input"
            data-testid="seats-input"
            value={seats}
            onChange={(event) => setSeats(Math.max(0, Number(event.target.value) || 0))}
          />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="result-month">意向入驻月份</label>
          <select id="result-month" className="input" data-testid="month-select" value={moveInMonth} onChange={(event) => setMoveInMonth(event.target.value)}>
            <option value="">暂未确定</option>
            {monthOptions.map((month) => (
              <option key={month} value={month}>{month}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="field">
        <span className="field__label">顾虑标签（多选）</span>
        <div className="tag-grid">
          {CONCERN_TAGS.map((tag) => (
            <label key={tag} className={'tag-check' + (concerns.includes(tag) ? ' tag-check--on' : '')}>
              <input type="checkbox" data-testid={'concern-' + tag} checked={concerns.includes(tag)} onChange={() => toggleConcern(tag)} />
              <span>{tag}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="field">
        <label className="field__label" htmlFor="result-summary">到访小结（不少于 {SUMMARY_MIN} 字）</label>
        <textarea
          id="result-summary"
          className="textarea"
          data-testid="summary-input"
          rows={5}
          value={summary}
          onChange={(event) => setSummary(event.target.value)}
          aria-describedby="summary-hint"
        />
        <div className="field__foot">
          <span className={'counter' + (tooShort ? ' counter--warn' : ' counter--ok')} data-testid="summary-counter">
            {summaryLength}/{SUMMARY_MIN}
          </span>
          <span className="field__hint" id="summary-hint" data-testid="summary-hint">
            {tooShort ? '还需 ' + (SUMMARY_MIN - summaryLength) + ' 字才能提交' : '字数已达标，可提交结果'}
          </span>
        </div>
      </div>

      {error && <div className="alert alert--error" data-testid="result-error" role="alert">{error}</div>}

      <footer className="drawer__foot drawer__foot--inline">
        {onSkip && (
          <button type="button" className="btn btn--ghost" onClick={onSkip}>稍后登记</button>
        )}
        <button type="button" className="btn btn--primary" data-testid="submit-result" onClick={submit} disabled={tooShort || submitting}>
          {submitting ? '提交中' : '提交结果'}
        </button>
      </footer>
    </div>
  );
}
