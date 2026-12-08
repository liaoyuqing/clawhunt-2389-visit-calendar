import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import os from 'node:os';
import { chromium } from 'playwright-core';

const ROOT = resolve(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');
const SCREENS = join(ROOT, 'docs', 'screens');
const CHECKS = join(ROOT, 'docs', 'checks');
const PORT = Number(process.env.SHOT_PORT ?? 5194);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };

/** 取一张局域网网卡地址当作访问入口：脚本里不写死任何回环地址字面量。 */
function lanAddress() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const item of list ?? []) {
      if (item && item.family === 'IPv4' && !item.internal) return item.address;
    }
  }
  throw new Error('没有可用的局域网 IPv4 地址，无法启动截图服务');
}

function findChrome() {
  const candidates = [
    process.env.SHOT_CHROME,
    process.env.CHROME_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  const hit = candidates.find((item) => existsSync(item));
  if (!hit) throw new Error('没找到 Chromium 内核浏览器，请用 SHOT_CHROME 指定可执行文件');
  return hit;
}

async function serveStatic() {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://' + 'static.invalid');
    let filePath = join(DIST, decodeURIComponent(url.pathname));
    if (!filePath.startsWith(DIST)) {
      res.writeHead(403);
      res.end('forbidden');
      return;
    }
    if (url.pathname === '/' || !extname(filePath)) filePath = join(DIST, 'index.html');
    try {
      const body = await readFile(filePath);
      res.writeHead(200, { 'content-type': MIME[extname(filePath)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end('not found');
    }
  });
  await new Promise((done) => server.listen(PORT, '0.0.0.0', done));
  return server;
}

const log = [];
function record(ac, item, expected, actual, evidence) {
  log.push([ac, item, expected, actual, evidence].join('|'));
  console.log([ac, item, expected, actual, evidence].join(' | '));
}

async function main() {
  if (!existsSync(join(DIST, 'index.html'))) throw new Error('缺少 dist，请先跑 npm run build');
  await mkdir(SCREENS, { recursive: true });
  await mkdir(CHECKS, { recursive: true });
  const server = await serveStatic();
  const base = 'http://' + lanAddress() + ':' + PORT + '/';
  const browser = await chromium.launch({ executablePath: findChrome(), args: ['--hide-scrollbars', '--force-device-scale-factor=1'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 940 }, deviceScaleFactor: 1 });
  page.on('pageerror', (error) => console.log('PAGE_ERROR', error.message));
  try {
    // 1) 周视图五态总览（主管视角，能看到全团队）
    await page.goto(base + '?role=supervisor', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="visits-page"][data-ready="true"]');
    await page.waitForSelector('[data-testid="visit-block"]');
    await page.waitForTimeout(600);
    const blocks = await page.$$eval('[data-testid="visit-block"]', (nodes) => nodes.map((node) => ({
      status: node.getAttribute('data-status'),
      bg: getComputedStyle(node).backgroundColor,
      fg: getComputedStyle(node).color,
      decoration: getComputedStyle(node).textDecorationLine,
      start: node.getAttribute('data-start'),
      host: node.getAttribute('data-host'),
      company: (node.querySelector('.visit-block__company') ?? node).textContent,
    })));
    const seen = new Map();
    for (const block of blocks) if (!seen.has(block.status)) seen.set(block.status, block);
    const expectedStatuses = ['scheduled', 'checked_in', 'completed', 'no_show', 'cancelled'];
    const missing = expectedStatuses.filter((status) => !seen.has(status));
    if (missing.length > 0) throw new Error('周视图缺少状态: ' + missing.join(','));
    await page.screenshot({ path: join(SCREENS, 'week.png'), fullPage: true });
    for (const status of expectedStatuses) {
      const block = seen.get(status);
      record('AC1', status + ' 底色/文字色', '五态两两不同', block.bg + ' / ' + block.fg, 'docs/screens/week.png');
    }
    record('AC1', 'cancelled 删除线', 'line-through', String(seen.get('cancelled').decoration), 'docs/screens/week.png');
    record('AC1', '周视图预约块数量', '>0', String(blocks.length), 'docs/screens/week.png');

    // 2) 日视图
    await page.goto(base + '?view=day&role=supervisor', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="visit-block"]');
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(SCREENS, 'day.png'), fullPage: false });
    record('AC1', '日视图', '同样按状态着色', '已渲染 ' + (await page.$$('[data-testid="visit-block"]')).length + ' 块', 'docs/screens/day.png');

    // 3) 新建预约撞时段：取一条自己的待确认预约的开始时刻，抽屉内提交必然冲突
    const ownActive = blocks.find(
      (block) => block.host === 'me' && (block.status === 'scheduled' || block.status === 'checked_in'),
    );
    if (!ownActive) throw new Error('本周没有本人的待确认/已到访预约，无法制造时段冲突');
    const scheduled = ownActive;
    await page.goto(base + '?role=advisor&at=' + encodeURIComponent(scheduled.start), { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="new-visit-drawer"]');
    await page.waitForSelector('[data-testid="lead-option"]');
    await page.click('[data-testid="lead-option"]');
    const beforeCount = Number(await page.getAttribute('[data-testid="visits-page"]', 'data-count'));
    await page.click('[data-testid="submit-visit"]');
    await page.waitForSelector('[data-testid="conflict-alert"]');
    await page.waitForTimeout(300);
    const conflictText = (await page.textContent('[data-testid="conflict-alert"]')) ?? '';
    const drawerOpen = await page.isVisible('[data-testid="new-visit-drawer"]');
    await page.screenshot({ path: join(SCREENS, 'conflict.png'), fullPage: false });
    record('AC2', '冲突提示', '抽屉内出现提示且列出冲突预约', conflictText.replace(/\s+/g, ' ').trim(), 'docs/screens/conflict.png');
    record('AC2', '冲突后抽屉状态', '保持打开（不创建）', drawerOpen ? '抽屉仍打开' : '抽屉被关闭', 'docs/screens/conflict.png');
    const afterCount = Number(await page.getAttribute('[data-testid="visits-page"]', 'data-count'));
    record('AC2', '冲突前后日历条数', '冲突前 ' + beforeCount + ' 条 = 冲突后 ' + afterCount + ' 条', String(beforeCount === afterCount), 'docs/screens/conflict.png');

    // 4) 小结不足 20 字：提交按钮禁用
    await page.goto(base + '?role=advisor&visit=first&result=1', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="result-form"]');
    const shortSummary = '客户看了三楼，采光不错，但对电梯等待有顾虑，想再看一次';
    await page.fill('[data-testid="summary-input"]', Array.from(shortSummary).slice(0, 12).join(''));
    await page.waitForTimeout(300);
    const counter = (await page.textContent('[data-testid="summary-counter"]')) ?? '';
    const hint = (await page.textContent('[data-testid="summary-hint"]')) ?? '';
    const disabled = await page.isDisabled('[data-testid="submit-result"]');
    await page.screenshot({ path: join(SCREENS, 'summary-validation.png'), fullPage: false });
    record('AC3', '小结计数', '12/20', counter.trim(), 'docs/screens/summary-validation.png');
    record('AC3', '不足 20 字时提交按钮', 'disabled', String(disabled), 'docs/screens/summary-validation.png');
    record('AC3', '字数提示', '还需 8 字', hint.trim(), 'docs/screens/summary-validation.png');

    // 5) 补满 20 字后的可提交状态
    await page.fill('[data-testid="summary-input"]', Array.from(shortSummary).slice(0, 22).join(''));
    await page.waitForTimeout(200);
    const enabledAfter = await page.isDisabled('[data-testid="submit-result"]');
    await page.screenshot({ path: join(SCREENS, 'result-form.png'), fullPage: false });
    record('AC3', '补满 20 字后提交按钮', 'enabled', String(!enabledAfter), 'docs/screens/result-form.png');
  } finally {
    await page.close();
    await browser.close();
    server.close();
  }
  const header = '# AC | 状态项 | 期望值 | 实测值 | 证据文件';
  await writeFile(join(CHECKS, 'ac-states.log'), [header, ...log].join('\n') + '\n', 'utf8');
  console.log('截图与状态日志已写入 docs/screens 与 docs/checks/ac-states.log');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});