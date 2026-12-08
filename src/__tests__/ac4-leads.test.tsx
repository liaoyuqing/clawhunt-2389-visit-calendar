import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NewVisitDrawer } from '../components/NewVisitDrawer';
import { createMockApi } from '../api/visitsApi';
import { fetchMyLeads } from '../api/leads';
import { CURRENT_USER, HOSTS, MOCK_LEADS } from '../mocks/visits';

const OTHER_COMPANIES = MOCK_LEADS.filter((lead) => lead.ownerId !== 'me').map((lead) => lead.company);
const OWN_COUNT = MOCK_LEADS.filter((lead) => lead.ownerId === 'me').length;

/** 先建 spy 再渲染，保证默认那次搜索也被记录到断言里。 */
function setup() {
  const api = createMockApi();
  const searchLeads = vi.spyOn(api, 'searchLeads');
  const createVisit = vi.spyOn(api, 'createVisit');
  render(
    <NewVisitDrawer
      visible
      api={api}
      currentUser={CURRENT_USER}
      hosts={HOSTS}
      initialStart={new Date(2026, 2, 9, 15, 0).toISOString()}
      onClose={vi.fn()}
      onCreated={vi.fn()}
    />,
  );
  return { api, searchLeads, createVisit };
}

describe('AC4 新建预约的线索下拉只出现本人名下线索', () => {
  it('打开抽屉只列出本人名下 6 条线索，同事的线索一条都不出现', async () => {
    setup();
    await waitFor(() => expect(screen.getAllByTestId('lead-option')).toHaveLength(OWN_COUNT));
    const options = screen.getAllByTestId('lead-option');
    expect(options).toHaveLength(6);
    const joined = options.map((option) => option.textContent ?? '').join(' | ');
    OTHER_COMPANIES.forEach((company) => {
      expect(joined).not.toContain(company);
    });
    expect(screen.getByTestId('lead-scope')).toHaveTextContent('共 6 条本人名下线索');
  });

  it('搜索请求固定带 ownerId=me，关键字再叠加也不放开数据范围', async () => {
    const { searchLeads } = setup();
    await waitFor(() => expect(screen.getAllByTestId('lead-option')).toHaveLength(6));
    expect(searchLeads).toHaveBeenCalledWith(expect.objectContaining({ ownerId: 'me' }));

    await userEvent.type(screen.getByTestId('lead-search'), '云岚');
    await waitFor(() => expect(searchLeads).toHaveBeenCalledWith(expect.objectContaining({ keyword: '云岚', ownerId: 'me' })));
    await waitFor(() => expect(screen.getAllByTestId('lead-option')).toHaveLength(1));
    expect(screen.getByTestId('lead-option')).toHaveTextContent('云岚智造');
  });

  it('搜索同事的线索时结果为空并提示未找到本人名下线索', async () => {
    setup();
    await waitFor(() => expect(screen.getAllByTestId('lead-option')).toHaveLength(6));
    await userEvent.type(screen.getByTestId('lead-search'), '鼎新');
    await waitFor(() => expect(screen.getByTestId('lead-empty')).toHaveTextContent('未找到本人名下线索'));
    expect(screen.queryAllByTestId('lead-option')).toHaveLength(0);
  });

  it('选中的线索必须是本人名下，创建请求里不会带上他人线索 id', async () => {
    const { createVisit } = setup();
    await waitFor(() => expect(screen.getAllByTestId('lead-option')).toHaveLength(6));
    await userEvent.click(screen.getAllByTestId('lead-option')[2]);
    await userEvent.click(screen.getByTestId('submit-visit'));
    await waitFor(() => expect(createVisit).toHaveBeenCalledTimes(1));
    const payload = createVisit.mock.calls[0][0] as { leadId: string };
    const ownIds = MOCK_LEADS.filter((lead) => lead.ownerId === 'me').map((lead) => lead.id);
    expect(ownIds).toContain(payload.leadId);
  });

  it('数据层按 ownerId 过滤：不同顾问条数不同，响应里不含他人线索 id', async () => {
    const mine = await fetchMyLeads('me');
    const colleague = await fetchMyLeads('u-2041');
    const foreignIds = MOCK_LEADS.filter((lead) => lead.ownerId !== 'me').map((lead) => lead.id);
    expect(mine).toHaveLength(6);
    expect(colleague).toHaveLength(2);
    expect(mine.length).not.toBe(colleague.length);
    mine.forEach((lead) => {
      expect(lead.ownerId).toBe('me');
      expect(foreignIds).not.toContain(lead.id);
    });
    expect(colleague.every((lead) => lead.ownerId === 'u-2041')).toBe(true);
  });

  it('关键字只在本人线索内匹配，搜同事的客户名返回空数组', async () => {
    expect(await fetchMyLeads('me', '云岚')).toHaveLength(1);
    expect(await fetchMyLeads('me', '鼎新')).toHaveLength(0);
    expect(await fetchMyLeads('u-2077', '鼎新')).toHaveLength(0);
    const colleagueRows = await fetchMyLeads('u-2077');
    expect(colleagueRows.map((lead) => lead.company)).not.toContain('鼎新物流');
  });
});
