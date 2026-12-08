import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NewVisitDrawer } from '../components/NewVisitDrawer';
import { SlotConflictError } from '../types';
import { CURRENT_USER, HOSTS } from '../mocks/visits';
import { makeApi, makeVisit, OWN_LEADS } from '../test/fixtures';

const START = new Date(2026, 2, 9, 14, 0);
const CONFLICT = [
  { company: '合川精密', start: new Date(2026, 2, 9, 14, 0).toISOString(), end: new Date(2026, 2, 9, 15, 0).toISOString() },
];

function renderDrawer(api: ReturnType<typeof makeApi>, handlers: { onCreated?: () => void; onClose?: () => void } = {}) {
  const onCreated = handlers.onCreated ?? vi.fn();
  const onClose = handlers.onClose ?? vi.fn();
  render(
    <NewVisitDrawer
      visible
      api={api}
      currentUser={CURRENT_USER}
      hosts={HOSTS}
      initialStart={START.toISOString()}
      onClose={onClose}
      onCreated={onCreated}
    />,
  );
  return { onCreated, onClose };
}

describe('AC2 时段冲突时抽屉内提示且预约未被创建', () => {
  it('409 冲突后提示冲突双方、抽屉保持打开、用户输入不丢、不自动重试', async () => {
    const api = makeApi({
      searchLeads: vi.fn(async () => OWN_LEADS),
      createVisit: vi.fn(async () => {
        throw new SlotConflictError(CONFLICT);
      }),
    });
    const { onCreated, onClose } = renderDrawer(api);

    await waitFor(() => expect(screen.getAllByTestId('lead-option')).toHaveLength(2));
    await userEvent.click(screen.getAllByTestId('lead-option')[0]);
    await userEvent.click(screen.getByTestId('submit-visit'));

    const alert = await screen.findByTestId('conflict-alert');
    expect(alert).toHaveTextContent('时段冲突');
    expect(alert).toHaveTextContent('合川精密');
    expect(alert).toHaveTextContent('未创建');

    expect(api.createVisit).toHaveBeenCalledTimes(1);
    expect((screen.getByTestId('time-select') as HTMLSelectElement).value).toBe('14:00');
    expect(screen.getByTestId('new-visit-drawer')).toBeInTheDocument();
    expect(onCreated).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();

    // 等待一段时间确认没有自动重发请求（重试会把用户的选择替掉，也会产生脏数据）
    await new Promise((resolve) => {
      setTimeout(resolve, 150);
    });
    expect(api.createVisit).toHaveBeenCalledTimes(1);
  });

  it('改成空闲时段后再次提交才发第二次请求，成功创建并关闭抽屉', async () => {
    const createVisit = vi
      .fn()
      .mockRejectedValueOnce(new SlotConflictError(CONFLICT))
      .mockResolvedValueOnce(makeVisit({ id: 'V-T-NEW', start: new Date(2026, 2, 9, 16, 0).toISOString() }));
    const api = makeApi({ searchLeads: vi.fn(async () => OWN_LEADS), createVisit });
    const { onCreated, onClose } = renderDrawer(api);

    await waitFor(() => expect(screen.getAllByTestId('lead-option')).toHaveLength(2));
    await userEvent.click(screen.getAllByTestId('lead-option')[0]);
    await userEvent.click(screen.getByTestId('submit-visit'));
    await screen.findByTestId('conflict-alert');

    await userEvent.selectOptions(screen.getByTestId('time-select'), '16:00');
    await userEvent.click(screen.getByTestId('submit-visit'));

    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(api.createVisit).toHaveBeenCalledTimes(2);
    const secondCall = (api.createVisit as unknown as { mock: { calls: unknown[][] } }).mock.calls[1][0] as { start: string };
    expect(new Date(secondCall.start).getHours()).toBe(16);
  });

  it('没有选择线索时不发创建请求，只给表单提示', async () => {
    const api = makeApi({ searchLeads: vi.fn(async () => OWN_LEADS) });
    renderDrawer(api);
    await waitFor(() => expect(screen.getAllByTestId('lead-option')).toHaveLength(2));
    await userEvent.click(screen.getByTestId('submit-visit'));
    expect(await screen.findByTestId('form-error')).toHaveTextContent('请选择本人名下线索');
    expect(api.createVisit).not.toHaveBeenCalled();
  });
});
