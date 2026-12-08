import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { VisitDetailDrawer } from '../components/VisitDetailDrawer';
import { SlotConflictError } from '../types';
import { makeApi, makeVisit } from '../test/fixtures';

const SPACES = [{ id: 'SP-A101', name: 'A-101 路演厅', floor: '1F', areaM2: 78, seats: 60 }];

function renderDetail(api = makeApi(), visit = makeVisit({ status: 'scheduled' })) {
  const onChanged = vi.fn();
  const onOpenResult = vi.fn();
  render(
    <VisitDetailDrawer
      visible
      visit={visit}
      api={api}
      spaces={SPACES}
      onClose={vi.fn()}
      onChanged={onChanged}
      onOpenResult={onOpenResult}
    />,
  );
  return { onChanged, onOpenResult };
}

describe('预约详情抽屉的签到、改期与取消', () => {
  it('待确认的预约可以签到，签到后状态交给上层刷新', async () => {
    const api = makeApi({ checkIn: vi.fn(async () => makeVisit({ status: 'checked_in' })) });
    const { onChanged } = renderDetail(api);
    const button = screen.getByTestId('check-in');
    expect(button).toBeEnabled();
    await userEvent.click(button);
    expect(api.checkIn).toHaveBeenCalledWith('V-T-001');
    expect(onChanged).toHaveBeenCalledWith(expect.objectContaining({ status: 'checked_in' }));
  });

  it('已取消的预约不能再签到或改期', () => {
    renderDetail(makeApi(), makeVisit({ status: 'cancelled', cancelReason: '客户临时调整行程' }));
    expect(screen.getByTestId('check-in')).toBeDisabled();
    expect(screen.getByTestId('open-reschedule')).toBeDisabled();
    expect(screen.getByTestId('open-cancel')).toBeDisabled();
  });

  it('取消原因少于 2 个字时确认按钮禁用，填写后才调用取消接口', async () => {
    const api = makeApi({ cancel: vi.fn(async (visitId: string) => makeVisit({ id: visitId, status: 'cancelled', cancelReason: '客户改期' })) });
    const { onChanged } = renderDetail(api);
    await userEvent.click(screen.getByTestId('open-cancel'));
    const confirm = screen.getByTestId('confirm-cancel');
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByTestId('cancel-reason'), '客户改期');
    expect(confirm).toBeEnabled();
    await userEvent.click(confirm);
    expect(api.cancel).toHaveBeenCalledWith('V-T-001', '客户改期');
    expect(onChanged).toHaveBeenCalledWith(expect.objectContaining({ status: 'cancelled' }));
  });

  it('改期撞上已有预约时在面板内提示冲突，且不改动原预约', async () => {
    const api = makeApi({
      reschedule: vi.fn(async () => {
        throw new SlotConflictError([
          { company: '北辰数据', start: new Date(2026, 2, 9, 16, 0).toISOString(), end: new Date(2026, 2, 9, 17, 0).toISOString() },
        ]);
      }),
    });
    const { onChanged } = renderDetail(api);
    await userEvent.click(screen.getByTestId('open-reschedule'));
    await userEvent.click(screen.getByTestId('submit-reschedule'));
    const alert = await screen.findByTestId('reschedule-conflict');
    expect(alert).toHaveTextContent('目标时段冲突');
    expect(alert).toHaveTextContent('北辰数据');
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('标记完成把当前预约交给结果登记抽屉', async () => {
    const { onOpenResult } = renderDetail();
    await userEvent.click(screen.getByTestId('mark-complete'));
    expect(onOpenResult).toHaveBeenCalledWith(expect.objectContaining({ id: 'V-T-001' }));
  });
});
