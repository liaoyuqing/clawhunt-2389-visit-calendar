import dayjs from 'dayjs';
import { isoAt, mondayOf } from '../utils/week';
import type { HostOption, Lead, SpaceUnit, Visit, VisitStatus } from '../types';

export const CURRENT_USER: HostOption = { id: 'me', name: '林岚' };

export const HOSTS: HostOption[] = [
  CURRENT_USER,
  { id: 'u-2041', name: '周启' },
  { id: 'u-2077', name: '程澈' },
];

/**
 * 线索池（虚构数据）：ownerId 为 me 的 6 条是当前顾问本人名下，
 * 另外 4 条属于同事，专门用来反证「下拉只出现本人名下线索」。
 */
export const MOCK_LEADS: Lead[] = [
  { id: 'L-2026-0101', company: '云岚智造', ownerId: 'me', ownerName: '林岚', contactName: '陈女士', contactPhone: '138****2041', stage: '需求确认' },
  { id: 'L-2026-0102', company: '合川精密', ownerId: 'me', ownerName: '林岚', contactName: '许先生', contactPhone: '139****3077', stage: '方案报价' },
  { id: 'L-2026-0103', company: '北辰数据', ownerId: 'me', ownerName: '林岚', contactName: '罗女士', contactPhone: '137****5521', stage: '首次接触' },
  { id: 'L-2026-0104', company: '澄明生物', ownerId: 'me', ownerName: '林岚', contactName: '邓先生', contactPhone: '136****8812', stage: '需求确认' },
  { id: 'L-2026-0105', company: '南屿文化', ownerId: 'me', ownerName: '林岚', contactName: '苏女士', contactPhone: '135****6603', stage: '方案报价' },
  { id: 'L-2026-0106', company: '禾川新材', ownerId: 'me', ownerName: '林岚', contactName: '黎先生', contactPhone: '133****4419', stage: '首次接触' },
  { id: 'L-2026-0201', company: '鼎新物流', ownerId: 'u-2041', ownerName: '周启', contactName: '方先生', contactPhone: '130****7781', stage: '需求确认' },
  { id: 'L-2026-0202', company: '青禾食品', ownerId: 'u-2041', ownerName: '周启', contactName: '金女士', contactPhone: '131****2205', stage: '首次接触' },
  { id: 'L-2026-0203', company: '远岫能源', ownerId: 'u-2077', ownerName: '程澈', contactName: '白先生', contactPhone: '158****9032', stage: '方案报价' },
  { id: 'L-2026-0204', company: '星野教育', ownerId: 'u-2077', ownerName: '程澈', contactName: '夏女士', contactPhone: '159****1174', stage: '需求确认' },
];

/** 空间单元（虚构房态数据，接口未就绪时由 mock 提供）。 */
export const MOCK_SPACES: SpaceUnit[] = [
  { id: 'SP-A101', name: 'A-101 路演厅', floor: '1F', areaM2: 78, seats: 60 },
  { id: 'SP-A102', name: 'A-102 会客厅', floor: '1F', areaM2: 32, seats: 12 },
  { id: 'SP-B201', name: 'B-201 独立办公室', floor: '2F', areaM2: 45, seats: 10 },
  { id: 'SP-B202', name: 'B-202 会议室', floor: '2F', areaM2: 24, seats: 14 },
  { id: 'SP-C301', name: 'C-301 开放工位区', floor: '3F', areaM2: 120, seats: 40 },
  { id: 'SP-C302', name: 'C-302 洽谈间', floor: '3F', areaM2: 18, seats: 6 },
  { id: 'SP-D401', name: 'D-401 品牌展厅', floor: '4F', areaM2: 96, seats: 30 },
  { id: 'SP-D402', name: 'D-402 多功能厅', floor: '4F', areaM2: 150, seats: 90 },
];

export const CONCERN_TAGS = ['采光通风', '电梯等待', '租金预算', '停车位', '层高承重', '周边配套'];

export const DURATION_OPTIONS = [30, 60, 90, 120];

interface VisitSeed {
  day: number;
  hour: number;
  minute: number;
  duration: number;
  company: string;
  leadId: string;
  status: VisitStatus;
  hostId: string;
  visitors: number;
  spaces: string[];
}

/**
 * 一周 18 条预约，五种状态齐全（scheduled 5 / checked_in 4 / completed 4 / no_show 3 / cancelled 2）。
 * 日期以所在周周一为锚点生成，因此任何时候打开页面都能看到「本周」有数据。
 */
