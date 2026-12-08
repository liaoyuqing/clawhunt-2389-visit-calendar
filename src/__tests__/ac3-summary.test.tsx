import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { VisitResultForm } from '../components/VisitResultForm';
import { makeApi, makeVisit } from '../test/fixtures';
import { countChars } from '../utils/text';

const SUMMARY_TEXT = '客户看了三楼，觉得采光不错，但对电梯等待时间有顾虑，希望下月再来一次';

function fillSummary(value: string) {
  fireEvent.change(screen.getByTestId('summary-input'), { target: { value } });
}

function renderForm(api = makeApi()) {
  const onSubmitted = vi.fn();
  render(<VisitResultForm visit={makeVisit({ status: 'checked_in' })} api={api} onSubmitted={onSubmitted} />);
  return { onSubmitted };
}

describe('AC3 到访小结少于 20 字时无法提交结果登记', () => {
  it('空白表单提交按钮禁用，输入 19 字仍禁用，补到 20 字才可用', () => {
    renderForm();
    const submit = screen.getByTestId('submit-result');
    expect(submit).toBeDisabled();
    expect(screen.getByTestId('summary-counter')).toHaveTextContent('0/20');

    fillSummary(Array.from(SUMMARY_TEXT).slice(0, 19).join(''));
    expect(submit).toBeDisabled();
    expect(screen.getByTestId('summary-counter')).toHaveTextContent('19/20');
    expect(screen.getByTestId('summary-hint')).toHaveTextContent('还需 1 字');

    fillSummary(Array.from(SUMMARY_TEXT).slice(0, 20).join(''));
    expect(submit).toBeEnabled();
    expect(screen.getByTestId('summary-hint')).toHaveTextContent('字数已达标');
  });

  it('20 字时提交会把完整小结交给接口，并回调已登记的预约', async () => {
    const api = makeApi({ submitResult: vi.fn(async () => makeVisit({ status: 'completed' })) });
    const { onSubmitted } = renderForm(api);
    const twenty = Array.from(SUMMARY_TEXT).slice(0, 20).join('');
    fillSummary(twenty);
    await userEvent.click(screen.getByTestId('submit-result'));
    await waitFor(() => expect(onSubmitted).toHaveBeenCalledTimes(1));
    expect(api.submitResult).toHaveBeenCalledWith(expect.objectContaining({ summary: twenty }));
  });

  it('首尾空格不计入字数：18 字加空格仍然禁用', () => {
    renderForm();
    fillSummary('   ' + Array.from(SUMMARY_TEXT).slice(0, 18).join('') + '     ');
    expect(screen.getByTestId('summary-counter')).toHaveTextContent('18/20');
    expect(screen.getByTestId('submit-result')).toBeDisabled();
  });

  it('emoji 与中文混排按字符计数：19 个 emoji 禁用，20 个可用', () => {
    renderForm();
    fillSummary('🙂'.repeat(19));
    expect(screen.getByTestId('summary-counter')).toHaveTextContent('19/20');
    expect(screen.getByTestId('submit-result')).toBeDisabled();
    fillSummary('🙂'.repeat(20));
    expect(screen.getByTestId('summary-counter')).toHaveTextContent('20/20');
    expect(screen.getByTestId('submit-result')).toBeEnabled();
  });

  it('10 个 emoji 的 UTF-16 码元是 20，但按码点只算 10 字，提交仍被拒', () => {
    renderForm();
    const emoji = '😀'.repeat(10);
    expect(emoji.length).toBe(20);
    expect(countChars(emoji)).toBe(10);
    fillSummary(emoji);
    expect(screen.getByTestId('summary-counter')).toHaveTextContent('10/20');
    expect(screen.getByTestId('summary-hint')).toHaveTextContent('还需 10 字才能提交');
    expect(screen.getByTestId('submit-result')).toBeDisabled();
  });

  it('20 个汉字刚好达标，计数 20/20 且提交带上原文', async () => {
    const api = makeApi({ submitResult: vi.fn(async () => makeVisit({ status: 'completed' })) });
    renderForm(api);
    const han = '客户要看采光与层高，下周再来实地复看工位';
    expect(countChars(han)).toBe(20);
    fillSummary(han);
    expect(screen.getByTestId('summary-counter')).toHaveTextContent('20/20');
    const submit = screen.getByTestId('submit-result');
    expect(submit).toBeEnabled();
    await userEvent.click(submit);
    await waitFor(() => expect(api.submitResult).toHaveBeenCalledWith(expect.objectContaining({ summary: han })));
  });

  it('禁用状态下点击不会调用提交接口', async () => {
    const api = makeApi();
    renderForm(api);
    fillSummary(Array.from(SUMMARY_TEXT).slice(0, 10).join(''));
    await userEvent.click(screen.getByTestId('submit-result'));
    expect(api.submitResult).not.toHaveBeenCalled();
  });
});
