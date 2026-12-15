// index.html に書かれた時間割データから schedule.json を作る。
// 使い方: node tools/export-schedule.mjs   (時間割を更新したら実行して、schedule.json も一緒にコミット)
// schedule.json はホーム画面ウィジェットなど、外部から今日の予定を読むためのもの。
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const start = html.indexOf('const holidaysData');
const end = html.indexOf('const DOT_GLYPHS');
if (start < 0 || end < 0) throw new Error('index.html のデータ部分が見つかりません');

const data = vm.runInNewContext(
  html.slice(start, end) + ';({ holidaysData, periods, eventsData })'
);

// 同じ日・同じ題名で連続するコマは 1 つにまとめる: [開始コマ, 終了コマ, 題名, 種別]
const byDate = {};
for (const e of data.eventsData) (byDate[e.date] ??= []).push(e);
const days = {};
for (const date of Object.keys(byDate).sort()) {
  const groups = [];
  for (const e of byDate[date].sort((a, b) => a.period - b.period)) {
    const last = groups[groups.length - 1];
    if (last && last[2] === e.title && last[3] === e.category && last[1] === e.period - 1) last[1] = e.period;
    else groups.push([e.period, e.period, e.title, e.category]);
  }
  days[date] = groups;
}

const wb = html.match(/function isWinterBreak[\s\S]*?"(\d{4}-\d{2}-\d{2})"[\s\S]*?"(\d{4}-\d{2}-\d{2})"/);
const out = {
  version: 1,
  class: '4A',
  periods: Object.fromEntries(data.periods.filter(p => typeof p.num === 'number').map(p => [p.num, p.time])),
  holidays: data.holidaysData,
  winterBreak: wb ? [wb[1], wb[2]] : null,
  days,
};

const lines = ['{',
  `  "version": ${out.version},`, `  "class": ${JSON.stringify(out.class)},`,
  `  "periods": ${JSON.stringify(out.periods)},`, `  "holidays": ${JSON.stringify(out.holidays)},`,
  `  "winterBreak": ${JSON.stringify(out.winterBreak)},`,
  '  "days": {',
  Object.entries(days).map(([d, g]) => `    ${JSON.stringify(d)}: ${JSON.stringify(g)}`).join(',\n'),
  '  }', '}'];
fs.writeFileSync(new URL('../schedule.json', import.meta.url), lines.join('\n') + '\n');
console.log(`schedule.json: ${Object.keys(days).length} days`);