const VISIT_SEEDS: VisitSeed[] = [
  { day: 0, hour: 10, minute: 0, duration: 60, company: '云岚智造', leadId: 'L-2026-0101', status: 'scheduled', hostId: 'me', visitors: 4, spaces: ['SP-A101', 'SP-C301'] },
  { day: 0, hour: 14, minute: 0, duration: 90, company: '合川精密', leadId: 'L-2026-0102', status: 'completed', hostId: 'me', visitors: 6, spaces: ['SP-B201', 'SP-B202'] },
  { day: 0, hour: 16, minute: 30, duration: 30, company: '北辰数据', leadId: 'L-2026-0103', status: 'cancelled', hostId: 'me', visitors: 2, spaces: ['SP-C302'] },
  { day: 1, hour: 9, minute: 30, duration: 60, company: '澄明生物', leadId: 'L-2026-0104', status: 'checked_in', hostId: 'me', visitors: 5, spaces: ['SP-B201'] },
  { day: 1, hour: 11, minute: 0, duration: 30, company: '南屿文化', leadId: 'L-2026-0105', status: 'scheduled', hostId: 'me', visitors: 3, spaces: ['SP-C302'] },
  { day: 1, hour: 15, minute: 0, duration: 60, company: '禾川新材', leadId: 'L-2026-0106', status: 'no_show', hostId: 'u-2041', visitors: 4, spaces: ['SP-D401'] },
  { day: 2, hour: 10, minute: 0, duration: 120, company: '云岚智造', leadId: 'L-2026-0101', status: 'completed', hostId: 'me', visitors: 8, spaces: ['SP-A101', 'SP-D401'] },
  { day: 2, hour: 13, minute: 30, duration: 60, company: '合川精密', leadId: 'L-2026-0102', status: 'scheduled', hostId: 'me', visitors: 5, spaces: ['SP-B202'] },
  { day: 2, hour: 17, minute: 0, duration: 30, company: '北辰数据', leadId: 'L-2026-0103', status: 'checked_in', hostId: 'u-2077', visitors: 2, spaces: ['SP-C302'] },
  { day: 3, hour: 9, minute: 0, duration: 30, company: '澄明生物', leadId: 'L-2026-0104', status: 'no_show', hostId: 'me', visitors: 3, spaces: ['SP-B201'] },
  { day: 3, hour: 11, minute: 30, duration: 90, company: '南屿文化', leadId: 'L-2026-0105', status: 'scheduled', hostId: 'me', visitors: 6, spaces: ['SP-A101'] },
  { day: 3, hour: 14, minute: 0, duration: 60, company: '禾川新材', leadId: 'L-2026-0106', status: 'completed', hostId: 'u-2041', visitors: 4, spaces: ['SP-D402'] },
  { day: 3, hour: 18, minute: 0, duration: 60, company: '云岚智造', leadId: 'L-2026-0101', status: 'cancelled', hostId: 'me', visitors: 2, spaces: ['SP-C301'] },
  { day: 4, hour: 10, minute: 30, duration: 60, company: '合川精密', leadId: 'L-2026-0102', status: 'checked_in', hostId: 'me', visitors: 7, spaces: ['SP-B201', 'SP-B202'] },
  { day: 4, hour: 13, minute: 0, duration: 30, company: '北辰数据', leadId: 'L-2026-0103', status: 'scheduled', hostId: 'u-2077', visitors: 3, spaces: ['SP-C302'] },
  { day: 4, hour: 15, minute: 30, duration: 90, company: '澄明生物', leadId: 'L-2026-0104', status: 'completed', hostId: 'me', visitors: 5, spaces: ['SP-A101', 'SP-B201'] },
  { day: 5, hour: 10, minute: 0, duration: 60, company: '南屿文化', leadId: 'L-2026-0105', status: 'no_show', hostId: 'me', visitors: 4, spaces: ['SP-C301'] },
  { day: 5, hour: 14, minute: 0, duration: 30, company: '禾川新材', leadId: 'L-2026-0106', status: 'checked_in', hostId: 'u-2041', visitors: 2, spaces: ['SP-D401'] },
];

const HOST_NAME: Record<string, string> = { me: '林岚', 'u-2041': '周启', 'u-2077': '程澈' };

export function createDemoVisits(monday = mondayOf(new Date())): Visit[] {
  return VISIT_SEEDS.map((seed, index) => {
    const start = isoAt(monday, seed.day, seed.hour, seed.minute);
    const end = dayjs(start).add(seed.duration, 'minute').toISOString();
    const visit: Visit = {
      id: 'V-2389-' + String(index + 1).padStart(3, '0'),
      leadId: seed.leadId,
      company: seed.company,
      start,
      end,
      hostId: seed.hostId,
      hostName: HOST_NAME[seed.hostId],
      visitorCount: seed.visitors,
      spaceIds: seed.spaces,
      status: seed.status,
    };
    if (seed.status === 'cancelled') visit.cancelReason = '客户临时调整行程';
    return visit;
  });
}
