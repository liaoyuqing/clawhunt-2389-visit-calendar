import { MOCK_LEADS } from '../mocks/visits';
import type { Lead } from '../types';

/**
 * 线索范围在数据层收口：先按 ownerId 过滤，再匹配关键字，响应里只会出现本人名下线索。
 * 页面下拉只消费本函数的返回值，DOM 与网络层都拿不到他人的 lead id；
 * 接真实后端时把函数体替换为带鉴权的 HTTP 调用，组件与测试不用改。
 */
export async function fetchMyLeads(ownerId: string, keyword = ''): Promise<Lead[]> {
  const trimmed = keyword.trim();
  const own = MOCK_LEADS.filter((lead) => lead.ownerId === ownerId);
  const matched = trimmed
    ? own.filter((lead) => lead.company.includes(trimmed) || lead.contactName.includes(trimmed))
    : own;
  return matched.slice(0, 20);
}
