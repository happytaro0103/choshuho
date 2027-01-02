// 国税徴収法。今の画面は、住所ではなく履歴の中に覚える（go の上の説明）。学習記録は localStorage の choshuho に入れる。
'use strict';
(() => {
const KEY = 'choshuho', $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], V = $('#v');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
/* 条文番号を、e-Gov法令検索のその条・項・号へのリンクにする。徴収法と施行令は、このアプリが合わせている2027年4月1日施行の版を開く */
const LAWS = { 法: '334AC0000000147/20270401_508AC0000000012', 令: '334CO0000000329/20270401_508CO0000000097', 規則: '337M50000040031/20270401_508M60000040020', 通則法: '337AC0000000066', 通則令: '337CO0000000135', 民法: '129AC0000000089', 所得税法: '340AC0000000033', 信託法: '418AC0000000108', 刑法: '140AC0000000045', 滞調法: '332AC0000000094' };
const KAN = '一二三四五六七八九十', kan = t => { const [a, b] = t.includes('十') ? t.split('十') : [null, t]; return (a == null ? 0 : (a ? KAN.indexOf(a) + 1 : 1) * 10) + (b ? KAN.indexOf(b) + 1 : 0); };
const TOK = `第?\\d+(?:の\\d+(?![\\dつ号人点回種項]))*(?![\\d,]|[万円年月日項号つ人回問分％%点])条?(?:[〜・]?[①-⑳]|[〜・]?[${KAN}]+(?!\\p{sc=Han}))*(?:ただし書|かっこ書|後段|各号)?`;
let REF = /(?!)/gu; try{ REF = new RegExp(`(?<!\\p{sc=Han})(国税通則法|通則法|通則令|滞調法|所得税法|信託法|民法|刑法|規則|法|令)(${TOK}(?:(?:[・〜]|から(?=\\d+条))${TOK})*)`, 'gu'); }catch(e){}   // 前の文字を見る書き方が使えない古い iPhone（iOS 16.3 以前）では、リンクを付けずに動かす
const ref = h => h.replace(REF, (_, law, body) => { const l = law === '国税通則法' ? '通則法' : law; let first = law;
  return body.replace(new RegExp(TOK, 'gu'), t => { const n = t.match(/\d+(?:の\d+(?![\dつ号人点回種項]))*/)[0].replace(/の/g, '_'), p = t.match(/[①-⑳]/), i = t.match(new RegExp(`[${KAN}]+`)), at = '#Mp-At_' + n + (p || i ? '-Pr_' + (p ? p[0].charCodeAt(0) - 0x245f : 1) : '') + (i ? '-It_' + kan(i[0]) : '');
    const a = `<a href="https://laws.e-gov.go.jp/law/${LAWS[l]}${at}" target="_blank" rel="noopener">${first}${t}</a>`; first = ''; return a; }); });
const bold = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');   // 問題文など、リンクを付けない所
const rf = h => Doc.link(ref(h), DATA.docs);   // 条文番号と、基本通達の番号（doc.js）をリンクにする
const rich = s => rf(bold(s));
const by = (a, id) => a.find(x => x.id === id);
const today = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };

/* ---------- 学習記録 ----------
   items[id] = { c:回数, k:正解数, l:最後の結果(0 もう一度・0.5 難しい・1 正解か簡単), d:最後に解いた日, ほかは srs.js（次に出す日など） }
   calc[id]：items と同じ形   past[id] は newSheet の所に書いてある   r: 記録の形の番号（形を変えたら増やす）
   exam:自分で選んだ試験日（空なら自動。exam.js）   full:カードを全部隠すか   clk:過去問の時計 { id, end:終わる時刻, left:止めたときの残り(ミリ秒), g:1回分を解き終えて、採点しているか }   go:過去問を「始める」を押した日 { 問題の id（構成だけは後ろに b）: 日 }
   look:外観モード   range:絞り込む重要度   time:時間制限   pin:自分で選んだ分野（AB- か C- と分野の id）   fit:復習の日を合わせてある試験日
   days[日] = { c:解いた数, k:正解数, m:新しく定着した数, p:採点した過去問 }
   pt[要点の id] = 要点の問題を終えた項目の、間違えたままの問題の番号の一覧（なければ空の一覧）
   intro: 「はじめに」 { d:終えた章の番号（0から）, s:始めたか, off:案内を出さないか, w:スワイプでめくったことがあるか } */
const APP = 'choshuho', blank = () => ({ app: APP, v: 1, r: 3, pin: '', look: 'auto', exam: '', fit: '', full: false, range: 'ABC', clk: null, go: {}, time: { quiz: '0', calc: '0', cards: '0' }, items: {}, calc: {}, past: {}, days: {}, pt: {}, intro: { d: [], s: false, off: false, w: false } });
const num = (x, lo, hi) => typeof x === 'number' && isFinite(x) ? Math.min(hi, Math.max(lo, x)) : lo;
/* 過去問の1枚分の記録。a: 答案、m・h・n: 書けた・一部・書けなかった項目、w: 書けなかった理由、f: 採点を記録したか、s・d: 前回の点と日。
   「構成だけ」の練習は、同じ形で z に入れる（答案を書いた記録と混ざらないように）。b は「構成だけ」を選んでいる印 */
const newSheet = () => ({ a: '', m: [], h: [], n: [], w: {} });
function sheet(x){
  const y = newSheet(), it = n => Number.isInteger(n) && n >= 0 && n < 50; if(typeof x.a === 'string') y.a = x.a.slice(0, 20000); if(typeof x.memo === 'string' && x.memo) y.memo = x.memo.slice(0, 5000);
  for(const g of 'mhn') if(Array.isArray(x[g])) y[g] = x[g].filter(it);
  Object.entries(x.w && typeof x.w === 'object' ? x.w : {}).forEach(([i, v]) => { if(it(+i) && ['a', 'b', 'c'].includes(v)) y.w[i] = v; });
  if(typeof x.s === 'number'){ y.s = num(x.s, 0, 50); y.d = num(x.d, 0, 1e6); if(x.f === true) y.f = true; } return y;
}
// 前の形（r がない記録）。「構成だけ」の点は q に、印は答案の印と同じ所に入っていた。採点を記録した印（f）がないものもある
function oldPast(k, x, y){
  const p = DATA.past.find(p => p.id === k), q = Array.isArray(x.q) && x.q.length === 2 && x.q.every(n => typeof n === 'number') ? x.q : null;
  if(q){ y.z = { ...newSheet(), s: num(q[0], 0, 50), d: num(q[1], 0, 1e6) }; if(x.b === true && x.f === true){ for(const g of 'amhnw'){ y.z[g] = y[g]; y[g] = newSheet()[g]; } y.z.f = true; delete y.f; } }
  if(p && y.s != null && !y.f && !(y.z && y.z.f)){ const all = y.m.length + y.h.length + y.n.length; if(!('n' in x) ? all : all === p.points.length){ y.f = true; y.n = p.points.map((_, i) => i).filter(i => !y.m.includes(i) && !y.h.includes(i)); } }
}
function clean(o){                                       // 読み込んだ記録から、決まった形のものだけを取り出す
  if(!o || typeof o !== 'object' || o.app !== APP || o.v !== 1) return null;
  const d = blank(), each = (src, f) => Object.entries(src && typeof src === 'object' ? src : {}).forEach(([k, x]) => { if(/^[a-z0-9]{1,12}$/.test(k) && x && typeof x === 'object') f(k, x); });
  if(['auto', 'a', 'b'].includes(o.look)) d.look = o.look;
  if(typeof o.exam === 'string' && /^(20\d\d-\d\d-\d\d)?$/.test(o.exam)) d.exam = o.exam;
  if(typeof o.fit === 'string' && o.fit.length < 11) d.fit = o.fit;
  d.full = o.full === true;
  if(typeof o.pin === 'string' && /^(AB|C)-[a-z0-9]{1,12}$/.test(o.pin)) d.pin = o.pin;
  if(typeof o.range === 'string' && /^(?=.)A?B?C?$/.test(o.range)) d.range = o.range;
  if(o.intro && typeof o.intro === 'object'){ const x = o.intro; if(Array.isArray(x.d)) d.intro.d = DATA.intro.map((_, i) => i).filter(i => x.d.includes(i)); d.intro.s = x.s === true; d.intro.off = x.off === true; d.intro.w = x.w === true; }
  if(o.clk && typeof o.clk.id === 'string' && /^[a-z0-9]{1,12}$/.test(o.clk.id)) d.clk = { id: o.clk.id, end: num(o.clk.end, 0, 1e14), left: num(o.clk.left, 0, 72e5), ...(o.clk.g ? { g: 1 } : {}) };
  for(const k in d.time) if(o.time && timeOk(k, o.time[k])) d.time[k] = o.time[k];
  each(o.items, (k, x) => d.items[k] = SRS.clean(x));
  each(o.calc, (k, x) => { d.calc[k] = SRS.clean(x); });
  each(o.days, (k, x) => { if(/^\d{1,6}$/.test(k)) d.days[k] = { c: num(x.c, 0, 1e6), k: num(x.k, 0, 1e6), m: num(x.m, 0, 1e6), p: num(x.p, 0, 1e6), n: num(x.n, 0, 1e6), r: num(x.r, 0, 1e6), g: num(x.g, 0, 1e6), v: num(x.v, 0, 1e6), a: num(x.a, 0, 3) }; });
  Object.entries(o.go && typeof o.go === 'object' ? o.go : {}).forEach(([k, x]) => { if(/^[a-z0-9]{1,13}$/.test(k) && typeof x === 'number') d.go[k] = x; });
  each(o.pt, (k, x) => { if(Array.isArray(x)) d.pt[k] = [0, 1, 2].filter(i => x.includes(i)); });
  each(o.past, (k, x) => { const y = d.past[k] = sheet(x); if(x.z && typeof x.z === 'object') y.z = sheet(x.z); if(x.b === true) y.b = true; if(!(o.r >= 2)) oldPast(k, x, y); });
  return d;
}
let S = blank(), saveOk = true, seen = '';
/* ---------- 時間制限 ----------
   S.time は、学び方ごとに '0'（なし）・'1.5'（ゆっくり）・'1'（標準）・'.7'（速い）・'30s' のような指定した秒数。
   標準の時間は、読む文字の数と、答える所の数から決める。 */
const SPEED = [['0', 'なし'], ['1.5', 'ゆっくり'], ['1', '標準'], ['.7', '速い']];
// 名前、「−」「＋」1回の秒数、いちばん短い時間と長い時間、「指定」を初めて選んだときの時間（どれも秒）
const TIME = { quiz: ['一問一答', 5, 5, 600, 30], calc: ['計算', 30, 30, 3600, 300], cards: ['暗記カード', 10, 10, 1800, 120] };
const timeOk = (k, v) => typeof v === 'string' && (SPEED.some(x => x[0] === v) || /^\d{1,4}s$/.test(v) && parseInt(v) >= TIME[k][2] && parseInt(v) <= TIME[k][3]);
const unit = s => s < 60 || s % 60 ? (s > 60 ? Math.floor(s / 60) + '分' : '') + s % 60 + '秒' : s / 60 + '分';
const base = (k, x) => { const n = t => t.reduce((s, v) => s + String(v).length, 0) / 8;
  return k === 'quiz' ? n([x.q, ...x.opts]) + (x.opts.length > 2 ? 20 : 13) : k === 'cards' ? n([x.lead, ...x.items]) + 8 * (x.items.join('').match(/\{\{/g) || []).length + 5
    : n([x.intro, ...x.facts.flat(), ...(x.line || []).flat(), ...x.steps.map(s => s.t + s.h)]) + x.steps.reduce((s, v) => s + 15 + 25 * v.f.length, 0); };
const limit = (k, x) => { const v = S.time[k], r = k === 'calc' ? 30 : 5; return v === '0' ? 0 : v.endsWith('s') ? parseInt(v) : Math.max(k === 'quiz' ? 10 : 30, Math.round(base(k, x) * v / r) * r); };
const timeBox = k => { const v = S.time[k], n = TIME[k][0], own = v.endsWith('s'), s = parseInt(v), inp = (u, x) => `<input data-own="${k}" data-u="${u}" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="${n}の時間（${u}）" value="${x}"><span>${u}</span>`;
  return `<p class="tn"><span>時間制限：</span>${n}</p><div class="seg t" role="group" aria-label="${n}の時間制限">${[...SPEED, ['s', '指定']].map(([x, t]) => `<button data-act="time:${k},${x}" aria-pressed="${own ? x === 's' : x === v}">${t}</button>`).join('')}</div>`
    + (own ? `<div class="step"><button data-step="${k},-1" aria-label="${n}の時間を減らす">−</button>${k === 'quiz' ? inp('秒', s) : inp('分', Math.floor(s / 60)) + inp('秒', s % 60)}<button data-step="${k},1" aria-label="${n}の時間を増やす">＋</button></div><p class="m rng" role="status"></p>` : ''); };
const renew = () => { if(K && !K.i && !K.miss && !$('#sheet').open) K = null; };   // 解きかけの計算は残し、次の問題から新しい時間にする
const own = {}; // 「指定」で前に決めた時間。ほかを選んで戻したときに使う
const setOwn = (k, s) => { const [, , lo, hi] = TIME[k], t = Math.min(hi, Math.max(lo, s)); S.time[k] = own[k] = t + 's'; if(k === 'calc') renew(); save();
  $$(`[data-own="${k}"]`).forEach(e => { e.value = k === 'quiz' ? t : e.dataset.u === '分' ? Math.floor(t / 60) : t % 60; }); const m = $(`#t_${k} .rng`); if(m) m.textContent = t === s ? '' : `${unit(lo)}から${unit(hi)}の間で決められます。`; };
const stepOwn = v => { const [k, d] = v.split(','), n = TIME[k][1], s = parseInt(S.time[k]); setOwn(k, +d > 0 ? (Math.floor(s / n) + 1) * n : (Math.ceil(s / n) - 1) * n); };
let T = null;                                            // { left:残り(ミリ秒), end:終わる時刻, over:過ぎたか }
function faceT(){ const e = $('#lt'); if(!T){ e.hidden = true; return Clk.face(); } if(T.end){ T.left = Math.max(0, T.end - Date.now()); T.over = !T.left; } e.hidden = false; Clk.face(); e.classList.toggle('over', T.over); const t = T.over ? '時間切れ' : '残り' + Clk.text(T.left); if(e.textContent !== t){ e.setAttribute('aria-live', T.over ? 'polite' : 'off'); e.textContent = t; } }
const goT = () => { if(T && !T.over) T.end = Date.now() + T.left; faceT(); }, stopT = () => { faceT(); if(T) T.end = 0; };
setInterval(() => { if(T && T.end) faceT(); }, 250);
const late = () => T && T.over ? '<p class="m">時間を過ぎたので、「難しい」として記録しました。</p>' : '';
// 読めない記録は、消さずに choshuhoBroken へ移す
const get = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } }, put = (k, v) => { try{ v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true; }catch(e){ return false; } }, parse = t => { try{ return JSON.parse(t); }catch(e){ return null; } };
function load(){
  const t = get(KEY), o = t == null ? null : parse(t), d = o && clean(o); if(t != null && !d) put(KEY + 'Broken', t);
  try{ if(d && o.r > 3 && !sessionStorage.getItem(KEY + 'New')){ sessionStorage.setItem(KEY + 'New', '1'); location.reload(); } }catch(e){}   // 新しい版が書いた記録。古い画面のまま上書きしないように、読み込み直す
  S = d || blank(); if(S.clk && S.clk.end && Date.now() - S.clk.end > 432e5) S.clk = null;   // 時間切れから半日たった時計は、もう使わない
}
function save(){ seen = today() + JSON.stringify(S); saveOk = put(KEY, JSON.stringify(S)); $('#err').hidden = saveOk; }
// 復習の間隔の決め方は srs.js（Anki と同じ方式。学習アプリで同じ）
const left = () => EXAM.pick(S.exam, today()).left, getI = id => S.items[id]; SRS.set({ today, left });
// 試験日が変わったら、試験の後になっている復習を、試験の前の確認の日に合わせる（設定の画面を離れてから。日付を選んでいる途中の値では動かさない）
function fitExam(){ const e = EXAM.pick(S.exam, today()).date; if(S.fit === e) return; S.fit = e; [S.items, S.calc].forEach(m => Object.entries(m).forEach(([id, o]) => SRS.fit(id, o))); save(); }
const newly = m => m ? '<p class="res ok-t">この問題は、定着しました。</p>' : '';
// 記録する。学習中の問題の、同じ日の2回目から（same）は、次に出す時刻だけを決め直し、解いた数と正答率には入れない
function mark(id, g, q = S.items){
  const o = q[id], t = today(), same = !!o && o.st !== 1 && o.d === t, ok = g > 0 ? 1 : 0, d = dayOf(t);
  const x = q[id] = { c: (o ? o.c : 0) + (same ? 0 : 1), k: (o ? o.k : 0) + (same ? 0 : ok), l: Math.min(g, 1), d: t, ...SRS.next(o, g, id) }, m = +(stage(o) < 3 && stage(x) > 2);
  if(!same){ d.c++; d.k += ok; tally(d, o, g, t, 1); } d.m += m; const a = d.a || 0; reach(); save(); return { same, m, a };
}
// 「今日の目安」（pace.js）で使う数。o:解く前の記録  v:足すなら1、取り消すなら-1
const tally = (d, o, g, t, v) => { if(!o) d.n = (d.n || 0) + v; else if(o.due <= t){ d.r = (d.r || 0) + v; if(g > 0) d.g = (d.g || 0) + v; if(o.st === 1) d.v = (d.v || 0) + v; } };
const dayOf = t => S.days[t] || (S.days[t] = { c: 0, k: 0, m: 0, p: 0, n: 0, r: 0, g: 0, v: 0, a: 0 });   // c:解いた・k:正解・m:定着・p:過去問など・n:新しく解いた・r:日が来た復習・g:そのうち正解・v:復習のうち、その日の1回目・a:今日の目安のどこまで進んだか（PACE.level。取り消すまで下げない）
const reach = () => { const d = S.days[today()], p = left() > 0 ? pace() : { goal: 0, did: 0, back: d.v || 0 }; d.a = Math.max(d.a || 0, PACE.level(p, left() > 0 ? dueNow() : due().length + calcs(true).length)); };
// 達成度（正解・復習中・定着）。数えるのは、カード・一問一答・計算
const stage = SRS.stage, units = () => [...all(), ...DATA.calc.list], rec = x => S.items[x.id] || S.calc[x.id];
const gain = l => [3, 2, 1].map(i => l.filter(x => stage(rec(x)) >= i).length).concat(l.length);   // [定着, 復習中以上, 正解以上, 全部]
const rate = a => { const [c, k] = a.reduce((t, o) => [t[0] + o.c, t[1] + o.k], [0, 0]); return c ? Math.round(k / c * 100) + '%' : '−'; };
/* 重要度（data/rank.js）と、その絞り込み。range は、選んだ重要度を並べた文字（'ABC'・'A' など）。絞り込みは、1回分を通して解く画面と、記録には効かない */
const TERM = p => p.title.match(/^第\d+回(?: 再試験)?/)[0], TERMS = new Set(DATA.past.filter(p => !p.orig).map(TERM)).size;
const TIMES = Object.fromEntries(DATA.arts.map(a => [a.id, new Set(DATA.past.filter(p => !p.orig && [a.id, ...DATA.mix[a.id] || []].some(i => p.arts.includes(i))).map(TERM)).size]));
const rank = id => TIMES[id] > 1 ? 'A' : TIMES[id] || DATA.up[id] ? 'B' : 'C', inside = id => S.range.includes(rank(id)), LV = ['A', 'B', 'C'];
const inR = a => a.filter(x => (x.arts || [x.art || x.id]).some(inside));
const rankLine = id => `重要度${rank(id)}　過去${TERMS}回中 ${TIMES[id]}回${!TIMES[id] && DATA.up[id] ? '（ほかの論点の前提になる基本）' : ''}`;
const none = '<div class="card"><p class="m">選んだ重要度に当てはまるものはありません。ホームで、ほかの重要度も選んでください。</p></div>';
const CK = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const rangeNote = () => S.range === 'ABC' ? '' : `<p class="m rn">重要度${[...S.range].join('・')}だけを出しています。</p>`;   // ホームで絞り込んでいることを、一覧と復習の画面で知らせる
const rangeBox = () => `<div id="range" role="group" aria-label="重要度で絞り込む"><b>重要度</b>${LV.map(v => { const y = S.range.includes(v); return `<button class="pill${y ? ' on' : ''}" data-act="range:${v}" aria-pressed="${y}">${y ? CK : ''}${v}</button>`; }).join('')}<p class="m" role="status"></p></div>`;
const all = () => [...DATA.cards, ...DATA.quiz], dueAll = () => all().filter(x => S.items[x.id] && S.items[x.id].due <= today()), due = () => inR(dueAll());
const fieldOf = x => by(DATA.arts, x.art).field;
const shuffle = a => { a = [...a]; for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- 部品 ---------- */
const link = (to, t, d, p, r) => { if(r) d = `重要度${rank(r)}　${d}`; return `<a href="#/${to}"><span class="t"><b>${esc(t)}</b>${d ? `<span class="m">${esc(d)}</span>` : ''}${p != null ? `<span class="bar">${[p[2], p[1], p[0]].map(n => `<i style="width:${p[3] ? n / p[3] * 100 : 0}%"></i>`).join('')}</span>` : ''}</span></a>`; };
// 成績の行。[数, 名前] を横に並べる
const stats = a => `<div class="st">${a.map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`).join('')}</div>`;
const legend = '<p class="m lg"><span><i></i>正解</span><span><i></i>復習中</span><span><i></i>定着</span></p>', plus = n => n ? '＋' + n : '0';
const list = a => `<div class="list">${a.join('')}</div>`;
const btn = (act, t, sub) => `<button class="btn${sub ? ' sub' : ''}" data-act="${act}">${t}</button>`;
const doc = t => '<div class="doc">' + t.split('\n').map(l => /^[〔（](第|設例|資産|債務)/.test(l) || /^問\d　/.test(l) && l.length < 5 ? `<p class="h">${esc(l)}</p>` : /^([\d]{1,2}|[⑴-⒇①-⑳イロハニ])　|^・/.test(l) ? `<p class="i">${esc(l)}</p>` : `<p>${esc(l)}</p>`).join('') + '</div>';
// 設定の1行。項目名は左、操作は右、説明は下
const item = (n, c, m) => `<div class="it"><div class="l"><span>${n}</span>${c}</div>${m ? `<p class="m">${m}</p>` : ''}</div>`;
const seg = (name, a) => `<div class="seg" role="group" aria-label="${name}">${a.map(([act, t, on]) => `<button data-act="${act}" aria-pressed="${on}">${t}</button>`).join('')}</div>`;
const lookBox = () => seg('外観モード', [['auto', '自動'], ['a', 'ライト'], ['b', 'ダーク']].map(([v, t]) => ['look:' + v, t, S.look === v]));
const SIZE = [.9, 1, 1.15, 1.3, 1.5, 1.7], sizeAt = () => SIZE.reduce((b, x, i) => Math.abs(x - scale()) < Math.abs(SIZE[b] - scale()) ? i : b, 0);   // ほかのアプリと同じ段階
const sizeBox = () => { const i = sizeAt(); return `<div class="seg" role="group" aria-label="文字の大きさ"><button data-act="size:-1" aria-label="小さくする"${i ? '' : ' disabled'}>A−</button><span role="status">${Math.round(SIZE[i] * 100)}%</span><button data-act="size:1" aria-label="大きくする"${i < SIZE.length - 1 ? '' : ' disabled'}>A+</button></div>`; };
// 下のメニューのすぐ上に固定するボタン。切り替わった直後は押せなくして、続けて2回押したときに、次のボタンまで押さないようにする
let newT = 0;
function act(h){ const e = $('#act'); e.innerHTML = h || ''; e.hidden = !h; const n = y => document.body.classList.toggle('new', y); clearTimeout(newT); n(true); newT = setTimeout(n, 300, false); }
function bottom(sel){ const e = $(sel), m = $('#main'); if(e){ const r = e.getBoundingClientRect(), b = m.getBoundingClientRect(); if(r.bottom > b.bottom - 16) m.scrollTop += Math.min(r.bottom - b.bottom + 24, r.top - b.top - 16); } }

/* ---------- 出題の列（復習・分野ごとの練習） ---------- */
let run = null;
// 練習の途中で画面が読み込み直されても（e-Gov を見て戻ったときなど）、続きから解けるようにする
// keep: 下のメニューごとの、途中の練習。ほかのメニューから戻ったときに、続きを出す。keep.rest は途中の「今日の復習」
let keep = {}, here = null, resume = null;   // here: 今の画面の keep、resume: メニューから戻る途中の keep
const keepRun = () => { const put = (k, v) => v ? sessionStorage.setItem(KEY + k, JSON.stringify(v, (n, x) => n === 'T' || n === 'tk' ? undefined : x)) : sessionStorage.removeItem(KEY + k); try{ put('Run', run); put('Keep', keep); put('Calc', K && !K.fin ? { ...K, over: !!(K.T && K.T.over) } : null); }catch(e){} };
const okRun = r => r && Array.isArray(r.ids) && r.ids.every(i => by(all(), i)) && Number.isInteger(r.i) && r.i >= 0 && (r.pick == null || Array.isArray(r.ord));
const lastRun = () => { try{ const r = JSON.parse(sessionStorage.getItem(KEY + 'Run')); return okRun(r) ? r : null; }catch(e){ return null; } };
// 読み込み直しても、計算を同じ数値の続きから解けるようにする
const lastCalc = () => { try{ const o = JSON.parse(sessionStorage.getItem(KEY + 'Calc')), n = o.q.steps.length; if(!by(DATA.calc.list, o.id) || !(o.i >= 0 && o.i < n) || !Array.isArray(o.q.facts)) return null; const s = limit('calc', o.q); o.T = s ? { left: o.over ? 0 : s * 1000, end: 0, over: !!o.over } : null; return o; }catch(e){ return null; } };
const lastKeep = () => { try{ return Object.fromEntries(Object.entries(JSON.parse(sessionStorage.getItem(KEY + 'Keep')) || {}).filter(([k, o]) => k === 'rest' ? okRun(o.run) : /^(run(\/\w+)*|calc\/\w+|past\/\w+)$/.test(o.h) && Array.isArray(o.trail) && (!/^run/.test(o.h) || okRun(o.run)))); }catch(e){ return {}; } };
const ART = 20, tries = () => run.ids.slice(0, run.i).filter(x => x === run.ids[run.i]).length;   // tries: この回で、前に何回出したか
function start(kind, ids, title, home, tab, more){ if(!ids.length) return; run = { kind, ids, i: 0, title, home, tab, more, n: ids.length, good: 0, was: {}, pick: null, pd: dayEnd(), pn: newEnd() }; go('run'); }
// 復習の3つの出し方。その日のうちなら、途中からの続きに戻る
//   review: 今日の復習（できなかったもの → 重要度 → 期日の順）  miss: 間違えて、まだ覚えきっていないもの  wait: 期日がまだ来ていないもの（期日の近い順）
// miss は、定着したら外す。review は、前回できなかったもの・重要度の高いものから出す（たまったときに、大事なものが残らないように）。miss と wait は、その日に解いたものを後に回す（同じ問題ばかり出ないように）
const seenT = x => S.items[x.id], calcs = (y, f = inR) => f(DATA.calc.list).filter(c => S.calc[c.id] && S.calc[c.id].due <= today() === y).sort((a, b) => S.calc[a.id].l - S.calc[b.id].l || S.calc[a.id].due - S.calc[b.id].due), missed = () => inR(all()).filter(x => { const o = seenT(x); return o && o.k < o.c && stage(o) < 3; }), waiting = () => inR(all()).filter(x => seenT(x) && seenT(x).due > today());
let missN = {};   // 条文ごとの、間違えた問題の数。「間違いの多い条文」と同じ順に出す
const REV = { review: ['今日の復習', due, (x, q) => (x.at > Date.now() ? 20 : x.l ? 10 : 0) + LV.indexOf(rank(q.art)) + x.due / 1e6], miss: ['間違えた問題', () => { const l = missed(); missN = {}; l.forEach(x => missN[x.art] = (missN[x.art] || 0) + 1); return l; }, (x, q) => (x.d === today() ? 1e6 : 0) - missN[q.art] * 10 + x.k / x.c], wait: ['確認待ちの問題', waiting, x => (x.d === today() ? 1e6 : 0) + x.due] };
const later = a => a.filter(x => (seenT(x) || {}).d !== today());   // 今日まだ解いていないもの
const logs = ['log', 'misses'], from = () => { const h = cur === 'run' && run ? run.home : cur; return logs.includes(h) ? [h, 'log'] : ['review', 'home']; };   // 復習の画面か、記録の画面から始める。終わったら、始めた画面へ戻る
const missBtn = () => { const n = missed().length; return n ? `<div class="ms">${btn('miss', `まとめて解く<small>間違えた問題から${Math.min(ART, n)}問${S.range === 'ABC' ? '' : `（重要度${[...S.range].join('・')}）`}</small>`, 1)}</div>` : ''; };
function startReview(k, more){ const [t, f, w] = REV[k], r = keep.rest; if(r && r.run.title === t && r.run.i < r.run.ids.length && r.d === today() && r.range === S.range && r.run.home === from()[0]){ run = r.run; return go('run'); }
  start('mix', shuffle(shuffle(more && k !== 'review' ? later(f()) : f()).sort((x, y) => w(seenT(x), x) - w(seenT(y), y)).slice(0, ART)).map(x => x.id), t, ...from(), k); }
const applying = () => { const d = new Date(), n = (d.getMonth() + 1) * 100 + d.getDate(); return n >= 301 && n <= 420; };   // 受験の申込みの案内を出す期間。毎年3月1日〜4月20日
// 新しく覚えるもの。重要度A・Bを分野ごとに カード → 一問一答 の順で一巡してから、重要度Cへ進む。分野の中は重要度の高い順
function fresh(){
  const l = inR(all()).filter(x => !S.items[x.id]), g = pinned(); for(const [p, f] of [...g ? [[g.r, g.f]] : [], ...['AB', 'C'].flatMap(p => DATA.fields.map(f => [p, f]))]) for(const [c, ...t] of [[true, 'カード', '枚', '新しいカードを覚える'], [false, '一問一答', '問', '新しい問題を解く']]){
    const a = l.filter(x => !!x.items === c && p.includes(rank(x.art)) && fieldOf(x) === f.id).sort((x, y) => LV.indexOf(rank(x.art)) - LV.indexOf(rank(y.art))); if(a.length) return [a, ...t, f]; }
  return [[], '', '', '', null]; }
// 次に解く計算・過去問。重要度A・Bのカードと一問一答をひととおり解いた分野から、まだのものを1つずつ出す。過去問は、全分野を終えるまでは1分野1問で、30分以内のものを先に、古い回 → 総合問題の順に出す。新しい3回（kept）は、初めて見る問題で1回分を通して解けるように、ここには出さない
const kindOf = p => p.orig ? '総合問題' : '過去問';   // 総合問題：このアプリが独自に作った長い問題（分野ごと）。過去問：国税庁が公表した本試験の問題（回ごと）
const donePast = p => (S.past[p.id] || {}).s != null, pastNo = (p, every) => +(p.title.match(/^第(\d+)回/) || [0, 99])[1] + /再試験/.test(p.title) / 2 + (!every && p.mins > 30 ? 200 : 0) + (kept(p) ? 400 : 0);
function nextUp(skip){                                  // skip: 「今の分野」に出している分野
  const l = inR(all()), fin = DATA.fields.filter(f => { const a = l.filter(x => fieldOf(x) === f.id), b = a.filter(x => rank(x.art) !== 'C'); return a.length && (b.length ? b : a).every(x => S.items[x.id]); }).map(f => f.id).filter(f => f !== skip), every = l.every(x => S.items[x.id] || rank(x.art) === 'C');
  const c = inR(DATA.calc.list).find(c => fin.includes(c.field) && !S.calc[c.id]), p = inR(DATA.past).filter(p => fin.includes(p.field) && !kept(p) && !donePast(p) && (every || !DATA.past.some(q => q.field === p.field && donePast(q)))).sort((a, b) => pastNo(a, every) - pastNo(b, every))[0];
  return [c && link('calc/' + c.id, c.name, '計算　' + by(DATA.fields, c.field).name), p && link('past/' + p.id, p.title, `${kindOf(p)}　${by(DATA.fields, p.field).name}　目安${p.mins}分`)].filter(Boolean); }
/* 今の分野。要点 → カード → 一問一答 → 計算 → 過去問（1問）。要点は、その分野の全部の項目を、初めの一巡（A・B）で読む。fresh() と同じく、重要度A・Bを全分野一巡してからCへ進む。
   計算と過去問が残っている分野は、次の分野の問題を解き始めるまで出しておく（始めた後は、nextUp() の一覧に出る） */
function courses(){
  const l = inR(all()); return ['AB', 'C'].flatMap(r => DATA.fields.map(f => {
    const a = l.filter(x => fieldOf(x) === f.id), u = a.filter(x => r.includes(rank(x.art))); if(!u.length) return null;
    const ps = r === 'AB' || u.length === a.length ? inR(DATA.past).filter(p => p.field === f.id).sort((x, y) => pastNo(x) - pastNo(y)) : [], seen = t => t.filter(x => S.items[x.id] || S.calc[x.id]).length, top = t => [...t].sort((x, y) => LV.indexOf(rank(x.art)) - LV.indexOf(rank(y.art)));
    const cs = top(u.filter(x => x.items)), qs = top(u.filter(x => !x.items)), ks = inR(DATA.calc.list).filter(c => c.field === f.id && r.includes(rank(c.art)));
    const first = r === 'AB' || u.length === a.length, pt = first && askOn(f.id) ? inR(DATA.arts.filter(x => x.field === f.id)) : [], read = pt.filter(x => S.pt[x.id]).length;
    return { r, f, u, steps: [['points', '要点', '項目', pt, read === pt.length && !askEnd(pt) ? read - 1 : read, pt.length], ['cards', '暗記カード', '枚', cs, seen(cs), cs.length], ['quiz', '一問一答', '問', qs, seen(qs), qs.length], ['calc', '計算', '問', ks, seen(ks), ks.length], ['past', ps[0] ? kindOf(ps[0]) : '', '問', ps, ps.some(donePast) ? 1 : 0, ps.length ? 1 : 0]].filter(x => x[5]) }; }).filter(Boolean));
}
// 自分で選んだ分野（S.pin は 'AB-分野' か 'C-分野'）。その分野が終わったら、自動の順番に戻る
const left1 = g => g.steps.some(x => x[4] < x[5]), pinned = () => S.pin && courses().find(g => g.r + '-' + g.f.id === S.pin && left1(g)) || null;
function course(){
  const gs = courses(), p = pinned(); if(p) return { ...p, now: p.steps.find(x => x[4] < x[5]), own: true };
  const open = gs.filter(left1), f = gs.find(g => g.u.some(x => !S.items[x.id])), g = f && (f.u.some(x => S.items[x.id]) || f.steps[0][0] === 'points' && f.steps[0][4]) ? f : open[0];
  return g ? { ...g, now: g.steps.find(x => x[4] < x[5]) } : null;
}
// 終わりの画面から次の練習へ。カードの後は同じ条文の一問一答、一問一答の後（または一問一答が残っていないとき）は同じ条文の計算。復習の後には出さない
function follow(){
  if(Object.hasOwn(REV, run.more || '')) return null; const xs = [...new Set(run.ids)].map(i => by(all(), i)), on = x => xs.some(y => y.art === x.art);
  const q = xs.every(x => x.items) ? weakFirst(later(DATA.quiz.filter(on))).slice(0, 10) : []; if(q.length) return { ids: q.map(x => x.id), t: '続けて一問一答を解く', m: `今覚えた条文　${q.length}問` };
  const c = DATA.calc.list.find(c => on(c) && (!S.calc[c.id] || !S.calc[c.id].l && S.calc[c.id].d !== today())); return c ? { calc: c.id, t: '続けて計算を解く', m: esc(c.name) } : null; }
const pace = () => { const u = inR(units()); return PACE.plan({ t: today(), left: left(), total: u.length, seen: u.filter(rec).length, days: S.days, rv: duePure() }); }, duePure = () => due().filter(x => S.items[x.id].st === 1).length + calcs(true).filter(c => S.calc[c.id].st === 1).length, dueNow = () => PACE.today(pace(), due().length + calcs(true).length, duePure()), dayEnd = () => left() > 0 && PACE.done(pace(), dueNow()), newEnd = () => left() > 0 && PACE.met(pace()), ten1 = () => { const p = pace(), n = p.goal - p.did; return n > 0 ? Math.min(10, n) : 10; };   // ten1: ホームから始めるときの、1回の数。今日の目安の残り（終わっていれば10）
function startNew(){ const [a, n] = fresh(); start('mix', a.slice(0, ten1()).map(x => x.id), '新しい' + n, 'home', n === 'カード' ? 'learn' : 'solve', 'fresh'); }
// 終わりの画面の「続けて」のボタン。今日まだ解いていないものが残っているときだけ出す
const MORE = { ...Object.fromEntries(Object.keys(REV).map(k => [k, () => [REV[k][1](), ART]])), fresh: () => [fresh()[0], 10], cardsAll: f => [allOf(DATA.cards, f), 10], quizAll: f => [allOf(DATA.quiz, f), 10] };
const allOf = (l, f) => inR(l).filter(x => !f || fieldOf(x) === f);   // f: 分野。なければ全分野
function moreBtn(){ const [a, f] = (run.more || '').split('/'); if(!Object.hasOwn(MORE, a)) return ''; const [l, n] = MORE[a](f), k = Math.min(n, (a === 'review' ? l : later(l)).length); return k ? btn(`${a}:${f ? f + '/' : ''}more`, `続けて${k}問解く`) : ''; }
// 1問の結果。was：この回で初めて出したときの、達成度。復習に進んだ問題を、この回でもう一度解いたとき（skip）は、記録しない。次に何を出すかは、srs.js の turn
// run.snap: 直前の記録を1つだけ直せるように、記録する前の状態を持つ
function result(g){
  const id = run.ids[run.i], t = tries(), o = S.items[id]; run.snap = null; run.last = 0; run.skip = t > 0 && !!o && o.st === 1; if(run.skip) return;
  const z = { id, i: run.i, o: o || null, dk: today(), g, good: run.good, ng: run.ng, ids: [...run.ids] }; run.was = run.was || {}; if(!t) run.was[id] = stage(o);
  Object.assign(z, mark(id, g)); run.snap = z; run.last = z.m; if(!t){ if(g) run.good++; else run.ng = [...(run.ng || []), id]; }
}
// まとめて解いている途中で、今日の目安に届いたら、次の問題の前に知らせの画面を出す（run.stop）。1つの知らせは、1回に1度だけ。最後の問題のときは、結果の画面に出す
function halt(){ run.stop = ''; if(run.i >= run.ids.length) return; if(!run.pd && dayEnd()){ run.pd = run.pn = true; run.stop = 'fin'; } else if(!run.pn && newEnd()){ run.pn = true; run.stop = 'near'; } }
const stopped = () => { const on = btn('goon', `このまま続ける<small>残り${SRS.rest(run, getI)}問</small>`, 1), rv = calcs(true).length > 0 || due().some(x => !run.ids.includes(x.id)); return run.stop === 'fin' ? PACE.fin(pace()) + btn('to:home', 'ホームへ戻る') + on : PACE.near(dueNow(), rv ? on : on.replace(' sub', ''), rv); };   // rv：いまの回の外にも、復習が残っているか
const turn = () => { SRS.turn(run, getI); halt(); };
function unmark(){ const z = run.snap, d = S.days[z.dk]; z.o ? S.items[z.id] = z.o : delete S.items[z.id]; if(d){ d.a = z.a || 0; d.m -= z.m; if(!z.same){ d.c--; if(z.g) d.k--; tally(d, z.o, z.g, z.dk, -1); } if(d.c < 1 && !d.p) delete S.days[z.dk]; } run.i = z.i; run.good = z.good; run.ng = z.ng; run.ids = z.ids; run.snap = null; run.last = 0; save(); }
const canFix = () => run.snap && run.snap.i === run.i - 1 && by(DATA.cards, run.snap.id) && run.pick == null, fixBtn = () => canFix() ? '<p class="fix"><button class="tx" data-act="fix">前の評価を直す</button></p>' : '';
// もう一度解く時期の過去問。書けた項目が6割未満なら5日後・それ以外は45日後。試験の60日前からは、45日では次の回が来ないので14日後
const short = p => Math.min(10, Math.max(3, Math.round(p.mins / 5))), pMins = p => isB(p.id) ? short(p) : p.mins;   // 構成だけの練習の時間は、目安の5分の1（3〜10分）
const gap = (p, o) => o.s < p.points.length * .6 ? 5 : left() > 60 || left() <= 0 ? 45 : 14;
/* 書けなかった項目。理由が「覚えていなかった」のものに、覚え直すカードを1枚ずつ出す。どの項目にどのカードかは、data/pick.js に決めてある（「-」はカードなし） */
const WHY = { a: '覚えていなかった', b: '気付かなかった', c: '時間不足' };
const cardFor = (p, i) => by(DATA.cards, DATA.pick[p.id].split(' ')[i]);
const lackOf = (p, l = [S.past[p.id], (S.past[p.id] || {}).z]) => [...new Set(l.filter(Boolean).flatMap(o => Object.entries(o.w).filter(([i, v]) => v === 'a' && p.points[i]).map(([i]) => cardFor(p, i)).filter(c => { const r = c && S.items[c.id]; return c && !(r && r.l && r.d > o.d); })))];   // 次の日からあとに言えたカードは外す
const lackAll = () => [...new Set(inR(DATA.past).flatMap(p => lackOf(p)))];
const lackBtn = (l, sub) => l.length ? btn('lack', `書けなかった項目のカード<small>「覚えていなかった」を選んだもの　${l.length}枚</small>`, sub) : '';
const whyBox = p => { const o = sheetOf(p.id), w = o.w, l = [...o.n, ...o.h].sort((a, b) => a - b); return !l.length ? '' : `<h2>書けなかった理由</h2><div class="card"><p class="m">選ぶと、次に何をするとよいかを出します。</p>${l.map(i => `<div class="gr"><p>${esc(p.points[i])}</p>${seg('理由', Object.entries(WHY).map(([k, t]) => [`why:${i},${k}`, t, w[i] === k]))}</div>`).join('')}</div><div id="wh">${whyDo(p)}</div>`; };
// 採点を記録した後に出すもの。開き直しても同じものを出す
const recBox = p => { const b = isB(p.id), o = sheetOf(p.id), d = gap(p, o), e = left(), now = o.d === today();
  return (saveOk ? `<p id="rec" tabindex="-1" class="res ok-t">${now ? '記録しました。' : ''}${b ? (S.past[p.id].s == null ? '答案を書く練習は、まだ残っています。' : '') : e > 0 && d >= e ? '' : `${onDay(o.d + d)}から、ホームの「もう一度解く総合問題・過去問」に出します。`}</p>` : '') + (now ? '<p class="fix"><button class="tx" data-act="regrade">採点を直す</button></p>' : '') + whyBox(p) + btn('up:' + (/^(year|sets)\//.test(trail.at(-2)) ? trail.at(-2) : listOf(p)), '一覧へ戻る', 1); };
const whyDo = p => { const o = sheetOf(p.id), v = Object.values(o.w), l = lackOf(p, [o]), no = Object.entries(o.w).some(([i, x]) => x === 'a' && !cardFor(p, i)); return !v.length ? '' : `<div class="card"><h3>次にすること</h3><ul>${v.includes('a') ? `<li>${l.length ? '覚えていなかった項目は、下のカードで覚え直します。' + (no ? 'カードがない項目は、上の「関係する要点」で確かめます。' : '') : '覚えていなかった項目は、上の「関係する要点」で確かめます。'}</li>` : ''}${v.includes('b') ? '<li>気付かなかった項目は、問題文に戻り、手がかりになる言葉に線を引きます。</li>' : ''}${v.includes('c') ? '<li>時間が足りなかった項目は、先に条文と結論だけを全部の問に書いてから、文にします。</li>' : ''}</ul>${lackBtn(l)}</div>`; };
const redoAll = f => { const t = today(); return f(DATA.past).filter(p => (S.past[p.id] || {}).s != null).map(p => { const o = S.past[p.id]; return [o.d ? o.d + gap(p, o) - t : 1, link('past/' + p.id, p.title, kindOf(p))]; }).filter(x => x[0] <= 0).sort((x, y) => x[0] - y[0]).map(x => x[1]); }, redo = () => redoAll(inR).slice(0, 3);
const yName = y => y.name.replace(' ', 'の');
// 総合問題・過去問の1行。name：出す名前、sub：説明の先頭に足す文
const pastRow = (p, name = p.title, sub = '') => { const o = S.past[p.id]; return link('past/' + p.id, name, sub + `目安${p.mins}分` + (o && o.s != null ? `　前回${o.s}／${p.points.length}項目（${onDay(o.d)}）` : o && o.a ? '　書きかけ' : '') + (o && o.z && o.z.s != null ? `　構成だけ${o.z.s}項目` : '')); };
function weakFirst(a){ const w = x => { const o = S.items[x.id]; return !o ? 1 : !o.l ? 0 : 2; }; return shuffle(a).sort((x, y) => w(x) - w(y)); }

// 過去問を、試験の回ごとにまとめる
const part = p => /第二問/.test(p.title) ? 2 : 1;
// 問題文にほかの問も入っている問題で、この画面ではどの問に答えるか
// 答案の欄を分ける問い。問1〜が2つ以上あればそれ、なければ、答える⑴⑵（採点の項目の頭か、問題文の「⑴及び⑵」で見分ける。事実の番号の⑴⑵は、分けない）
const headsOf = p => { const u = m => [...new Set(m || [])], q = u(p.text.match(/^問[1-9]/gm)); if(onlyOf(p)) return []; if(q.length > 1) return q; let s = u(p.points.join('\n').match(/^[⑴-⑼]/gm)); if(s.length < 2 && /⑴及び⑵/.test(p.text)) s = u(p.text.slice(Math.max(0, p.text.search(/^問[1-9]/m))).match(/^[⑴-⑼]/gm)); return s.length > 1 ? s.sort() : []; };
const onlyOf = p => { const m = p.title.match(/ (問\d+)$/), n = new Set(p.text.match(/^問\d+/gm)); return !p.orig && m && n.size > 1 ? m[1] : ''; };
const YEARS = [...new Set(DATA.past.filter(p => !p.orig).map(p => p.title.match(/^第\d+回(?: 再試験)?/)[0]))].map(n => ({ id: n.match(/\d+/)[0] + (/再/.test(n) ? 's' : ''), name: n, list: DATA.past.filter(p => !p.orig && p.title.match(/^第\d+回(?: 再試験)?/)[0] === n).sort((x, y) => x.title.replace(/一/g, '1').replace(/二/g, '2') < y.title.replace(/一/g, '1').replace(/二/g, '2') ? -1 : 1) })).sort((x, y) => x.id < y.id ? 1 : -1);

const listOf = p => p.orig ? 'sets/' + p.field : 'year/' + YEARS.find(y => y.list.includes(p)).id;   // その問題がのっている一覧
// 新しい3回。1回分を通す用に残す
const kept = p => YEARS.slice(0, 3).some(y => y.list.includes(p));
// 問ごとの配点（国税庁の問題文にあるもの）。小問に分かれているときは、その中を目安の時間で分ける。配点が載っていない所は、第一問・第二問の全体を目安の時間で分ける
const PTS = { 73: { '第一問 問1': 35, '第一問 問2': 15, '第一問 問3': 15, 第二問: 35 }, 74: { '第一問 問1': 15, '第一問 問2': 25, '第一問 問3': 20, 第二問: 40 }, 75: { '第一問 問1': 20, '第一問 問2': 20, '第二問 問1〜問3': 35, '第二問 問4': 25 }, 76: { '第一問 問1': 20, '第一問 問2': 20, 第二問: 60 }, '76s': { '第一問 問1': 20, '第一問 問2': 20, '第二問 問1': 35, '第二問 問2': 25 } };

// 1回分を通して解く時計が、この問題のものなら、その回。その間は「答案を書く」だけにする
const yearOf = id => { const c = S.clk, y = c && c.id[0] === 'y' && by(YEARS, c.id.slice(1)); return y && y.list.some(p => p.id === id) ? y : null; };
// 1回分を通すとき。解いている間は、前と次の問題へ移るボタンを出す。最後の問題から採点へ進むと（S.clk.g）、時計を終え、1問目から順に採点する
const grading = () => !!(S.clk && S.clk.g), toGrade = y => y.list.find(x => !(S.past[x.id] || {}).f), nameIn = (y, x) => x.title.replace(y.name + ' ', '');
const barOf = id => { const y = yearOf(id); if(!y) return btn('score', '採点する'); if(grading()) return ''; const l = y.list.filter(x => x.id === id || !(S.past[x.id] || {}).f), i = l.findIndex(x => x.id === id); return Ans.bar(l.length > 1 ? [l[i - 1], l[i + 1]].map(x => x && ['past/' + x.id, nameIn(y, x)]) : null, `${i + 1}／${l.length}`, l[i + 1] ? '' : btn('gall', '採点へ進む')); };
const isB = id => !!(S.past[id] || {}).b && !yearOf(id), sheetOf = id => { const o = S.past[id] || newSheet(); return isB(id) ? o.z || newSheet() : o; };
const ours = () => !grading() && (S.clk.id === cid() || cur.startsWith('past/') && !!yearOf(pid()));   // 今の画面の問題を計っている時計か
// 始めた問題か。まだなら、始める画面を先に出す。答案や印があるもの・時計があるもの・今日「始める」を押したものは、すぐに問題を出す
const goKey = id => id + (isB(id) ? 'b' : ''), begun = id => { const o = sheetOf(id); return !!(o.f || yearOf(id) || S.clk && S.clk.id === id || S.go[goKey(id)] === today() || o.a || o.m.length || o.h.length || o.n.length || fixing && fixing === (isB(id) ? S.past[id].z : S.past[id])); };
const onDay = d => d ? new Date(d * 864e5).toLocaleDateString('ja-JP', { month: 'long', day: 'numeric', timeZone: 'UTC' }) : '';

/* ---------- 画面 ---------- */
// 「記録」の部品。どの欄も上位3件だけを見せ、続きは別のページ（days・misses・fields）で全部見せる
const dayList = () => Object.keys(S.days).map(Number).filter(d => d <= today()).sort((a, b) => b - a), more = (on, to, t) => on ? `<p><a class="go" href="#/${to}">${t}</a></p>` : '';
const dayName = d => d === today() ? '今日' : new Date(d * 864e5).toLocaleDateString('ja-JP', { month: 'long', day: 'numeric', timeZone: 'UTC' });
const weakAll = () => { const m = missed(), s = inR(all()).filter(seenT); return DATA.arts.map(a => ({ a, l: s.filter(x => x.art === a.id).length, w: m.filter(x => x.art === a.id).length })).filter(x => x.w).sort((x, y) => y.w - x.w); }, weakRow = x => link('art/' + x.a.id, x.a.name, `${x.a.no}　間違えた問題 ${x.w}問（解いた${x.l}問のうち）`);
const dayTable = l => `<table class="days"><tr><th>日</th>${['解いた', '正解', '定着'].map(t => `<th class="n">${t}</th>`).join('')}</tr>${l.map(d => { const x = S.days[d]; return `<tr><td>${dayName(d)}${x.p ? `<br><span class="m">うち総合問題・過去問 ${x.p}問</span>` : ''}</td><td class="n">${x.c + x.p}</td><td class="n">${x.k}</td><td class="n">${plus(x.m)}</td></tr>`; }).join('')}</table>`;
const dayBox = l => '<div class="card">' + (l.length ? dayTable(l) + '<p class="m" style="margin-top:8px">「定着」は、その日に新しく定着した数です。総合問題・過去問は、「解いた」にだけ入れます。</p>' : '<p class="m">問題を解くと、その日の数をここに残します。</p>') + '</div>';
const PDF = u => `<p class="m">元の問題は、<a href="${u}" target="_blank" rel="noopener">国税庁のPDF</a>でも見られます。</p>`;
const P = {
review(){
  const n = due().length, m = missed().length, w = waiting(), kt = calcs(true), kw = calcs(false), dues = [...w.map(x => seenT(x).due), ...kw.map(c => S.calc[c.id].due)], d = Math.min(...dues);
  const on = d => d - today() === 1 ? '明日' : d - today() + '日後', row = c => { const o = S.calc[c.id]; return link('calc/' + c.id, c.name, `前回${o.l === 1 ? '正解' : o.l ? '正解（難しい）' : '不正解'}${o.due > today() ? '　次は' + on(o.due) : SRS.learning(o) ? '　今日もう一度' : ''}`); };
  const redo = inR(DATA.past).filter(p => { const o = S.past[p.id]; return o && o.s != null && o.s < p.points.length * .6; }).map(p => link('past/' + p.id, p.title, `${kindOf(p)}　前回${S.past[p.id].s}／${p.points.length}項目`));
  const none1 = kt.length ? '暗記と一問一答は、残っていません。' : dues.length ? `今日の分は終わりました。次は${on(d)}、${dues.filter(x => x === d).length}問です。` : 'まだありません。暗記・一問一答・計算を解くと、忘れやすい時期にここへ出します。';
  return ['復習', rangeNote() + `<div class="card"><h3>今日の復習</h3>${n ? `<p class="m">間違えたものと、忘れやすい時期のもの。${n > ART ? `1回に${ART}問ずつ出します。` : ''}${PACE.heap(pace())}</p>${btn('review', `${kt.length ? '暗記・一問一答' : '今日の復習'}を始める<small>${PACE.cap(pace(), dueNow(), n)}</small>`)}` : `<p class="m">${none1}</p>`}</div>`
    + (kt.length ? `<h2>今日の計算</h2>${list(kt.map(row))}<h2>日を待たずに解く</h2>` : '')
    + `<div class="card">${kt.length ? '' : '<h3>日を待たずに解く</h3>'}<p class="m">${m || w.length ? `いつでも解けます。1回に${ART}問までです。` : '間違えた問題は、自動でここに入ります。'}</p>${m ? btn('miss', `間違えた問題<small>まだ定着していないもの　${m}問</small>`, n) : ''}${lackBtn(lackAll(), 1)}${w.length ? btn('wait', `確認待ちの問題<small>復習の日が近い順　${w.length}問</small>`, n || m) : ''}</div>`
    + (kw.length ? '<h2>日を待たずに解く計算</h2>' + list(kw.map(row)) : '') + (redo.length ? '<h2>書けなかった総合問題・過去問</h2>' + list(redo) : '')];
},
home(){
  const n = dueNow(), out = dueAll().length + calcs(true, x => x).length - due().length - calcs(true).length + redoAll(x => x).length - redoAll(inR).length, more = LV.map(v => [v, S.range.includes(v) ? 0 : all().filter(x => !S.items[x.id] && rank(x.art) === v).length]).find(x => x[1]), [f, name, u, go1, fd] = fresh(), cr = course(), next = nextUp(cr && cr.f.id), d = left(), again = redo(), td = S.days[today()] || { c: 0, p: 0 }, [g3, , g1, all0] = gain(inR(units())), some = S.range === 'ABC' ? '' : `（${[...S.range].join('・')}）`;
  const nw = main => btn('fresh', `${go1}<small>${fd.name}　残り${f.length}${u}</small>`, !main);
  const tip = name === 'カード' && fd && askOn(fd.id) && !askEnd(inR(DATA.arts.filter(a => a.field === fd.id))) ? `<p class="m tip"><a class="go" href="#/points/${(fd || {}).id}">先に要点を読む</a></p>` : '';
  // 「今日の目安」に並べる左のボタン。次にすること。more1：左が新しい問題でないときに、その下に出す
  const is1 = cr && ['cards', 'quiz'].includes(cr.now[0]), step = cr && cr.now[0], next1 = cr && { act: is1 ? 'fresh' : 'step:' + step, name: cr.now[1], rest: step === 'points' ? `残り${cr.now[5] - cr.now[4]}項目` : is1 ? `残り${f.length}${u}` : step === 'calc' ? esc(cr.now[3].find(c => !S.calc[c.id]).name) : `目安${cr.now[3][0].mins}分` }, more1 = !cr ? '' : is1 ? tip : f.length && (step !== 'points' || fd.id !== cr.f.id) ? nw() + tip : '';
  const end1 = '<h3>今日の復習は終わりました</h3>' + (more ? `<p class="m">重要度${[...S.range].join('・')}は、ひととおり終わりました。重要度${more[0]}に、まだ見ていないものが${more[1]}問あります。</p>${btn('range:' + more[0], `重要度${more[0]}も加える`)}` : '');
  const pc = d > 0 ? pace() : null, top = !n && !f.length && more ? end1 : '', goal = PACE.home(pc, n, next1, CK, cr || more ? more1 : '<p class="m tip">すべての分野が、ひととおり終わりました。</p>');
  const way = cr ? `<div class="card"><div class="sh"><h3 class="nf"><small>今の分野${cr.own ? '（自分で選択）' : ''}</small> ${cr.f.name}</h3><button class="pill" data-act="fields">分野を変える</button></div><ol class="way">${cr.steps.map((x, i) => { const y = x[4] >= x[5], on = x === cr.now; return `<li><button data-act="step:${x[0]}"${on ? ' aria-current="step"' : ''}><i>${y ? CK : i + 1}</i><b>${x[1]}</b><span class="m">${y ? '<span class="sr">終わり　</span>' : ''}${x[4]}／${x[5]}${x[2]}</span></button></li>`; }).join('')}</ol></div>` : '';
  return ['国税徴収法', (get(KEY + 'Broken') ? `<div class="card"><h3>前の記録を読み込めませんでした</h3><p class="m">元のデータは残してあります。ファイルに取り出してから、消してください。</p><div class="row">${btn('broken', 'エクスポート', 1)}${btn('brokenDel', '消す', 1)}</div></div>` : '') + `<p class="m">${EXAM.home(S.exam, today())}${applying() ? '<br>受験の申込みは、例年4月ごろです。日程は、必ず公告で確かめてください。' : ''}</p>` + stats([[`${g3}／${all0}`, '定着' + some], [g1, '1回以上正解'], [td.c + td.p, '今日解いた']]) + rangeBox() + goal + (top || out ? `<div class="card">${top}${out ? `<p class="m" style="margin-top:10px">選んでいない重要度にも、復習の時期のものが${out}問あります。</p>` : ''}</div>` : '') + way + (pc ? PACE.why(pc, n, '過去問') : '') + (d > 0 && d <= 60 && YEARS.some(y => !y.list.every(donePast)) ? '<h2>1回分を通して解く</h2>' + list([link('years', '本番と同じ2時間で解く', '時間配分と、書く速さを確かめる')]) : '') + (next.length ? '<h2>次に解く計算・総合問題・過去問</h2>' + list(next) : '') + (again.length ? '<h2>もう一度解く総合問題・過去問</h2>' + list(again) : '') + `<h2>使い方と記録</h2>` + list([link('intro', 'はじめに', '初めて学ぶ方へ。全体の流れと言葉'), link('howto', '使い方', '復習と定着のしくみ'), link('set/data', 'エクスポート', expOld() ? 'そろそろエクスポートしておくと安心です' : '記録をファイルに残す・別の端末に移す')])];
},
intro(n, q){   // はじめに。中身は data/intro.js。1章ごとに、読むページ（intro/1、intro/1/2…）と練習問題（intro/1/q）がある
  const L = DATA.intro, x = L[n - 1], f = id => by(DATA.fields, id), D = S.intro.d, nx = L.findIndex((_, i) => !D.includes(i)), last = +n === L.length;
  const bar = p => `<div class="pg" role="img" aria-label="${L.length}章のうち${D.length}章が終わりました">${L.map((_, i) => i === n - 1 && p != null ? `<i class="c" style="--p:${p}%"></i>` : `<i class="${D.includes(i) ? 'd' : ''}"></i>`).join('')}</div>`;
  if(n == null) return ['はじめに', bar() + `<p>${nx < 0 ? 'すべての章が終わりました。忘れたときは、いつでも読み返せます。' : '細かい決まりを覚える前に、全体の流れと、よく出る言葉をつかみます。短い説明を読んで、その場で数問答えます。'}</p><div class="list les">${L.map((c, i) => `<a href="#/intro/${i + 1}"><i class="${D.includes(i) ? 'd' : ''}">${D.includes(i) ? '✓' : i + 1}</i><span class="t"><b>${esc(c.t)}</b><span class="m">${esc(c.s)}</span></span>${D.includes(i) || i === nx ? `<span class="m">${D.includes(i) ? '終わり' : D.length ? '次はここ' : 'ここから'}</span>` : ''}</a>`).join('')}</div>`, nx < 0 ? btn('in:points/kiso', '最初の分野へ進む<small>徴収の基礎</small>') : btn('in:intro/' + (nx + 1), D.length ? `第${nx + 1}章から続ける` : '第1章から始める')];
  const pg = x ? x.b.reduce((a, y) => { if(y[0] === 'page') a.push([]); else a.at(-1).push(y); return a; }, [[]]) : [], at = q ? +q : 1; if(!x || q !== 'q' && !pg[at - 1]) return null;
  const all = pg.length + x.q.length + 1, top = p => bar(Math.round(p / all * 100)) + `<p class="m">${n}. ${esc(x.t)}</p>`;
  if(q === 'q'){
    if(!I || I.n !== n) I = { n, i: 0, pick: null, ng: [], re: [] };
    const y = x.q[iNow(x.q)], re = I.i >= x.q.length; if(y) return ['はじめに', top(pg.length + Math.min(I.i + 1, x.q.length)) + `<p class="m">${re ? `間違えた問題を、もう一度　残り${I.re.length}問` : `練習問題　${I.i + 1}／${x.q.length}`}</p><p class="q">${bold(y[0])}</p>${y[1].map((t, i) => `<button class="opt" data-act="ians:${i}">${esc(t)}</button>`).join('')}<div id="ex" aria-live="polite"></div>`, '', 'ask'];
    return ['はじめに', top(all) + `<div class="card fin"><h2 class="ok-t" style="margin-top:0">第${n}章が終わりました</h2><p>${x.q.length}問中${x.q.length - I.ng.length}問、一度で正解しました。</p>${last ? '<p>「はじめに」はこれで終わりです。次は、最初の分野「徴収の基礎」の要点へ進みましょう。</p>' : ''}</div>` + (I.ng.length ? `<h2>間違えた問題</h2>${I.ng.map(i => `<div class="card"><p>${bold(x.q[i][0])}</p><p class="res">答え：${esc(x.q[i][1][x.q[i][2]])}</p><p class="m">${bold(x.q[i][3])}</p></div>`).join('')}<p><button class="tx" data-act="in:intro/${n}">この章を読み返す</button></p>` : ''), last ? btn('in:points/kiso', '最初の分野へ進む<small>徴収の基礎</small>') : btn('in:intro/' + (+n + 1), `次の章へ<small>${esc(L[n].t)}</small>`)];
  }
  const B = { p: t => `<p>${bold(t)}</p>`, h: t => `<h3>${esc(t)}</h3>`,
    words: l => `<dl class="words">${l.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${bold(b)}</dd></div>`).join('')}</dl>`,
    vs: (h, l) => `<table class="vs"><tr>${h.map(t => `<th scope="col">${esc(t)}</th>`).join('')}</tr>${l.map(([a, ...b]) => `<tr><th scope="rowgroup" colspan="${b.length}">${esc(a)}</th></tr><tr>${b.map(t => `<td>${bold(t)}</td>`).join('')}</tr>`).join('')}</table>`,
    flow: l => `<ol class="flow">${l.map(([a, y, t, id]) => `<li><h4>${esc(a)}${y ? `<span class="m">（${y}）</span>` : ''}</h4><p>${bold(t)}</p><p class="m">分野：${f(id).name}</p></li>`).join('')}</ol>`,
    go: l => `<dl class="words go2">${l.map(([a, t, id]) => `<div><dt>${esc(a)}</dt><dd>${bold(t)}<span class="m">分野：${f(id).name}</span></dd></div>`).join('')}</dl>`,
    tab: (l, sum) => `<table>${l.map(([a, b], j) => `<tr${sum && j === l.length - 1 ? ' class="sum"' : ''}><td>${esc(a)}</td><td class="n">${esc(b)}</td></tr>`).join('')}</table>` };
  return ['はじめに', bar(Math.round(at / all * 100)) + `<h2 style="margin-top:0">${n}. ${esc(x.t)}</h2><div class="card intro">${pg[at - 1].map(([k, ...a]) => B[k](...a)).join('')}</div>`, (+n === 1 && at === 1 && !S.intro.w ? '<p class="m">← 左右にスワイプしてもめくれます →</p>' : '') + `<div class="row ip"><button class="btn sub" data-act="${at === 1 ? 'in:intro' : `ip:${n},${at - 1}`}">戻る</button>${pg[at] ? btn(`ip:${n},${at + 1}`, '次へ') : btn('iq:' + n, `練習問題へ（${x.q.length}問）`)}</div>`, 'sw'];
},
learn: () => ['覚える', list([link('intro', 'はじめに', '初めて学ぶ方へ。全体の流れと言葉'), READ(), CARD()])],
solve: () => ['解く', list(DO())],
field(id){
  const f = by(DATA.fields, id); if(!f || !f.ready) return null;
  return [f.name, rangeNote() + legend + (inR(DATA.arts.filter(a => a.field === id)).length ? list(inR(DATA.arts.filter(a => a.field === id)).map(a => link('art/' + a.id, a.name, a.no, gain(units().filter(x => x.art === a.id)), a.id))) : none)];
},
points: (f, m) => m ? pointStep(f) : two('points', '要点', f, { top: askBox, of: f => DATA.arts.filter(a => a.field === f), note: NINE, sub: (l, f) => [`${l.length}項目　${outs(f)}${askOn(f) && l.some(a => S.pt[a.id]) ? askEnd(l) ? '　読みました' : `　${l.filter(a => S.pt[a.id]).length}項目まで` : ''}`], rows: l => l.map(a => link('art/' + a.id, a.name, a.no, null, a.id)) }),
art(id){
  const a = by(DATA.arts, id); if(!a) return null;
  const c = DATA.cards.filter(x => x.art === id), q = DATA.quiz.filter(x => x.art === id), p = DATA.past.filter(x => x.arts.includes(id)), k = DATA.calc.list.filter(x => x.art === id);
  return ['要点', `<h2>${esc(a.name)}</h2><p><span class="tag">${rf(esc(a.no))}</span></p><p class="m rk">${rankLine(id)}</p>` + artBody(a)
    + (DATA.write[id] ? `<div class="card"><h3>答案に書く文</h3><p class="m">先に自分で書いてから、開いて見比べてください。太字の言葉が抜けていないかを確かめます。</p><details class="wr"><summary>開いて見比べる</summary>${DATA.write[id].map(x => `<p>${rich(x)}</p>`).join('')}</details></div>` : '')
    + `<p class="m">参考：<a href="${a.src}" target="_blank" rel="noopener">${/332AC0000000094/.test(a.src) ? '滞納処分と強制執行等との手続の調整に関する法律（e-Gov法令検索）' : /laws\.e-gov/.test(a.src) ? '国税通則法（e-Gov法令検索）' : /tsusoku/.test(a.src) ? '国税庁 国税通則法基本通達（徴収部関係）' : '国税庁 国税徴収法基本通達'}</a></p><h2>この条文を練習する</h2>`
    + (c.length ? `<button class="btn" data-act="cards:${id}">暗記カード（${c.length}枚）</button>` : '') + (q.length ? `<button class="btn sub" data-act="quiz:${id}">一問一答（${q.length}問）</button>` : '')
    + (k.length + p.length ? '<div style="height:12px"></div>' + list([...k.map(x => link('calc/' + x.id, x.name, '計算')), ...p.map(x => link('past/' + x.id, x.title, kindOf(x)))]) : '')];
},
cards: f => two('cards', '暗記カード', f, { of: f => DATA.cards.filter(x => fieldOf(x) === f), all: ['cardsAll', 'まとめて覚える', '10枚'], each: '条文ごとに選ぶ', rows: l => artRows(l, 'cards', '枚') }),
quizzes: f => two('quizzes', '一問一答', f, { of: f => DATA.quiz.filter(x => fieldOf(x) === f), all: ['quizAll', 'まとめて解く', '10問'], each: '条文ごとに選ぶ', rows: l => artRows(l, 'quiz', '問') }),
run(kind, id){
  if(!run) run = lastRun();
  if(kind){ const a = by(DATA.arts, id), src = kind === 'cards' ? DATA.cards : kind === 'quiz' ? DATA.quiz : null; if(!a || !src) return null;
    const key = kind + id; if(!run || run.key !== key || run.i >= run.ids.length && ![cur, trail.at(-1)].includes(at())) run = { key, kind, ids: weakFirst(src.filter(x => x.art === id)).map(x => x.id), i: 0, title: kind === 'cards' ? '暗記カード' : '一問一答', home: (kind === 'cards' ? 'cards/' : 'quizzes/') + a.field, good: 0, was: {}, pick: null, pd: dayEnd(), pn: newEnd() }, run.n = run.ids.length; }
  if(!run) return null;
  if(run.stop) return [run.title, stopped()];
  if(run.i >= run.ids.length) {
    const w0 = run.was || {}, u = [1, 2, 3].map(i => Object.keys(w0).filter(id => w0[id] < i && stage(S.items[id]) >= i).length), k = gain(inR(units()))[0], ng = (run.ng || []).map(i => by(all(), i)), m = moreBtn(), fo = follow(), when = x => { const d = S.items[x.id] ? S.items[x.id].due - today() : 0; return d < 1 ? '' : `　次は${d === 1 ? '明日' : d + '日後'}`; };
    const back = x => `<details><summary><b>${x.items ? esc(x.label) : bold(x.q)}</b><span class="m">${x.items ? esc(by(DATA.arts, x.art).no) + '　暗記カード' : '正しい答え：' + esc(x.opts[x.a])}${when(x)}</span></summary>${x.items ? `<ol>${x.items.map(t => '<li>' + esc(t.replace(/\{\{|\}\}/g, '')) + '</li>').join('')}</ol>` : `<p>${rich(x.ex)}</p>`}<p><a class="go" href="#/art/${x.art}">要点を読む</a></p></details>`;
    const nr = !run.pn && newEnd() && !dayEnd();   // nr：この回で新しい問題が今日の数に届き、復習が残っている。復習へ進むボタンと、そのまま続けるボタン（go1）を、上の知らせにまとめる。続けるものがこの回にないときは、ホームの「次にすること」へ進む
    const fb = fo ? btn('follow', `${fo.t}<small>${fo.m}</small>`, nr) : '', mb = fo || nr ? m.replace('class="btn"', 'class="btn sub"') : m, cr = nr && course(), go1 = nr && (fb || mb || (cr ? btn(['cards', 'quiz'].includes(cr.now[0]) ? 'fresh' : 'step:' + cr.now[0], `続けて次へ進む<small>${cr.f.name}　${cr.now[1]}</small>`, 1) : '')), rest = (fb + mb).replace(go1 || '', '');
    return [run.title, (!run.pd && dayEnd() ? PACE.fin(pace()) : nr ? PACE.near(dueNow(), go1) : '') + `<div class="card"><h3>${run.n}問が終わりました</h3>${stats([[`${run.good}／${run.n}`, '正解'], ...[[u[0], '新しく正解'], [u[1], '復習へ'], [u[2], '定着']].filter(x => x[0]).map(([n, t]) => [plus(n), t])])}<p class="m">${k ? `定着した問題は、${S.range === 'ABC' ? '全部' : '重要度' + [...S.range].join('・')}で${k}問です。` : ''}${run.n < 2 && run.ids.some(id => SRS.learning(S.items[id])) ? '少し時間をおいて、「今日の復習」にもう一度出ます。' : ''}${u[2] ? '' : '次に出すまでの間隔が21日以上になると「定着」です。'}</p>${rest}${btn('up:' + run.home, run.home === 'home' ? 'ホームへ戻る' : run.home === 'log' ? '記録へ戻る' : '一覧へ戻る', nr || m || fo)}${fixBtn()}</div>`
      + (ng.length ? `<h2>今回できなかったもの（${ng.length}問）</h2><div class="list rv">${ng.map(back).join('')}</div>` : '')];
  }
  const x = by(all(), run.ids[run.i]), a = by(DATA.arts, x.art), t = tries(), head = `<p class="m">${esc(a.no)}　${esc(a.name)}　<span id="cnt" style="white-space:nowrap">残り${SRS.rest(run, getI)}問</span>　<span id="good" style="white-space:nowrap">正解${run.good}</span>${t ? '　もう一度' : ''}</p>`, fix1 = run.i ? fixBtn() : '';   // fix1：問題の下に置く。答えを開くと消えるので、上に置くと問題が動く
  if(x.items){ const hole = (t, c) => `<button class="blank${c}" aria-label="空欄。押すと答えが見えます">${t}</button>`;
    return [run.title, `${seg('隠し方', [['full:', '空欄だけ隠す', !S.full], ['full:1', '全部隠す', S.full]])}` + head + `<div class="card"><h3>${esc(x.label)}</h3><p>${esc(x.lead)}</p><ol>${x.items.map(t => '<li>' + (S.full ? hole(esc(t.replace(/\{\{|\}\}/g, '')), ' full') : esc(t).replace(/\{\{(.+?)\}\}/g, (_, w) => hole(w, ''))) + '</li>').join('')}</ol><p class="m" id="hint">${S.full ? `全部で${x.items.length}項目です。声に出すか、頭の中で言ってから、押して確かめてください。` : '空欄を押すと、答えが見えます。'}</p></div>
    <div id="fix1">${fix1}</div><div id="rate" hidden><p class="m">条文：${rf(esc(a.no))}</p><p><a class="go" href="#/art/${a.id}">要点を読む</a></p></div>`, btn('open', 'すべての答えを見る')]; }
  if(run.pick == null) run.ord = x.opts.length > 2 ? shuffle(x.opts.map((_, i) => i)) : [0, 1];
  return [run.title, head + `<p class="q">${bold(x.q)}</p>${run.ord.map(i => `<button class="opt" data-act="ans:${i}">${esc(x.opts[i])}</button>`).join('')}<div id="ex" aria-live="polite">${fix1}</div>`, '', 'ask'];
},
calcs: f => two('calcs', '計算', f, { of: f => DATA.calc.list.filter(x => x.field === f), rows: l => l.map(x => { const o = S.calc[x.id]; return link('calc/' + x.id, x.name, x.law + (o ? `　${o.c}回中${o.k}回正解` : ''), null, x.art); }) }),
calc(id){
  const c = by(DATA.calc.list, id); if(!c) return null;
  if(!K || K.id !== id || K.fin && !resume) { K = { id, q: c.make(Math.random), i: 0, miss: false, redo: redo1 }; redo1 = 0; const s = limit('calc', K.q); K.T = s ? { left: s * 1000, end: 0, over: false } : null; }
  const q = K.q, s = q.steps[K.i];
  return ['計算', `<p><span class="tag">${rf(esc(c.law))}</span>${esc(c.name)}</p><div class="card"><p>${esc(q.intro)}</p>${q.facts.length ? `<table>${q.facts.map(([a, b]) => `<tr><td>${esc(a)}</td><td class="n">${esc(b)}</td></tr>`).join('')}</table>` : ''}${q.line ? `<ul class="tl">${q.line.map(([d, t, nm, k]) => `<li class="${k}"><span class="m">${esc(d)}${t ? '　' + esc(t) : ''}</span><br><b>${esc(nm)}</b></li>`).join('')}</ul>` : ''}</div>`, `<div class="row" id="cb">${btn('show', '答えを見る', 1)}${btn('check', '答え合わせ')}</div>`, '',
    { key: `${id}-${K.i}`, size: 'mid', t: `第${K.i + 1}段階（全${q.steps.length}段階）`, html: `<div id="step"><h3>${esc(s.t)}</h3><p>${esc(s.h)}</p>${s.f.map(([t, , u]) => `<label class="in"><span>${esc(t)}</span><input type="text" inputmode="none" autocomplete="off">${u || '万円'}</label>`).join('')}<div id="ex" aria-live="polite"></div></div>` }];
},
sets(f){   // 総合問題。このアプリが独自に作った長い問題。分野ごと
  const of = f => DATA.past.filter(p => p.orig && p.field === f), out = (l => l.length - inR(l).length)(DATA.past.filter(p => p.orig));
  const v = two('sets', '総合問題', f, { of, sub: l => [`解き終わり ${l.filter(donePast).length}／${l.length}問`], rows: l => l.map(p => pastRow(p)) });
  if(v) v[1] += (out && !f ? `<p class="m">選んでいない重要度の問題が、あと${out}問あります。</p>` : '') + '<p class="m">このアプリが独自に作った問題です。時間がないときは、問題を開いて「構成だけ」を選ぶと、3〜10分で練習できます。</p>'; return v;
},
// 過去問。1回分ずつ
years: () => ['過去問', '<p>税理士試験「国税徴収法」の過去問です。回を選ぶと、1問ずつでも、1回分を通してでも解けます。新しい3回は、直前の時期に1回分を通して解けるように、残しておくのがおすすめです。</p>' + list(YEARS.map(y => link('year/' + y.id, yName(y), `全${y.list.length}問　解き終わり${y.list.filter(donePast).length}問`)))],
year(id){
  const y = by(YEARS, id); if(!y) return null; const two = +(y.list.map(p => p.text.match(/〔第二問〕\s*（(\d+)点/)).find(m => m) || [0, 50])[1], full = [100 - two, two], got = y.list.map(p => S.past[p.id]).filter(o => o && o.f), ds = got.map(o => o.d), near = Math.max(...ds) - Math.min(...ds) <= 3, sum = [1, 2].map(k => { const l = y.list.filter(p => part(p) === k), q = `第${'一二'[k - 1]}問`, gs = Object.entries(PTS[y.id] || { [q]: full[k - 1] }).filter(([g]) => g.startsWith(q));
    return near && l.every(p => S.past[p.id] && S.past[p.id].f) ? Math.round(gs.reduce((a, [g, pt]) => { const m = l.filter(p => p.title.startsWith(y.name + ' ' + g)), t = m.reduce((s, p) => s + p.mins, 0); return a + pt * m.reduce((s, p) => s + p.mins / t * S.past[p.id].s / p.points.length, 0); }, 0)) : null; });
  return ['過去問', `<h2>${esc(yName(y))}</h2><h3 class="kh">1問ずつ解く</h3>${list(y.list.map(p => pastRow(p, p.title.replace(y.name + ' ', ''), by(DATA.fields, p.field).name + '　')))}<h3 class="kh">1回分を通して解く</h3>`
    + (S.clk && S.clk.id === 'y' + id ? grading() ? `<p>${btn('gnext', `採点の続きへ<small>あと${y.list.filter(p => !(S.past[p.id] || {}).f).length}問</small>`)}</p><p>${btn('timer0', '採点をやめる', 1)}</p>` : (Clk.waits('y' + id) ? `<p>${btn('back:1', `続きから始める<small>残り${Clk.text(Clk.left())}</small>`)}</p>` : '') + `<p>${btn('timer0', '時計を消して、初めからにする', 1)}</p>` : `<p>${btn('begin:1', '時間を計って始める<small>120分</small>')}</p>`) + PDF(y.list[0].src)
    + '<div class="card"><p>本番は2時間です。始めると、最初の問が出ます。先に全部の問題に目を通し、解けるものから始めます。目安の時間を過ぎたら、残して次の問題へ進みます。最後の問題から採点へ進むと、1問目から順に採点できます。時計は、画面の上でいつでも止められます。本番は、答案を手で書きます。直前の時期は、書く速さにも慣れておくと安心です。</p></div>'
    + `<div class="card"><h3>得点の目安</h3>${sum.map((v, i) => `<p>第${'一二'[i]}問　${v == null ? near || got.length < y.list.length ? '採点していない問があります' : '採点した日が離れています' : v + `／${full[i]}点`}</p>`).join('')}${sum.every(v => v != null) ? `<p class="res">合計　${sum[0] + sum[1]}点</p>` : ''}<p class="m">書けた項目の割合を、点に直したものです。${PTS[y.id] ? '問ごとの配点は公表されたもので、小問の中は' : '問ごとの配点が公表されていないので、'}目安の時間で分けています。実際の採点とは違います。すべての問を3日以内に採点したときに出します。合格の基準は、どの科目も満点の60％です（<a href="https://www.nta.go.jp/taxes/zeirishi/zeirishishiken/gaiyo/gaiyou.htm" target="_blank" rel="noopener">国税庁 税理士試験の概要</a>）。</p></div>`];
},
past(id){
  const p = by(DATA.past, id); if(!p) return null; const all = S.past[id] || {}, y = yearOf(id), o = sheetOf(id), b = isB(id);
  const nm = kindOf(p), head = `<h2>${esc(p.title)}</h2>
    ${y ? `<p class="m"><a href="#/year/${y.id}">${esc(yName(y))}</a>を通して解いています。</p>` : seg('練習のしかた', [['mode:', '答案を書く', !b], ['mode:1', '構成だけ', b]])}`, only = onlyOf(p) ? `<p class="only">この画面で答えるのは、${onlyOf(p)}だけです。</p>` : '';
  const wait = scored !== id && Clk.waits(y ? S.clk.id : id), old = p.old ? `<p class="m">${esc(p.old)}</p>` : ''; if(!begun(id) || wait) return [nm, head + old + (wait ? Clk.again() : Clk.card(pMins(p)) + (p.src ? PDF(p.src) : '')) + only + (!wait && o.s != null ? `<p class="m">${b ? '構成だけの練習は、前回' : '前回は'}${o.s}／${p.points.length}項目でした（${onDay(o.d)}）。</p>` : '')];
  return [nm, `${head}${o.f || y ? '' : Clk.redo(id)}${old}${only}<div class="card">${doc(p.text)}${p.src ? `<p class="m" style="margin-top:12px">出典：国税庁ホームページ（<a href="${p.src}" target="_blank" rel="noopener">税理士試験 試験問題</a>）を加工して作成</p>` : ''}</div>
    ${o.s != null ? `<div class="card"><p>${b ? '構成だけの練習は、前回' : '前回は'}${o.s}／${p.points.length}項目でした（${onDay(o.d)}）。</p>${o.f ? btn('retry', 'もう一度解く') : ''}</div>` : ''}
    ${o.f ? (o.a ? `<h2>前回の答案</h2><div class="card pre">${esc(o.a)}</div>` : '') + btn('score', '前回の採点を見る', 1) : ''}
    <div id="sc" hidden><div id="my"></div><h2>答案の骨子</h2><div class="card"><ul>${p.outline.map(x => `<li>${rich(x)}</li>`).join('')}</ul></div><h2>関係する要点</h2>${list(p.arts.map(a => { const x = by(DATA.arts, a); return link('art/' + a, x.name, x.no, null, a); }))}${p.note ? `<div class="card"><h3>注意</h3><p>${rich(p.note)}</p></div>` : ''}
    <h2>採点</h2><div class="card"><div id="grs">${marksBox(p)}</div><p id="pt" class="res" style="margin-top:12px" aria-live="polite"></p>${o.f ? '' : `<p class="m">「一部」は、0.5項目として数えます。${b ? '文になっていなくても、条文と結論が合っていれば「書けた」です。' : '言葉や数字が抜けていたら「一部」です。'}選んでいない項目は「書けなかった」になります。</p>`}</div>
    <p class="m">骨子と採点項目は、このアプリが独自に作ったものです。公式の解答ではありません。${p.point ? `<a href="${p.point}" target="_blank" rel="noopener">国税庁「出題のポイント」</a>` : ''}</p>${o.f ? recBox(p) : btn('done', 'この採点を記録する')}</div>`, !o.f ? barOf(id) : y && grading() ? btn('gnext', `次の採点へ<small>${esc(nameIn(y, toGrade(y)))}</small>`) : '', '', o.f ? null : { key: id, size: 'min', t: b ? '構成' : '答案', memo: o.memo || '', html: headsOf(p).length ? Ans.parts.html(headsOf(p), o.a, b ? '構成' : '答え') : `<label class="m" for="ans">${b ? '使う条文・結論・金額だけを、問ごとに書き出します（書かずに、頭の中でもかまいません）' : '答案（書かずに、頭の中で組み立ててもかまいません）'}</label><textarea id="ans" maxlength="20000"></textarea>` }];
},
log(){
  const sum = a => { const l = a.map(rec).filter(Boolean); return [l.reduce((t, o) => t + o.c, 0), rate(l)]; }, days = dayList();
  const daily = PACE.log(S.days, today(), gain(units()), S.range !== 'ABC') + more(days.length, 'days', `日ごとの数を見る（${days.length}日）`), gs = courses(), fs = DATA.fields.filter(f => gs.some(g => g.f.id === f.id));
  const c = sum(DATA.cards), q = sum(DATA.quiz), k = sum(DATA.calc.list), near = days.filter(d => d > today() - 30).map(d => ({ c: S.days[d].c, k: S.days[d].k })), why = DATA.past.flatMap(p => [S.past[p.id], (S.past[p.id] || {}).z].filter(Boolean).flatMap(o => Object.values(o.w)));
  const weak = weakAll();
  return ['記録', '<p id="msg" class="res ok-t" role="status"></p>' + daily
    + '<h2>分野ごとの進み具合</h2>' + list([link('fields', '全部の分野を見る', `定着${S.range === 'ABC' ? '' : `（${[...S.range].join('・')}）`} ${gain(inR(units()))[0]}／${gain(inR(units()))[3]}問　ひととおり終えた分野 ${fs.filter(f => !gs.some(g => g.f.id === f.id && left1(g))).length}／${fs.length}`, gain(inR(units())))])
    + '<h2>間違いの多い条文</h2>' + rangeNote() + (weak.length ? list(weak.slice(0, 3).map(weakRow)) + missBtn() + more(weak.length > 3, 'misses', `全部見る（${weak.length}条）`) : '<div class="card"><p class="m">間違えたものがあると、ここに表示します。</p></div>')
    + `<h2>学び方ごとの記録</h2><div class="card"><table><tr><th>学び方</th><th class="n">回数</th><th class="n">正答率</th></tr>${[['暗記カード', c], ['一問一答', q], ['計算', k]].map(([t, x]) => `<tr><td>${t}</td><td class="n">${x[0]}</td><td class="n">${x[1]}</td></tr>`).join('')}${['総合問題', '過去問'].map(t => { const l = DATA.past.filter(p => kindOf(p) === t); return `<tr><td>${t}</td><td class="n">${l.filter(donePast).length}／${l.length}問</td><td class="n">−</td></tr>`; }).join('')}</table><p class="m" style="margin-top:8px">${near.some(x => x.c) ? `最近30日の正答率は、${rate(near)}です。` : ''}暗記は「もう一度」のほかを選んだとき、計算は全段階を一度で正解したときに数えます。</p>${why.length ? `<p class="m">総合問題・過去問で書けなかった理由：${Object.entries(WHY).map(([k, t]) => [t, why.filter(x => x === k).length]).filter(x => x[1]).map(([t, n]) => `${t} ${n}`).join('、')}（それぞれの問題の、前回の採点）</p>` : ''}</div>`
    + `<p><a class="go" href="#/set/data">エクスポート・インポート・削除</a></p>`];
},
days: () => ['日ごとの記録', dayBox(dayList())],
misses: () => ['間違いの多い条文', rangeNote() + (weakAll().length ? missBtn() + list(weakAll().map(weakRow)) : '<div class="card"><p class="m">間違えたものがあると、ここに表示します。</p></div>')],
fields: () => ['分野ごとの進み具合', '<p class="m">暗記カード・一問一答・計算を合わせた数です。分野を押すと、中身を全部見られます。</p>' + legend + NINE + fields()],
set: () => ['設定', `<h2 class="sec">表示</h2><div class="card">${item('外観モード', '<div id="lookbox">' + lookBox() + '</div>', '「自動」は、端末の設定に合わせます。')}${item('文字の大きさ', '<div id="sizebox">' + sizeBox() + '</div>', 'このサイトのほかのアプリにも、同じ大きさが使われます。')}</div>
  <h2 class="sec">練習</h2><div class="card">${item('試験日', `<input type="date" id="exam" aria-label="試験日" value="${EXAM.pick(S.exam, today()).date}">`, `<span id="examnote" tabindex="-1">${EXAM.note(S.exam, today())}</span><br>公告が出たら、国税徴収法の試験日を選んでください。次の復習が試験の後になるときは、試験の前に、最後の確認を入れます。`)}</div>
  <h2 class="sec">時間制限</h2><div class="card">${Object.keys(TIME).map(k => `<div class="it" id="t_${k}">${timeBox(k)}</div>`).join('')}<p class="m">「ゆっくり・標準・速い」は、問題の長さに合わせて1問ごとに時間が変わります。「指定」は、どの問題も同じ時間になります。数字を押すと、入力もできます。時間を過ぎても最後まで解けますが、正解しても「難しい」として記録します。</p></div>
  <p class="mid"><button class="tx" data-act="reset">設定を初期値に戻す</button></p>
  <h2 class="sec" id="data">学習記録</h2><p id="msg" class="res ok-t" role="status"></p><div class="card"><div class="it"><h3>別の端末に移す</h3><p class="m">記録は、この端末のブラウザの中だけに保存します。機種を変えるときや、記録が消えたときのために、ときどきエクスポートしておいてください。移すときは、そのファイルを新しい端末でインポートします。</p>
  <div class="acts">${btn('export', 'エクスポート', 1)}${btn('pickfile', 'インポート', 1)}</div><p class="m" id="exs" style="text-align:right">${expStatus()}</p><input type="file" id="file" accept=".json,application/json,text/plain" hidden>
  <div id="im" aria-live="polite"></div></div>
  <div class="it"><h3>学習記録を削除</h3><p class="m">回数、復習の予定、答案、採点をすべて消します。直前の記録は1つだけ残り、「前に戻す」で戻せます。設定は残ります。</p><div class="acts">${(u => u && clean(u.state) ? btn('undo', `${u.kind === '削除' ? '削除' : 'インポート'}の前に戻す<small>${esc(stamp(num(u.at, 0, 1e14)))}</small>`, 1) : '')(parse(get(KEY + 'Undo')))}<button class="btn sub red" data-act="del">削除する</button></div></div></div>
  ${list([link('howto', '使い方'), link('about', 'このアプリについて')])}`],
howto: () => ['使い方', `<div class="card"><ul><li><b>進め方</b>：1つの分野を、要点 → 暗記カード → 一問一答 → 計算 → 過去問（ない分野などでは総合問題）の順に進めます。ホームの「今の分野」のボタンを押していけば、この順に出ます。</li><li><b>要点の問題</b>：要点は、1項目読むたびに、やさしい問題で理解を確かめます。間違えた問題は、最後にもう一度出ます。途中で閉じても、続きから始まります。復習と定着の回数には入りません。</li>${PACE.how('選んでいる重要度の、暗記カード・一問一答・計算', '過去問')}<li><b>重要度</b>：Aは、公表された過去${TERMS}回の試験（第69〜76回と、第76回の再試験）で2回以上出た条文です。Bは、1回出た条文と、ほかの条文の前提になる基本の条文です。Cは、それ以外です。それまで出ていない条文が出ることも多いので、Cは「出ない」ではなく「後回し」の目安です。時間が足りないときは、Cを後にします。</li><li><b>重要度で絞り込む</b>：ホームのA・B・Cは、押すたびに付いたり外れたりします。一覧、まとめて解く問題、今日の復習が、選んだ重要度だけになります。</li>${SRS.how(true, '時間制限を過ぎて正解したもの')}<li><b>今日の計算</b>：計算の復習は、時間がかかるので、暗記・一問一答と分けて出します。</li><li><b>暗記カード</b>：空欄が言えるようになったら、「全部隠す」に切り替えます。項目を全部言えるまで続けると、答案に書ける力が付きます。評価を押し間違えたときは、次の問題の上にある「前の評価を直す」で直せます。</li><li><b>答案に書く文</b>：重要度Aの条文と、文で問われやすい重要度Bの条文の要点にあります。条文の言葉をもとに独自にまとめたもので、模範解答ではありません。覚えたら、見ないで言えるかを確かめてください。</li><li><b>答えの欄</b>：計算・総合問題・過去問では、画面の下にあります。上のつまみを指で動かすと、大きさが変わり、問題を見ながら答えを入れられます。計算の欄を押すと、その欄と電卓だけになります。採点を始めた後に開くと、骨子と自分の答案を見比べられます。スマホを横にすると、左に問題、右に答えの欄が並びます。</li><li><b>メモ</b>：総合問題・過去問では、答えの欄を引き上げると、右上に「メモ」が出ます。日付の整理や、後で戻る所を、問題ごとに書いておけます。</li><li><b>時計</b>：総合問題・過去問を開くと、先に「時間を計って始める」が出ます。残り時間は画面の上に出て、押すと止まり、もう一度押すと動きます。ほかの画面へ移ると自動で止まり、戻ると続きから始められます。問題を開いたままアプリを閉じている間は、時計が進みます。</li><li><b>目次</b>：長い問題では、画面の上に、今見ている所が出ます。押すと目次が開き、ほかの所へ移れます。移った後にもう一度開くと、いちばん上の行で、元の場所に戻れます。</li><li><b>総合問題・過去問</b>：総合問題は、このアプリが独自に作った問題で、分野ごとに並んでいます。過去問は、本試験の問題で、回ごとに並んでいます。根拠の条文、要件、設例への当てはめ、結論の順に書けたかを確かめます。言葉は合っていても要件が足りないときは、「一部」にします。合格の基準は60点ですが、自己採点は甘くなりやすいので、1回分を通して75点以上を続けて2回とることを目標にしてください。</li><li><b>答案の採点</b>：答案を入力すると、項目ごとに、必要な言葉・条文・金額があるかを調べて、「書けた」「一部」「書けなかった」を仮に選びます。文の意味は読めません。別の言い方で正しく書いたものを見落とすことも、結論が逆のものを「書けた」にすることもあるので、骨子と比べて、違うものは選び直してください。書かずに、自分で選ぶこともできます。答案は端末の中だけで調べ、外部には送りません。</li><li><b>開くブラウザ</b>：いつも同じ端末の Safari か Chrome で開いてください。LINE などのアプリの中で開くと、記録が別になります。</li><li><b>記録の控え</b>：ブラウザによっては、1週間ほど開かないと、記録が自動で消えることがあります。しばらく使わないときは、先に設定の「学習記録」でエクスポートしてください。</li></ul></div>`],
about: () => ['このアプリについて', `<div class="card"><ul><li>税理士試験「国税徴収法」の学習用です。国税庁や試験の実施機関とは関係ありません。</li><li>国税徴収法は、次の試験のときに施行されている見込みの条文に合わせています。試験で使う法令の基準日は、公告で必ず確かめてください。</li><li>解説、問題、答案の骨子は、条文と国税庁の基本通達をもとに独自に作りました。誤りがある場合があります。</li><li>過去問の問題文は、国税庁ホームページの公表資料を加工して作成しました。</li><li>学習記録や答案を、外部に送ることはありません。</li><li>一度開いておけば、電波がない所でも使えます。e-Govの条文や、国税庁のページへのリンクは開けません。</li></ul></div><p class="m">参考：<a href="https://laws.e-gov.go.jp/law/334AC0000000147" target="_blank" rel="noopener">e-Gov法令検索 国税徴収法</a>、<a href="https://www.nta.go.jp/taxes/zeirishi/zeirishishiken/zeirishi.htm" target="_blank" rel="noopener">国税庁 税理士試験</a></p>`],
};
const NINE = '<p class="m">過去9回：第69〜76回と、第76回の再試験</p>', outs = id => `過去${TERMS}回中 約${new Set(DATA.past.filter(q => !q.orig && q.arts.some(a => by(DATA.arts, a).field === id)).map(TERM)).size}回`;
const fields = () => { const l = DATA.fields.map(f => { if(!f.ready) return `<div class="off"><span class="t"><b>${esc(f.name)}</b><span class="m">準備中</span></span></div>`; const p = gain(units().filter(x => (x.field || fieldOf(x)) === f.id)); return link('field/' + f.id, f.name, `定着 ${p[0]}／${p[3]}問　${outs(f.id)}`, p); }).join(''); return list([l]); };
// 学び方の一覧。ホーム・覚える・解くで、同じ言葉を使う。説明は「何をするか」を書く
const READ = () => link('points', '要点', '決まりを読む'), CARD = () => link('cards', '暗記カード', '空欄を思い出す'), DO = () => [link('quizzes', '一問一答', '選んで答える'), link('calcs', '計算', '段階ごとに答えを出す'), link('sets', '総合問題', '答案を書き、採点する'), link('years', '過去問', '答案を書き、採点する')];
const artRows = (l, k, u) => DATA.arts.flatMap(a => { const c = l.filter(x => x.art === a.id); return c.length ? [link(`run/${k}/${a.id}`, a.name, `${a.no}　${c.length}${u}`, gain(c), a.id)] : []; });
// 2段の一覧。h（例：quizzes）で分野を選び、h/(分野) で「まとめて」か1つずつを選ぶ。of: その分野の中身、sub: 分野の行の説明（省くと定着の数と線）、all: まとめて解くボタン [押したときの動き, 名前, 数]、each: 1つずつの見出し、rows: 1つずつの行、top: 一覧の上に出すもの
function two(h, t, f, { of, sub, note = '', all: m, each, rows, top }){
  const go = f => m ? btn(m[0] + (f ? ':' + f : ''), `${f ? '' : '全分野から'}${m[1]}<small>苦手なもの、まだのものから${m[2]}</small>`) : '', prog = l => { const g = gain(l); return [`定着 ${g[0]}／${g[3]}問`, g]; };
  if(f){ const x = by(DATA.fields, f), l = x && inR(of(f)); return x && [t, `<h2>${esc(x.name)}</h2>` + rangeNote() + (l.length ? go(f) + (top ? top(f, l) : '') + (m ? `<h3 class="kh">${each}</h3>${legend}` : '') + list(rows(l)) : none)]; }
  const l = DATA.fields.map(x => [x, inR(of(x.id))]).filter(x => x[1].length); return [t, rangeNote() + (l.length ? go() + '<h2>分野から選ぶ</h2>' + (sub ? note : legend) + list(l.map(([x, l]) => link(`${h}/${x.id}`, x.name, ...(sub || prog)(l, x.id)))) : none)]; }

/* ---------- 要点の問題 ----------
   要点を1項目ずつ読み、読んだらすぐ、その項目の問題に答える（共通型と同じ流れ）。中身は data/ask.js。
   R：f 分野、ids 項目の id、n 今の項目（ids の長さなら、終わりか「もう一度」）、i 何問目か（null は本文）、ng 間違えたままの問題 [id, 番号]、bad 初めに間違えた数（分からなければ null）、ord 選択肢の並び、pick 選んだもの */
const artBody = a => `<div class="card"><p>${rich(a.lead)}</p></div>${DATA.why[a.id] ? `<div class="card"><h3>趣旨</h3><p>${rich(DATA.why[a.id])}</p></div>` : ''}`
  + a.secs.map(([h, l]) => { const o = h === '要件' || h === '手続の流れ' ? 'ol' : 'ul'; return `<div class="card"><h3>${rich(h)}</h3>${l.length === 1 ? `<p>${rich(l[0])}</p>` : `<${o}>${l.map(x => `<li>${rich(x)}</li>`).join('')}</${o}>`}</div>`; }).join('');
const askOn = f => DATA.arts.filter(a => a.field === f).every(a => DATA.ask[a.id]), askEnd = l => l.every(a => S.pt[a.id] && !S.pt[a.id].length), askQ = l => l.reduce((t, a) => t + DATA.ask[a.id].length, 0);
const askBox = (f, l) => { if(!askOn(f)) return ''; const n = l.filter(a => S.pt[a.id]).length, end = askEnd(l); return btn((end ? 'pbeg:' : 'pgo:') + f, `${end ? 'もう一度、問題で確かめながら読む' : n ? '続きから読む' : '問題で確かめながら読む'}<small>${n && !end ? `${l.length}項目のうち${n}項目まで` : `${l.length}項目・${askQ(l)}問`}</small>`, end) + '<h3 class="kh">1項目ずつ選ぶ</h3>'; };
let R = null; const askR = () => { const [id, i] = R.n < R.ids.length ? [R.ids[R.n], R.i] : R.ng[0]; return DATA.ask[id][i]; }, ordR = () => { R.pick = null; R.ord = shuffle(askR()[1].map((_, i) => i)); };
const nextR = () => { const n = R.ids.findIndex(id => !S.pt[id]); R.n = n < 0 ? R.ids.length : n; R.i = null; };
function pointStep(f){
  const l = by(DATA.fields, f) && askOn(f) ? inR(DATA.arts.filter(a => a.field === f)) : []; if(!l.length) return null; const ids = l.map(a => a.id), N = ids.length;
  if(!R || R.f !== f || R.ids.join() !== ids.join()){ R = { f, ids, ng: ids.flatMap(id => (S.pt[id] || []).map(i => [id, i])) }; R.bad = askEnd(l) ? null : R.ng.length; nextR(); if(R.n >= N && R.ng.length) ordR(); }
  const re = R.n >= N, a = by(DATA.arts, re && R.ng.length ? R.ng[0][0] : ids[R.n]), done = ids.filter(id => S.pt[id]).length, bar = `<div class="pg pn" role="img" aria-label="${N}項目のうち${done}項目が終わりました">${ids.map((id, i) => `<i class="${i === R.n ? 'c' : S.pt[id] ? 'd' : ''}"${i === R.n ? ` style="--p:${R.i == null ? 30 : 70}%"` : ''}></i>`).join('')}</div>`;
  if(re && !R.ng.length) return ['要点', bar + `<div class="card fin"><h2 class="ok-t" style="margin-top:0">${N}項目を読み終えました</h2>${R.bad == null ? '' : `<p>${askQ(l)}問のうち、${askQ(l) - R.bad}問が1回で正解でした。${R.bad ? '間違えた問題も、解き直して正解しました。' : ''}</p>`}</div><p><a class="go" href="#/points/${f}">要点の一覧へ</a></p>${ids.some(id => DATA.write[id]) ? '<p class="m">一覧から項目を開くと、答案に書く文も読めます。</p>' : ''}`, inR(DATA.cards.filter(c => fieldOf(c) === f)).length ? btn('cardsAll:' + f, '暗記カードへ進む') : ''];
  const top = `<p class="qh m"><span>${esc(by(DATA.fields, f).name)}</span><span>${re ? '間違えた問題をもう一度' : `${R.n + 1}／${N}項目`}</span></p>`, qs = DATA.ask[a.id];
  if(R.i == null && !re) return ['要点', bar + top + `<h2 style="margin-top:0">${esc(a.name)}</h2><p><span class="tag">${rf(esc(a.no))}</span></p>${artBody(a)}`, (R.n ? x => `<div class="row ip"><button class="btn sub" data-act="pprev">前の項目</button>${x}</div>` : x => x)(btn('pask', `確かめる（${qs.length}問）`))];
  const [q, o, ex] = askR(), on = R.pick != null, ok = R.pick === 0, more = !re && R.i + 1 < qs.length, rest = ids.some(id => !S.pt[id] && id !== a.id), last = re ? R.ng.length < 2 && ok : !rest && !R.ng.length;
  return ['要点', bar + top + `<p class="m">${esc(a.no)}　${esc(a.name)}</p><p class="q">${bold(q)}</p>${R.ord.map(i => `<button class="opt${on && !i ? ' ok' : on && i === R.pick ? ' ng' : ''}" data-act="pans:${i}"${on ? ' disabled' : ''}>${on && !i ? `<small>${ok ? '選んだ答え・正しい答え' : '正しい答え'}</small>` : on && i === R.pick ? '<small>選んだ答え</small>' : ''}${esc(o[i])}</button>`).join('')}<div id="ex" aria-live="polite">${on ? `<div class="card"><p class="res ${ok ? 'ok-t' : 'ng-t'}">${ok ? '正解です' : '不正解です'}</p><p>${rich(ex)}</p>${ok || re || !R.ng.some(x => x[0] === a.id && x[1] === R.i) ? '' : '<p class="m">この問題は、最後にもう一度出ます。</p>'}</div>${ok ? '' : `<details class="pb"><summary>要点の本文を見る</summary>${artBody(a)}</details>`}` : ''}</div>`,
    on ? btn('pnext', more || re && !last ? '次の問題へ' : last ? '結果を見る' : rest ? '次の項目へ' : '間違えた問題をもう一度') : '', on ? '' : 'ask'];
}

/* ---------- 画面の切りかえ ---------- */
const TAB = { home: 'home', review: 'home', set: 'home', howto: 'home', about: 'home', intro: 'learn', learn: 'learn', points: 'learn', art: 'learn', cards: 'learn', days: 'log', misses: 'log', fields: 'log', field: 'log', solve: 'solve', quizzes: 'solve', calcs: 'solve', calc: 'solve', sets: 'solve', past: 'solve', log: 'log', years: 'solve', year: 'solve' };
const UP = { review: 'home', intro: 'learn', years: 'solve', year: 'years', howto: 'set', about: 'set', set: 'home', points: 'learn', cards: 'learn', days: 'log', misses: 'log', fields: 'log', field: 'fields', art: 'points', quizzes: 'solve', calcs: 'solve', sets: 'solve', calc: 'calcs' };
const calm = matchMedia('(prefers-reduced-motion:reduce)'); let slide = 0;   // slide: めくった向き（1 次へ・-1 戻る）。新しいページを、その側からすべり込ませる
let I = null, K = null, redo1 = 0, cur = '', moved = false, scored = '', fixing = null;   // fixing: 採点を直している記録   redo1: 次に作る計算が、同じ日の解き直しなら、その日（記録に入れない）
// 採点の項目。答案を入力してあれば、自動で選んだ理由（見つかった言葉・見つからない言葉）を付ける
Grade.law = '国税徴収法|徴収法'; const autoOf = (p, o) => o.a.trim() ? Grade.check(p.points, DATA.grade[p.id], o.a) : null;
const gmarks = o => JSON.stringify([o.m, o.h, o.n]), byAuto = {};   // byAuto: 自動で選んだままの印。答案を書き直して開いたとき、手で直していなければ選び直す
const marksBox = p => { const o = sheetOf(p.id), r = autoOf(p, o); return (r && !o.f ? '<p class="m">入力した答案に、必要な言葉・条文・金額があるかを調べて、仮に選んであります。文の意味は読めないので、骨子と比べて、違うものは選び直してください。</p>' : !o.f ? '<p class="m">答案の入力がないので、自動では選んでいません。骨子と比べて、選んでください。</p>' : '') + p.points.map((x, i) => `<div class="gr"><p>${esc(x)}</p>${r ? `<p class="m au">${r[i].hit.length ? `<span>見つかった言葉：${esc(r[i].hit.join('、'))}</span>` : ''}${r[i].miss.length ? `<span>見つからない言葉：<b>${esc(r[i].miss.join('、'))}</b></span>` : ''}</p>` : ''}${seg('採点', [['m', '書けた'], ['h', '一部'], ['n', '書けなかった']].map(([g, t]) => [`gr:${i},${g}`, t, o[g].includes(i)]))}</div>`).join(''); };
const wipe = o => { o.a = ''; o.m = []; o.h = []; o.n = []; delete o.memo; delete o.f; };
const pos = {}, trail = [];
// 今の画面（home など）は、住所ではなく履歴の中（history.state.h）に覚える。画面を切りかえても、住所は変えない（ポーカーなどと同じ。変えると、iPhone の Safari が別の住所と見て、タブのアイコンを親ページの H に戻す）
// 画面のリンクを新しいタブで開いたときなど、住所の # の後ろに画面があれば、履歴に移して住所から消す
const at = () => { if(/^#\//.test(location.hash)) history.replaceState({ h: location.hash.slice(2) }, '', location.pathname + location.search); return history.state && history.state.h || 'home'; };
const go = h => { if(at() === h) draw(true); else { history.pushState({ h }, ''); draw(); } };
// 解いている途中の設定。下から開き、その学び方に関わるものだけを出す。開いている間は、1問ごとの残り時間を止める
let paused = null;
const nowQ = () => cur === 'run' || cur.startsWith('run/') ? run && by(all(), run.ids[run.i]) : null;
function openSheet(){
  const x = nowQ(), k = cur.startsWith('calc') ? 'calc' : x ? x.items ? 'cards' : 'quiz' : '', b = $('#sheet'); paused = T && T.end && !T.over ? T : null; if(paused) stopT();
  $('#sh1').textContent = '設定'; $('#sheet .sb').innerHTML = `<div class="card">${k ? `<div class="it"><div id="t_${k}">${timeBox(k)}</div><p class="m">変えた時間は、次の問題から使います。</p></div>` : ''}${item('文字の大きさ', '<div id="sizebox">' + sizeBox() + '</div>', '')}${item('外観モード', '<div id="lookbox">' + lookBox() + '</div>', '')}</div><p style="margin:0"><a class="go" href="#/set">すべての設定</a></p>`;
  b.showModal(); $('#sh1').focus();
}
// 分野を選ぶ小窓。重要度A・Bが残っている分野はA・Bを、終えた分野はCを出す
function openFields(){
  const gs = courses(), p = pinned(), n = g => g.steps.reduce((t, x) => [t[0] + x[4], t[1] + x[5]], [0, 0]), row = (v, t, m, on, off) => `<button data-act="pin:${v}" aria-pressed="${on}"${off ? ' disabled' : ''}><span class="t"><b>${t}</b><span class="m">${m}</span></span>${on ? CK : ''}</button>`;
  $('#sh1').textContent = '分野を変える'; $('#sheet .sb').innerHTML = `<div class="list pin">${row('', '自動', '重要度と、分野の順番で進めます', !p)}${DATA.fields.map(f => { const a = gs.filter(g => g.f.id === f.id), g = a.find(left1); if(!a.length) return ''; const [x, y] = n(g || a[0]); return row(g ? g.r + '-' + f.id : '', esc(f.name), g ? `${g.r === 'C' ? '重要度C　' : ''}${x ? `${x}／${y}まで進みました` : `まだ始めていません（全部で${y}）`}` : 'ひととおり終わりました', !!g && !!p && p.f.id === f.id, !g); }).join('')}</div><p class="m">選んだ分野が終わったら、自動に戻ります。今日の復習は、分野に関係なく出します。</p>`;
  $('#sheet').showModal(); $('#sh1').focus();
}
// 「はじめに」の案内。アプリを開いたときに、ホームでだけ出す（ほかの画面から戻ったときは出さない）
// 「はじめに」の問題。ひととおり解いた後、間違えた問題（I.re）を、正解するまでくり返す。iNow：今の問題の番号  iMore：この後に、まだ出す問題があるか
const iNow = L => I.i < L.length ? I.i : I.re[0], iMore = (L, ok) => I.i + 1 < L.length || (I.i < L.length ? I.ng.length : I.re.length - ok) > 0;
function openIntro(){
  const x = S.intro, n = DATA.intro.findIndex((_, i) => !x.d.includes(i)); if(cur !== 'home' || x.off || n < 0 || $('#sheet').open) return;
  $('#sh1').innerHTML = `<small>${x.s ? '「はじめに」の続き' : '初めて学ぶ方へ'}</small>はじめに`;
  $('#sheet .sb').innerHTML = `<p>${x.s ? `${DATA.intro.length}章のうち${x.d.length}章が終わりました。次は、第${n + 1}章「${esc(DATA.intro[n].t)}」です。` : `全体の流れと、よく出る言葉を、${DATA.intro.length}つの短い章で学べます（約15分）。「覚える」の「はじめに」からも、いつでも開けます。`}</p><div class="row ip"><button class="btn sub" data-act="shut">あとで</button>${btn('in:' + (x.s ? 'intro/' + (n + 1) : 'intro'), x.s ? '続きから' : '「はじめに」を開く')}</div><p style="margin:12px 0 0;text-align:center"><button class="tx" data-act="ioff">今後は表示しない</button></p>`;
  $('#sheet').classList.add('ask1'); $('#sheet').showModal(); $('#sh1').focus();
}
$('#sheet').addEventListener('close', () => {
  $('#sheet').classList.remove('ask1');
  const x = nowQ(), s = x && run.pick == null ? limit(x.items ? 'cards' : 'quiz', x) : 0; if(s && here){ run.tk = run.i + x.id + s; run.T = T; }   // 今の問題は、前の時間のまま続ける
  if(paused && paused === T) goT(); paused = null; $('#sheet .sb').innerHTML = ''; });
$('#sheet').addEventListener('click', e => { const s = e.currentTarget; if(e.target !== s) return; const c = s.classList.contains('ask1'); s.close(); const a = c && document.elementFromPoint(e.clientX, e.clientY); if(a && a.closest('nav a')) a.closest('nav a').click(); });   // 「はじめに」の案内が出ていても、下のメニューは1回で押せる
{ const g = $('.grab'), b = $('#sheet'); let y = null; const end = e => { if(y == null) return; const d = e.clientY - y; y = null; b.style.transform = ''; if(e.type === 'pointerup' && d > 70) b.close(); };   // 上の欄を下へ引くと閉じる
  g.addEventListener('pointerdown', e => { if(!e.target.closest('button')){ y = e.clientY; g.setPointerCapture(e.pointerId); } }); g.addEventListener('pointermove', e => { if(y != null) b.style.transform = `translateY(${Math.max(0, e.clientY - y)}px)`; }); g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end); }
// 解いている途中の問題で、読んでいた所。ほかの画面へ移っても、アプリを閉じても残す（記録のファイルには入れない）
let mid = false; const spotAt = h => (parse(get(KEY + 'Spot')) || {})[h] || 0, markSpot = () => { if(!cur || cur === 'run') return; const o = parse(get(KEY + 'Spot')) || {}, y = mid ? Math.round($('#main').scrollTop) : 0; if((o[cur] || 0) === y) return; if(y) o[cur] = y; else delete o[cur]; put(KEY + 'Spot', JSON.stringify(o)); }, offSpot = l => { const o = parse(get(KEY + 'Spot')) || {}; l.forEach(h => delete o[h]); put(KEY + 'Spot', JSON.stringify(o)); };
function draw(top){
  if($('#sheet').open) $('#sheet').close();
  if(here) here.y = $('#main').scrollTop; markSpot(); Clk.leave(cur);
  let h = at(), [k, a, b] = h.split('/'); if(k !== 'set') fitExam();
  if(k === 'past' && cur !== h && trail.at(-1) !== h && !resume){ const o = S.past[a]; if(o && o.b && o.z && o.z.f && o.z.d < today()) delete o.b; }   // 前の日に「構成だけ」を終えた問題は、「答案を書く」から始める
  let r = Object.hasOwn(P, k) ? P[k](a, b) : null; if(!r){ h = k = 'home'; r = P.home(); history.replaceState({ h }, ''); }
  const bk = cur !== h && (trail.at(-1) === h || trail.at(-2) === h);   // 前の画面に戻ったか
  if(cur && cur !== h){ pos[cur] = $('#main').scrollTop; if(trail.at(-1) !== h){ if(trail.at(-2) === h) trail.pop(); else trail.push(h); } } else if(!trail.length) trail.push(h);
  const back = cur !== h && !top && trail.at(-1) === h && pos[h] && (k === 'run' ? run.i >= run.ids.length : !/^(calc\/|past\/)/.test(h));
  const same = cur === h; cur = h; Clk.move();
  $('#ttl').textContent = r[0]; if(k === 'home') $('#ttl').innerHTML = `<a href="../zeirishi/">税理士試験</a> / <span>${esc(r[0])}</span>`;   // 科目の一覧へ戻る道
  document.title = (k === 'home' ? '' : r[0] + '｜') + '国税徴収法'; V.innerHTML = r[1]; V.className = r[3] || ''; act(r[2]); Ans.set(r[4]); document.body.classList.toggle('solve', !!r[4] || r[3] === 'ask' || k === 'calc' || k === 'run' && !run.stop && run.i < run.ids.length || k === 'past' && !!r[2]); toc(k);
  $('#back').textContent = k === 'intro' && a ? '‹ 一覧' : '‹ 戻る'; $('#back').hidden = ['home', 'learn', 'solve', 'log'].includes(k); $('#gear').hidden = k === 'set';
  const tab = TAB[k] || (run && run.tab ? run.tab : run && run.home === 'home' ? 'home' : run && /^quizzes/.test(run.home) ? 'solve' : 'learn');
  $$('nav a').forEach(x => x.hash === '#/' + tab ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'));
  // 途中の練習を、メニューごとに覚えておく。一覧へ戻ったら忘れる
  const rec = k === 'past' && sheetOf(a).f, live = k === 'calc' || k === 'past' && !rec || k === 'run' && run.i < run.ids.length, was = keep[tab], r1 = k === 'run' ? run : undefined;
  if(live){ if(was && was.h === h && was.run === r1){ here = was; if(resume || !moved) trail.splice(0, trail.length, ...was.trail); else was.trail = [...trail]; } else here = keep[tab] = { h, run: r1, trail: [...trail] }; if(r1 && run.tab === 'home') keep.rest = { run, d: today(), range: S.range }; }
  else { here = null; if(!['set', 'howto', 'about', 'art', 'intro'].includes(k)) delete keep[tab]; if(TAB[k] === k) trail.splice(0, trail.length, k); }
  $('#main').scrollTop = back && !same ? pos[h] : 0;
  if(k === 'set' && a === 'data' && !back) $('#main').scrollTop += $('#data').getBoundingClientRect().top - $('#main').getBoundingClientRect().top - 16;
  if(k !== 'calc') $('#den').hidden = true; aim();
  if(T) stopT();
  if(k === 'calc') T = K.T; else { const x = k === 'run' && run && !run.stop && run.pick == null && run.i < run.ids.length && by(all(), run.ids[run.i]), s = x ? limit(x.items ? 'cards' : 'quiz', x) : 0; const key = s && run.i + x.id + s; T = !s ? null : run.tk === key ? run.T : { left: s * 1000, end: 0, over: false }; if(s){ run.tk = key; run.T = T; } }
  goT(); keepRun();
  if(k === 'calc'){ if(K.v) $$('#step input').forEach((e, i) => e.value = K.v[i]); if(K.shown) A.shown(K.shown); }
  if(live && r1 && !run.stop && run.pick == null){ if(run.open) A.open(); else (run.bl || []).forEach(i => { const e = $$('.blank')[i]; if(e){ e.classList.add('open'); e.removeAttribute('aria-label'); } }); }
  if(slide){ if(k === 'intro' && !calm.matches && V.animate) V.animate([{ transform: `translateX(${slide * 48}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'ease-out' }); slide = 0; }
  if(k === 'intro'){ if(!S.intro.s && a){ S.intro.s = true; save(); } if(b === 'q' && I.pick != null) A.ians(I.pick); }
  if(k === 'run' && run && run.pick != null && run.i < run.ids.length) A.ans(run.pick);
  if(moved) $('#ttl').focus({ preventScroll: true }); moved = true;
  if(k === 'past' && $('#sc')){ const t = $$('#ab textarea'), was = scored === a; if(t.length){ if(t[0].id === 'ans') t[0].value = sheetOf(a).a; t.forEach(grow); } else $$('[data-act^="gr:"]').forEach(e => e.disabled = true); points(); if(was && (resume || rec && bk) || !rec && grading() && yearOf(a)){ A.score(); if(rec && pos[h]) $('#main').scrollTop = pos[h]; } }
  mid = k === 'past' && !rec && !!r[4] && !$('#v .begin'); if(resume){ $('#main').scrollTop = resume.y || 0; resume = null; } if(mid && !same) $('#main').scrollTop = spotAt(h); if($('#v .begin')) $('#main').scrollTop = 0;   // 始める画面は、いつも先頭から
}
// 電卓。tg は答えを入れる欄。欄を押すと開く。スマホのキーボードは出さない（パソコンでは、キーボードからも打てる）
const dn = Den.make(); let tg = null;
const face = () => { const t = Den.text(dn); $('#dv').textContent = t; $('#dv').classList.toggle('long', t.length > 9); $('#dm').textContent = Den.marks(dn); $('#dx span').textContent = Den.show(dn); };
// 目次に並べる見出し。問1・〔設例〕と、設例の中の番号（「上記7の差押え」のように、番号で引用されるため）
function toc(k){ const p = k === 'past' && $('#v .doc'); if(!p) return Toc.set(''); const l = [], add = (e, t, s, d) => l.push({ e, t, s, d }); let deep = false;
  for(const e of p.children){ const t = e.textContent, h = t.match(/^〔(設例\d*)〕/), q = t.match(/^(問\d)　/), n = t.match(/^(\d{1,2})　(.*)/); if(h || q){ deep = !!h; add(e, h ? h[1] : t, h ? h[1] : q[1], 0); } else if(deep && n) add(e, n[1] + ' ' + n[2], n[1], 1); }
  if($('#sc').offsetHeight) $$('#sc h2').forEach(e => add(e, e.textContent, e.textContent, 0)); Toc.set(cur, l, p); }
const scr = e => e.closest('#ab') || $('#main'), boxOf = m => m.getBoundingClientRect();
const aim = e => { const on = !$('#den').hidden, i = $$('#step input'); tg = !on ? null : e || i.find(x => !x.value) || i[0] || null; i.forEach(x => x.classList.toggle('tg', x === tg)); Ans.one(tg); if($('#cb')) $('#act').hidden = on; if(tg) seat(); };
Ans.onShut(() => { if(!$('#den').hidden) A.den(); });
const vals = () => { K.v = $$('#step input').map(x => x.value); };   // 計算の途中の答えを覚えておく
const grow = t => { const m = scr(t), y = m.scrollTop; t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; m.scrollTop = y; };
const points = () => { const o = sheetOf(pid()), all = by(DATA.past, pid()).points.length, n = o.m.length + o.h.length / 2, rest = all - o.m.length - o.h.length - o.n.length; $('#pt').textContent = `${n}／${all}項目${rest > 0 && rest < all ? `（あと${rest}項目）` : ''}`; return n; };
// 電卓を開いたとき、入力欄が見え、計算に使う数字が問題の欄に出る位置に合わせる
const seat = () => { const m = $('#ab'), b = boxOf(m), c = boxOf(tg); if(c.bottom > b.bottom - 14) m.scrollTop += c.bottom - b.bottom + 14; else if(c.top < b.top + 14) m.scrollTop -= b.top + 14 - c.top;
  const f = $('#v .card table,#v .card .tl'); if(f){ const v = $('#main'), b = boxOf(v), r = boxOf(f); if(r.bottom > b.bottom || r.top < b.top) v.scrollTop += r.top - b.top - 14; } };
const cid = () => { const [k, a] = at().split('/'); return k === 'year' ? 'y' + a : a; };
const pid = () => cur.split('/')[1];
const past = () => { const id = pid(), o = S.past[id] || (S.past[id] = newSheet()); return isB(id) ? o.z || (o.z = newSheet()) : o; };
const scale = () => { const v = parseFloat(get('bjTextScale')); return v >= .85 && v <= 1.8 ? v : 1; };
function look(){ document.documentElement.style.fontSize = scale() === 1 ? '' : scale() * 100 + '%'; const b = S.look === 'b' || S.look !== 'a' && matchMedia('(prefers-color-scheme:dark)').matches; document.documentElement.dataset.look = b ? 'b' : 'a'; $('meta[name=theme-color]').content = b ? '#0a3527' : '#f5f6f3'; }

/* ---------- 押したときの動き ---------- */
let incoming = null;
Clk.init({ get: () => S.clk, set: c => { S.clk = c; save(); }, ours, busy: () => !!T, name: id => id[0] === 'y' ? (by(YEARS, id.slice(1)) || {}).name || '1回分' : 'ほかの問題' });   // 過去問の時計。画面を離れても、読み込み直しても続く
const stamp = t => new Date(t).toLocaleString('ja-JP', { year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const size = s => { const n = (o, f) => Object.values(o).reduce((t, x) => t + f(x), 0); return [n(s.items, x => x.c), n(s.calc, x => x.c), n(s.past, x => x.s != null ? 1 : 0), n(s.past, x => x.a ? 1 : 0)]; }, sig = s => size(s).reduce((a, b) => a + b, 0);
const fileName = n => { const p = x => String(x).padStart(2, '0'), d = new Date(); return `choshuho-${n}-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`; };
function download(t, n){ const a = document.createElement('a'), u = URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.href = u; a.download = n; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }
const pack = () => JSON.stringify({ ...S, exportedAt: new Date().toISOString() });
const fileOf = f => new File([pack()], f, { type: 'application/json' }), canShare = f => !!(navigator.canShare && navigator.canShare({ files: [fileOf(f)] })), exported = f => { put(KEY + 'Meta', JSON.stringify({ at: Date.now(), since: 0, sig: sig(S), f })); if($('#exs')) $('#exs').innerHTML = expStatus(); };   // f：前回のファイルの名前
// 最後のエクスポートの日時。7日以上たち、記録が増えていたら案内する
function expMeta(){
  let m = parse(get(KEY + 'Meta')); if(!m || typeof m !== 'object'){ m = { at: 0, since: Date.now(), sig: sig(S) }; put(KEY + 'Meta', JSON.stringify(m)); }
  const day = t => { const d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }, n = today() - day(m.at || m.since);
  return [m, n, n >= 7 && sig(S) > 0 && sig(S) !== m.sig];
}
const expOld = () => expMeta()[2];
function expStatus(){
  const [m, n, old] = expMeta();
  return (m.at ? `最後にエクスポート：${esc(stamp(m.at))}（${n ? n + '日前' : '今日'}）` : 'まだエクスポートしていません。') + (old ? '<br><b>そろそろエクスポートしておくと安心です。</b>' : '');
}
const swap = (kind, s) => { put(KEY + 'Spot', null); mid = false; put(KEY + 'Undo', JSON.stringify({ kind, at: Date.now(), state: S })); S = s; run = K = here = R = null; keep = {}; keepRun(); save(); look(); };
const toast = t => { draw(true); $('#msg').textContent = t; $('#main').scrollTop += $('#data').getBoundingClientRect().top - $('#main').getBoundingClientRect().top - 16; };
function offer(text){
  const o = parse(text), d = clean(o), at = o && Date.parse(o.exportedAt); if(d) ['range', 'rank'].forEach(k => { if(!(k in o)) d[k] = S[k]; }); incoming = d;
  if(!d) $('#im').innerHTML = '<p>読み込めませんでした。国税徴収法でエクスポートした記録かどうかを確かめてください。</p>';
  else { const a = size(S), b = size(d), row = (t, x, y) => `<tr><td>${t}</td><td class="n">${x}</td><td class="n">${y}</td></tr>`;
    $('#im').innerHTML = `<h3>インポートする記録の確認</h3><table><tr><th></th><th class="n">今の記録</th><th class="n">このファイル</th></tr>${row('保存した日時', '−', at ? esc(stamp(at)) : '不明')}${[['カード・一問一答', '回'], ['計算', '回'], ['採点した過去問', '問'], ['書いた答案', '問']].map(([t, u], i) => row(t, a[i] + u, b[i] + u)).join('')}${row('絞り込む重要度', [...S.range].join('・'), [...d.range].join('・'))}</table><p style="margin-top:8px">今の記録は、このファイルの記録に置きかわります。試験日、時間制限、外観モードなどの設定も置きかわります。</p>${b.some((x, i) => x < a[i]) ? '<p><b>今の記録より少ない項目があります。</b></p>' : ''}<div class="row">${btn('importNo', 'やめる', 1)}${btn('importOk', '読み込む')}</div>`; }
  bottom('#im');
}
const focusOn = s => { const e = $(s); e.tabIndex = -1; e.focus({ preventScroll: true }); };   // 押したボタンが消えた後に、読み上げの位置を結果へ移す
// まとめて練習の10問。復習の日が来たもの → 間違いの多い条文のまだ見ていないもの → ほかのまだのもの → 前回できなかったもの → 残り → 今日解いたもの。
// 1つの条文は3問まで（足りないときを除く）。同じ条文は、なるべく続けない
function pick10(a, more){
  const n = {}, t = today(); all().forEach(x => { const o = S.items[x.id]; if(o){ const c = n[x.art] = n[x.art] || [0, 0]; c[0]++; if(!o.l) c[1]++; } });
  const w = x => { const [c, b] = n[x.art] || [0, 0]; return (b + 1) / (c + 4); }, k = x => { const o = S.items[x.id]; return !o ? w(x) > .25 ? 1 : 2 : o.d === t ? 5 : o.due <= t ? 0 : !o.l ? 3 : 4; };
  const l = shuffle(more ? later(a) : a).map(x => [k(x), k(x) === 2 ? 0 : -w(x), x]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => x[2]), num = {}, got = l.filter(x => (num[x.art] = (num[x.art] || 0) + 1) <= 3).slice(0, 10); l.forEach(x => { if(got.length < 10 && !got.includes(x)) got.push(x); });
  const out = []; while(got.length){ const c = x => got.filter(y => y.art === x.art).length, last = (out.at(-1) || {}).art, o = got.filter(x => x.art !== last), x = o.find(x => c(x) > got.length / 2) || o[0] || got[0]; got.splice(got.indexOf(x), 1); out.push(x); }
  return out.map(x => x.id); }
const marks = (a, i) => $$('.opt').forEach(o => { o.disabled = true; const n = +o.dataset.act.split(':')[1], good = n === a; if(good || n === i){ o.classList.add(good ? 'ok' : 'ng'); o.insertAdjacentHTML('afterbegin', `<small>${good ? n === i ? '選んだ答え・正しい答え' : '正しい答え' : '選んだ答え'}</small>`); } });
// 計算を解き終えた後の案内と、「難しい・簡単」への変更
const calcEnd = () => newly(K.mk.m) + `<p class="m" id="plan">${SRS.plan(S.calc[K.id], false)}</p>` + (K.free ? SRS.again(K.o, K.id, K.g) : '');
function regrade(g){ if(!K.mk || !K.free || K.g === g) return; const d = dayOf(today()), z = K.mk; if(K.o) S.calc[K.id] = K.o; else delete S.calc[K.id]; d.a = z.a || 0; d.m -= z.m; if(!z.same){ d.c--; d.k--; tally(d, K.o, K.g, today(), -1); } K.g = g; K.mk = mark(K.id, g, S.calc); $('#kg').innerHTML = calcEnd(); keepRun(); $(`[data-act="grade:${g}"]`).focus({ preventScroll: true }); }
const A = {
  // はじめに。章を進んだ後の「戻る」は、前の章ではなく章の一覧へ
  in(h){ if($('#sheet').open) $('#sheet').close(); while((trail.at(-1) || '').startsWith('intro/')) trail.pop(); if(h !== 'intro' && trail.at(-1) !== 'intro') trail.push('intro'); go(h); },
  ip(v){ const [n, p] = v.split(','); slide = +p > (+cur.split('/')[2] || 1) ? 1 : -1; trail.pop(); go(`intro/${n}` + (p > 1 ? '/' + p : '')); },   // 上の「一覧」で、章の一覧へ戻れるように、ページは通った順に残さない
  iq(n){ I = null; trail.pop(); go(`intro/${n}/q`); },
  ians(i){
    const L = DATA.intro[I.n - 1].q, x = L[iNow(L)], ok = +i === x[2], re = I.i >= L.length; if(I.pick == null){ I.pick = +i; if(!ok && !re) I.ng.push(I.i); if(!iMore(L, ok) && !S.intro.d.includes(I.n - 1)){ S.intro.d = [...S.intro.d, I.n - 1].sort(); save(); } }
    marks(x[2], +i); V.className = ''; $('#ex').innerHTML = `<div class="card"><p class="res ${ok ? 'ok-t' : 'ng-t'}">${ok ? '正解です' : '不正解です'}</p><p>${bold(x[3])}</p></div>`; act(btn('inext', iMore(L, ok) ? '次へ' : '結果を見る')); bottom('#ex'); },
  inext(){ const L = DATA.intro[I.n - 1].q; if(I.i < L.length){ if(++I.i === L.length) I.re = [...I.ng]; } else { const x = I.re.shift(); if(I.pick !== L[x][2]) I.re.push(x); } I.pick = null; draw(true); },
  ioff(){ S.intro.off = true; save(); $('#sheet').close(); },
  pgo(f){ R = null; go('points/' + f + '/1'); }, pbeg(f){ inR(DATA.arts.filter(a => a.field === f)).forEach(a => delete S.pt[a.id]); save(); A.pgo(f); },
  pask(){ R.i = 0; ordR(); draw(true); }, pback(){ R.i = null; draw(true); }, pprev(){ R.n--; R.i = null; draw(true); },
  pans(i){ if(R.pick != null) return; R.pick = +i; const id = R.ids[R.n]; if(id && !S.pt[id] && +i && !R.ng.some(x => x[0] === id && x[1] === R.i)){ R.ng.push([id, R.i]); R.bad++; }   // 数えるのは、初めに答えたときだけ
    const y = $('#main').scrollTop; draw(true); $('#main').scrollTop = y; bottom('#ex'); },
  pnext(){ const id = R.ids[R.n]; if(!id){ const x = R.ng.shift(); if(R.pick) R.ng.push(x); else if(!R.ng.length) R.ids.forEach(i => S.pt[i] = []); } else if(++R.i >= DATA.ask[id].length){ S.pt[id] = S.pt[id] || R.ng.filter(x => x[0] === id).map(x => x[1]); nextR(); } save(); if(R.i != null || R.n >= R.ids.length && R.ng.length) ordR(); draw(true); },
  to: h => go(h), review: x => startReview('review', x), miss: x => startReview('miss', x), wait: x => startReview('wait', x), fresh: startNew,
  step(k){ const g = course(), x = g && g.steps.find(x => x[0] === k); if(!x) return; const l = x[3]; if(k === 'points') return x[4] < x[5] ? A.pgo(g.f.id) : go('points/' + g.f.id); if(k === 'calc'){ const c = l.find(c => !S.calc[c.id]); return go(c ? 'calc/' + c.id : 'calcs'); } if(k === 'past') return go(x[4] ? (l[0].orig ? listOf(l[0]) : 'years') : 'past/' + l[0].id);
    const u = l.filter(x => !S.items[x.id]), t = k === 'cards'; start(k, u.length ? u.slice(0, ten1()).map(x => x.id) : pick10(l), t ? '暗記カード' : '一問一答', 'home', t ? 'learn' : 'solve'); },
  follow(){ const f = follow(); if(!f) return; if(f.calc) return go('calc/' + f.calc); const h = run.home; if(cur !== 'run') trail.pop(); start('quiz', f.ids, '一問一答', h.replace(/^cards/, 'quizzes'), 'solve'); },
  cards: id => go('run/cards/' + id), quiz: id => go('run/quiz/' + id),
  cardsAll: v => A.ten('cards', 'cardsAll', v), quizAll: v => A.ten('quiz', 'quizAll', v),
  ten(k, act, v = ''){ const m = /(^|\/)more$/.test(v), f = m ? v.slice(0, -5) : v, c = k === 'cards', at = f ? '/' + f : ''; start(k, pick10(allOf(c ? DATA.cards : DATA.quiz, f), m), c ? '暗記カード' : '一問一答', (c ? 'cards' : 'quizzes') + at, undefined, act + at); },
  open(){
    const x = by(all(), run.ids[run.i]), l = late(), m = $('#main'), y = m.scrollTop; stopT(); $$('.blank').forEach(x => { x.classList.add('open'); x.removeAttribute('aria-label'); }); $('#rate').hidden = false; $('#fix1').hidden = true; if(!S.full) $('#hint').hidden = true;
    act(`<h2>思い出せましたか</h2>${l ? '<p class="m">時間を過ぎたので、「難しい」までで記録します。</p>' : ''}${SRS.rate(S.items[x.id], x.id, l ? .5 : 2)}`); if(m.scrollTop < y){ V.insertAdjacentHTML('beforeend', `<div style="height:${Math.ceil(y - m.scrollTop)}px"></div>`); m.scrollTop = y; } focusOn('#act h2'); run.open = true; keepRun();
  },
  rate(g){ const over = !!(T && T.over); if(over) g = Math.min(g, .5); result(+g); if(run.snap) run.snap.over = over; turn(); run.open = false; run.bl = []; draw(true); },
  ans(i){
    const x = by(all(), run.ids[run.i]), ok = +i === x.a; stopT(); if(run.pick == null){ run.pick = +i; run.late = !!late(); result(!ok ? 0 : run.late ? .5 : 1); $('#cnt').textContent = `残り${SRS.rest(run, getI)}問`; keepRun(); $('#good').textContent = '正解' + run.good; }
    marks(x.a, +i);
    V.className = ''; $('#ex').innerHTML = `<div class="card"><p class="res ${ok ? 'ok-t' : 'ng-t'}">${ok ? '正解です' : '不正解です'}</p>${ok && run.late ? '<p class="m">時間を過ぎたので、「難しい」として記録しました。</p>' : ''}<p>${rich(x.ex)}</p><p><a class="go" href="#/art/${x.art}">要点を読む</a></p><p class="m">条文：${rf(esc(by(DATA.arts, x.art).no))}</p>${newly(run.last)}${run.skip ? '<p class="m">復習に進んだ後の解き直しは、記録に入れません。</p>' : `<p class="m" id="plan">${SRS.plan(S.items[x.id], SRS.more(run, getI))}</p>`}${ok && !run.late && run.snap && run.snap.i === run.i ? SRS.again(run.snap.o, x.id, run.snap.g) : ''}</div>`; act(btn('qnext', SRS.more(run, getI) ? '次へ' : '結果を見る')); bottom('#ex'); if(document.activeElement === document.body || (document.activeElement || {}).disabled) focusOn('#ex .res');
  },
  fix(){ if(!canFix()) return; const over = run.snap.over; unmark(); if(over){ const x = by(all(), run.ids[run.i]), s = limit('cards', x); if(s){ run.tk = run.i + x.id + s; run.T = { left: 0, end: 0, over: true }; } } run.open = true; run.bl = []; draw(true); },
  // 正解した後に、「難しい・簡単」へ変える
  grade(g){ if(K && cur.startsWith('calc/')) return regrade(+g); const z = run.snap; if(!z || z.i !== run.i || run.pick == null || !z.g || z.g === +g) return; unmark(); result(+g); draw(true); $(`[data-act="grade:${g}"]`).focus({ preventScroll: true }); },
  qnext(){ turn(); run.pick = null; draw(true); }, goon(){ run.stop = ''; draw(true); },
  check(){
    const s = K.q.steps[K.i], v = $$('#step input').map(i => i.value.normalize('NFKC').replace(/[,、\s]/g, ''));
    if(v.some(x => !/^\d+$/.test(x))){ $('#ex').innerHTML = '<p>すべての欄に、数字を整数で入れてください。</p>'; return bottom('#ex'); }
    if(v.every((x, i) => +x === s.f[i][1])) return A.shown('正解です');
    K.miss = true; $('#ex').innerHTML = '<p class="res">まだ合っていません。もう一度考えるか、答えを見てください。</p>'; keepRun(); bottom('#ex');
  },
  show(){ K.miss = true; $$('#step input').forEach((e, i) => e.value = K.q.steps[K.i].f[i][1].toLocaleString('ja-JP')); A.shown('答え'); },
  shown(t){
    K.shown = t; vals();
    const s = K.q.steps[K.i], last = K.i + 1 === K.q.steps.length; $$('#step input').forEach(e => e.readOnly = true); if($('#ab #step')){ const card = document.createElement('div'); card.className = 'card'; card.innerHTML = `<p class="m">${$('#at').textContent}</p>`; card.append($('#step')); V.append(card); $('#den').hidden = true; aim(); Ans.set(null); $('#act').hidden = false; }
    stopT();
    if(last && !K.fin){ K.fin = true; const o = S.calc[K.id]; if(K.redo !== today() || o && o.st !== 1){ K.o = o || null; K.g = K.miss ? 0 : T && T.over ? .5 : 1; K.pd = dayEnd(); K.free = !K.miss && !(T && T.over); K.mk = mark(K.id, K.g, S.calc); } }
    keepRun();
    if(last) document.body.classList.remove('solve'); $('#ex').innerHTML = `<p class="res${t === '答え' ? '' : ' ok-t'}">${t}</p>${last && !K.miss ? late() : ''}<p>${rich(s.ex)}</p>${last ? !K.mk ? '<p class="m" id="plan">復習に進んだ後の解き直しは、記録に入れません。</p>' : `<div id="kg">${calcEnd()}</div>${!K.pd && dayEnd() ? PACE.fin(pace()) : ''}` : ''}`; act(last ? `<div class="row">${btn('up:' + (/^(review|calcs\/)/.test(trail.at(-2)) ? trail.at(-2) : 'calcs/' + by(DATA.calc.list, K.id).field), '一覧へ戻る', 1)}${btn('again', '数値を変えてもう一度')}</div>` : btn('cnext', '次の段階へ')); bottom('#ex'); focusOn('#ex .res');
  },
  cnext(){ K.i++; K.v = K.shown = null; draw(true); },
  again(){ K = null; redo1 = today(); draw(true); },
  // 始める。v があれば時間を計る。1回分を通すときは、採点ずみの答案を消して、最初の問を開く
  begin(v){
    const id = cid(), y = id[0] === 'y' && by(YEARS, id.slice(1));
    if(y){ const l0 = y.list.map(p => S.past[p.id]).filter(o => o && o.f); if(l0.some(o => o.a) && !confirm('この回の前の答案を消して、計り始めます。前回の点は残ります。') || !Clk.start(id, 120)) return; l0.forEach(wipe); offSpot(y.list.map(p => 'past/' + p.id)); save(); return go('past/' + y.list[0].id); }
    if(v && !Clk.start(id, pMins(by(DATA.past, id)))) return; S.go = Object.fromEntries(Object.entries(S.go).filter(([, d]) => d === today())); S.go[goKey(id)] = today(); save(); draw(true); },
  back(v){ Clk.back(!!v, () => draw(true)); },
  reclock(v, b){ if(Clk.start(cid(), pMins(by(DATA.past, pid())))) b.textContent = '時間を計り直す'; },
  timer0(){ if(Clk.left() && !confirm('時計を消しますか。書いた答案と採点は残ります。')) return; S.clk = null; save(); draw(true); },
  score(){ scored = pid(); const p = by(DATA.past, scored), o = past(), r = !o.f && autoOf(p, o); if(r && ['[[],[],[]]', byAuto[cid()]].includes(gmarks(o))){ o.m = []; o.h = []; o.n = []; r.forEach((x, i) => o[x.g].push(i)); byAuto[cid()] = gmarks(o); save(); } if(!o.f){ $('#grs').innerHTML = marksBox(p); points(); } if(S.clk && S.clk.id === cid() && Clk.runs()) Clk.stop(); $$('[data-act=score]').forEach(b => b.hidden = true); if(!o.f){ act(''); Ans.set(null); $('#my').innerHTML = (o.a || '').trim() ? `<h2>書いた${isB(scored) ? '構成' : '答案'}</h2><div class="card pre">${esc(o.a)}</div>` : ''; if(o.memo) $('#my').innerHTML += `<h2>メモ</h2><div class="card pre">${esc(o.memo)}</div>`; } $('#sc').hidden = false; toc('past'); const m = $('#main'); m.scrollTop += $('#sc').getBoundingClientRect().top - m.getBoundingClientRect().top - 8; },
  mode(v){ const id = pid(), o = S.past[id] || (S.past[id] = newSheet()), c = S.clk && S.clk.id === cid(); if(!!v === !!o.b) return; if(c && Clk.runs() && !confirm('計っている時計を、初めに戻します。')) return;
    if(c) S.clk = null; if(v) o.b = true; else delete o.b; scored = ''; save(); const m = $('#main'), y = m.scrollTop; draw(true); m.scrollTop = y; $(`[data-act="mode:${v}"]`).focus({ preventScroll: true }); },
  gr(v, b){ const [i, g] = v.split(','), o = past(), had = o[g].includes(+i); for(const k of 'mhn') o[k] = o[k].filter(x => x !== +i); if(!had) o[g] = [...o[g], +i].sort((x, y) => x - y); save(); [...b.parentNode.children].forEach(e => e.setAttribute('aria-pressed', e === b && !had)); points(); },
  why(v, b){ const [i, k] = v.split(','), o = past(), had = o.w[i] === k; had ? delete o.w[i] : o.w[i] = k; save(); [...b.parentNode.children].forEach(e => e.setAttribute('aria-pressed', e === b && !had)); $('#wh').innerHTML = whyDo(by(DATA.past, pid())); },
  lack(){ const p = cur.startsWith('past/') && by(DATA.past, pid()), l = p ? lackOf(p, [past()]) : lackAll(); start('cards', l.slice(0, 10).map(c => c.id), '書けなかった項目', p ? listOf(p) : 'review', p ? 'solve' : 'home'); },
  done(){
    const id = pid(), p = by(DATA.past, id), o = past(), y = yearOf(id); o.n = p.points.map((_, i) => i).filter(i => !o.m.includes(i) && !o.h.includes(i)); Object.keys(o.w).forEach(i => { if(o.m.includes(+i) || fixing !== o) delete o.w[i]; });
    o.f = true; o.s = points(); o.d = today(); if(fixing !== o){ dayOf(today()).p++; reach(); } fixing = null; delete S.go[goKey(id)]; if(S.clk && (S.clk.id === cid() || y && y.list.every(p => (S.past[p.id] || {}).f))) S.clk = null;   // 解き終えた時計は消す
    save(); draw(true); A.score(); const m = $('#main'), e = $('#rec'); if(e){ m.scrollTop += e.getBoundingClientRect().top - m.getBoundingClientRect().top - 24; e.focus({ preventScroll: true }); } },
  regrade(){ const o = past(); fixing = o; delete o.f; save(); draw(true); A.score(); },   // 同じ日のうちの付け直し。解いた数は増やさない
  retry(){ const o = past(); if((o.a || o.memo) && !confirm('前回の答案とメモを消して、もう一度解きます。前回の点は残ります。')) return; scored = ''; wipe(o); delete S.go[goKey(pid())]; if(S.clk && S.clk.id === cid()) S.clk = null; save(); draw(true); },
  gall(){ const y = yearOf(pid()), n = y.list.filter(p => !(S.past[p.id] || {}).a).length; if(!confirm(`時計を終えて、採点へ進みますか。${n ? `答案を入れていない問が、${n}問あります。` : ''}`)) return; S.clk = { id: S.clk.id, end: 0, left: 0, g: 1 }; save(); A.gnext(); },
  gnext(){ const y = by(YEARS, S.clk.id.slice(1)), x = toGrade(y); if(cur.startsWith('past/') && x.id !== pid()) trail.pop(); go('past/' + x.id); },   // まだ採点していない、いちばん前の問題へ
  amv(h){ Ans.hold(); trail.pop(); go(h); },   // 1回分を通すときの ‹ ›。「戻る」で回の画面へ戻れるように、通った順には残さない
  up(h){ if(trail.at(-2) === h) $('#back').click(); else go(h); },
  full(v){ run.open = false; run.bl = []; S.full = !!v; save(); draw(true); },
  // 2回目からは、上書き保存か、名前を付けて保存かを選ぶ。ブラウザのダウンロードは同じ名前でも別のファイルになるので、上書きは共有の画面（「"ファイル"に保存」）で行う。使えない端末では、選ばずに名前を付けて保存する
  export(){ const f = expMeta()[0].f; if(!f || !canShare(f)) return A.expNew(); $('#sh1').textContent = '保存のしかた'; $('.sb').innerHTML = `<div id="exc">${btn('expOver', `上書き保存<small>${esc(f)}</small>`, 1)}<p class="m">次の画面で「"ファイル"に保存」を選び、前と同じ場所に保存します。「置き換える」を選ぶと、前のファイルは残りません。</p>${btn('expNew', `名前を付けて保存<small>${esc(fileName('progress'))}</small>`, 1)}</div>`; $('#sheet').showModal(); $('#sh1').focus(); },
  expNew(){ if($('#sheet').open) $('#sheet').close(); const f = fileName('progress'); download(pack(), f); exported(f); },
  expOver(){ $('#sheet').close(); const f = expMeta()[0].f; navigator.share({ files: [fileOf(f)] }).then(() => exported(f)).catch(e => { if(e.name !== 'AbortError') $('#exs').textContent = '上書き保存の画面を開けませんでした。「名前を付けて保存」を使ってください。'; }); },
  broken: () => download(get(KEY + 'Broken'), fileName('broken')), brokenDel(){ if(confirm('読み込めなかった元のデータを消します。元には戻せません。')){ put(KEY + 'Broken', null); draw(true); } },
  pickfile: () => $('#file').click(),
  shut: () => $('#sheet').close(), fields: openFields, pin(v){ S.pin = v; save(); const m = $('#main'), y = m.scrollTop; draw(true); m.scrollTop = y; const b = $('[data-act=fields]'); if(b) b.focus({ preventScroll: true }); },
  den(e){ const d = $('#den'); d.hidden = !d.hidden; aim(e instanceof Element ? e : null); face(); },
  key(k){ Den.press(dn, k); face(); },
  put(){   // 計算の途中なら、計算してから入れる。何も打っていなければ、入れてある答えを変えない
    if(!tg || tg.readOnly) return; if(dn.op && !(dn.end && '＋−×÷'.includes(dn.last))) A.key('＝');
    const t = Den.text(dn).replace(/\.$/, ''), i = $$('#step input'), n = i[i.indexOf(tg) + 1]; if(!/\d/.test(t)) return;
    if(dn.last){ tg.value = t; vals(); keepRun(); } dn.end = true; dn.op = dn.last = ''; face(); if(n && !n.value) aim(n); else A.den(); },
  importNo(){ incoming = null; $('#im').innerHTML = ''; },
  importOk(){ if(!incoming) return; incoming.clk = null; swap('インポート', incoming); incoming = null; toast('インポートしました。'); },
  time(v){ const [k, x] = v.split(','); if(x === 's' && S.time[k].endsWith('s')) return; if(S.time[k].endsWith('s')) own[k] = S.time[k]; S.time[k] = x === 's' ? own[k] || TIME[k][4] + 's' : x; if(k === 'calc') renew(); save(); $('#t_' + k).innerHTML = timeBox(k); $(`[data-act="time:${v}"]`).focus(); },
  range(v){
    const n = LV.filter(x => S.range.includes(x) !== (x === v)).join(''); if(!n){ $('#range p').textContent = '1つは選んでください。'; return; } S.range = n; save(); const y = $('#main').scrollTop; draw(true); $('#main').scrollTop = y; ($(`#range [data-act="range:${v}"]`) || $('#ttl')).focus({ preventScroll: true }); },
  look(v){ S.look = v; save(); look(); $('#lookbox').innerHTML = lookBox(); $(`[data-act="look:${v}"]`).focus(); },
  size(d){ const i = Math.min(SIZE.length - 1, Math.max(0, sizeAt() + +d)); put('bjTextScale', String(SIZE[i])); look(); $('#sizebox').innerHTML = sizeBox(); ($(`[data-act="size:${d}"]:not([disabled])`) || $('#sizebox button:not([disabled])')).focus({ preventScroll: true }); $('#sizebox').scrollIntoView({ block: 'nearest' }); },
  reset(){ if(!confirm('設定を初期値に戻しますか。外観モード、文字の大きさ、試験日、時間制限、暗記の隠し方、絞り込む重要度、自分で選んだ分野が、最初の状態に戻ります。「はじめに」の案内も、また出るようになります。学習記録はそのままです。')) return; const { look: l, exam, time, full, range, pin } = blank(); Object.assign(S, { look: l, exam, time, full, range, pin }); S.intro.off = false; Object.keys(own).forEach(k => delete own[k]); K = null; put('bjTextScale', '1'); save(); look(); draw(true); },
  examAuto(){ S.exam = ''; save(); $('#exam').value = EXAM.pick('', today()).date; $('#examnote').innerHTML = EXAM.note('', today()); $('#examnote').focus({ preventScroll: true }); },
  del(){ if(!confirm('学習記録と答案を、すべて削除します。設定は残ります。すぐ後なら「削除の前に戻す」で戻せます。')) return; swap('削除', { ...blank(), look: S.look, exam: S.exam, time: S.time, full: S.full, range: S.range, pin: S.pin }); toast('削除しました。'); },
  undo(){ const u = parse(get(KEY + 'Undo')), d = u && clean(u.state); if(!d || !confirm(`${u.kind}の前の記録に戻します。今の記録は消えます。${u.kind === '削除' ? '設定はそのままです。' : '設定も、前の状態に戻ります。'}`)) return;
    if(u.kind === '削除') ['look', 'exam', 'time', 'full', 'range', 'rank', 'pin'].forEach(k => d[k] = S[k]); S = d; run = K = here = R = null; keep = {}; keepRun(); save(); put(KEY + 'Undo', null); look(); toast('元に戻しました。'); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if(!b) return;
  // 「戻る」は、ブラウザの履歴を使わない（読み込み直した後や、アプリの中の画面で開いたときに、思った画面へ戻れないため）。通った順は trail にある
  if(b.id === 'back' && /^points\/\w+\/1$/.test(cur) && R && R.i != null && R.n < R.ids.length) return A.pback();   // 要点の問題を解いている間は、その項目の本文へ戻る
  if(b.id === 'back'){ const k = cur.split('/')[0], to = trail.length > 1 ? trail.at(-2) : k === 'run' && run ? run.home : /^points\/\w+\/1$/.test(cur) ? cur.slice(0, -2) : /^(points|cards|quizzes|calcs|sets)\//.test(cur) ? k : k === 'past' && by(DATA.past, cur.slice(5)) ? listOf(by(DATA.past, cur.slice(5))) : UP[k] || 'home'; trail.pop(); if(trail.at(-1) !== to) trail.push(to); return go(to); }
  if(b.id === 'gear') return here ? openSheet() : go('set');
  if(b.classList.contains('blank')){ b.classList.toggle('open') ? b.removeAttribute('aria-label') : b.setAttribute('aria-label', '空欄。押すと答えが見えます'); run.bl = $$('.blank').flatMap((x, i) => x.classList.contains('open') ? [i] : []); if(!$('.blank:not(.open)') && $('#rate').hidden) A.open(); return; }
  const [f, x] = (b.dataset.act || '').split(':'); if(Object.hasOwn(A, f)) A[f](x, b);
});
// 下のメニューを押し間違えても、元のメニューを押せば続きに戻る。今いるメニューをもう一度押すと、一覧へ行く
document.addEventListener('click', e => {
  const a = e.target.closest('nav a'), o = a && keep[a.hash.slice(2)]; if(!o || a.hasAttribute('aria-current')) return;
  e.preventDefault(); resume = o; if(o.run) run = o.run; go(o.h);
});
// 画面のリンク。住所を変えずに開く
document.addEventListener('click', e => { const l = e.target.closest('a[href^="#/"]'); if(!l || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); const h = l.hash.slice(2); if(at() !== h) go(h); });
// 「はじめに」の読むページを、横のスワイプでめくる（左へ＝次へ、右へ＝戻る）。最初のページで右へ・最後のページで左へは、少し動いて戻るだけ（一覧や練習問題へは、ボタンで進む）
{ const m = $('#main'); let x0 = 0, y0 = 0, t0 = 0, dx = 0, md = 'v';   // md: null まだ決めていない・h 横・v 縦（何もしない）
  const to = d => $(`#act ${d < 0 ? '.btn:not(.sub)' : '.sub'}[data-act^="ip:"]`), face = (t, o, s) => { V.style.transition = s; V.style.transform = t; V.style.opacity = o; };
  m.addEventListener('touchstart', e => { const t = e.touches[0]; dx = 0; md = e.touches.length > 1 || !V.classList.contains('sw') || t.clientX < 24 || t.clientX > innerWidth - 24 ? 'v' : null; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); if(md === 'v') face('', '', ''); }, { passive: true });   // 画面の端からの動きは、端末の「戻る」に使われるので受けない
  m.addEventListener('touchmove', e => { if(md === 'v') return; const t = e.touches[0], x = t.clientX - x0, y = t.clientY - y0; if(md === null){ if(Math.max(Math.abs(x), Math.abs(y)) < 10) return; md = Math.abs(x) > Math.abs(y) * 1.2 ? 'h' : 'v'; if(md === 'v') return; }
    dx = to(x) ? x : x * .3; if(!calm.matches) face(`translateX(${dx * .85}px)`, 1 - Math.min(.5, Math.abs(dx) / 600), 'none'); }, { passive: true });
  const end = e => { const h = md === 'h', b = h && e.type === 'touchend' && to(dx), a = Math.abs(dx); md = 'v'; if(!h) return; if(!b || a <= 60 && !(a > 25 && a / Math.max(1, Date.now() - t0) > .5)) return face('', '', calm.matches ? '' : 'transform .18s ease-out,opacity .18s ease-out');
    face('', '', ''); if(!S.intro.w){ S.intro.w = true; save(); } A.ip(b.dataset.act.slice(3)); };
  m.addEventListener('touchend', end); m.addEventListener('touchcancel', end); }
document.addEventListener('focusin', e => { if(!$('#den').hidden && e.target.matches('#step input')) aim(e.target); });
document.addEventListener('click', e => { if($('#den').hidden && e.target.matches('#step input:not([readonly])')) A.den(e.target); });   // 答えの欄を押すと、電卓を開く
document.addEventListener('input', e => { const t = e.target; if(t.id === 'memo'){ past().memo = t.value; save(); } if(t.id === 'ans' || t.dataset.h){ past().a = t.dataset.h ? Ans.parts.join() : t.value; save(); } if(t.tagName === 'TEXTAREA') grow(t); if(t.closest('#step')){ vals(); keepRun(); } });
document.addEventListener('change', async e => {
  const t = e.target;
  if(t.dataset.own){ const k = t.dataset.own, a = $$(`[data-own="${k}"]`).map(e => e.value.normalize('NFKC').trim()); setOwn(k, a.every(x => /^\d*$/.test(x)) && a.some(x => x) ? a.reduce((s, x) => s * 60 + +x, 0) : parseInt(S.time[k])); if(!a.every(x => /^\d*$/.test(x)) || !a.some(x => x)) $(`#t_${k} .rng`).textContent = '数字で入れてください。'; }
  else if(t.id === 'exam'){ S.exam = t.value; save(); $('#examnote').innerHTML = EXAM.note(S.exam, today()); }
  else if(t.id === 'file' && t.files[0]){ offer(t.files[0].size < 5e6 ? await t.files[0].text() : ''); t.value = ''; }
});
document.addEventListener('keydown', e => { if(e.key === 'Enter' && !e.isComposing && e.target.matches('#step input') && !e.target.readOnly) A.check(); });
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', look);
// 時間の「−」「＋」。押し続けると、続けて変わる
let hold = 0, held = false;
const holdEnd = () => { clearTimeout(hold); hold = 0; };
document.addEventListener('pointerdown', e => { holdEnd(); held = false; const b = e.target.closest('[data-step]'); if(!b || e.button) return; const go = () => { if(!b.isConnected) return; held = true; stepOwn(b.dataset.step); hold = setTimeout(go, 110); }; hold = setTimeout(go, 450); });
['pointerup', 'pointercancel', 'blur'].forEach(n => addEventListener(n, holdEnd));
document.addEventListener('click', e => { const b = e.target.closest('[data-step]'); if(b && !held) stepOwn(b.dataset.step); held = false; });
document.addEventListener('contextmenu', e => { if(e.target.closest('[data-step]')) e.preventDefault(); });
document.addEventListener('keydown', e => { if(e.key === 'Enter' && !e.isComposing && e.target.dataset.own) e.target.blur(); });
addEventListener('popstate', () => draw());
// ほかのタブで記録が変わったとき。書いていない答案の欄は、新しい中身に合わせる
function sync(){
  if(!saveOk){ save(); if(!saveOk) return; }   // 保存できていない間は、読み直さない（書いたものが消えるため）
  load(); look(); const [k, a] = cur.split('/'), now = today() + JSON.stringify(S), same = now === seen; seen = now;
  if(k === 'past'){ const l = $$('#ab textarea:not(#memo)'), t = l[0], one = t && t.id === 'ans', v = sheetOf(a).a; if(!t || sheetOf(a).f){ if(!same) draw(true); } else if((one ? t.value : Ans.parts.join()) !== v && (!document.hasFocus() || !l.includes(document.activeElement))){ if(one) t.value = v; else Ans.parts.fill(v); l.forEach(grow); } }
  else if(!same && ['home', 'review', 'learn', 'solve', 'log', 'field', 'points', 'art', 'cards', 'quizzes', 'calcs', 'sets', 'years', 'year', 'set'].includes(k) && !incoming && !(document.activeElement || {}).dataset?.own){ const m = $('#main'), y = m.scrollTop; draw(true); m.scrollTop = y; }
  faceT();
}
addEventListener('storage', e => { if(e.key === KEY) sync(); else if(e.key === 'bjTextScale') look(); });
document.addEventListener('visibilitychange', () => { if(document.hidden) markSpot(); else sync(); }); addEventListener('pagehide', markSpot);
load(); look(); seen = today() + JSON.stringify(S); keep = lastKeep();
K = lastCalc();
{ const r = lastRun(), h = at(), o = r && Object.values(keep).find(o => o.h === h && o.run && o.run.i === r.i && o.run.pick === r.pick && o.run.ids.join() === r.ids.join()); if(o) run = o.run; }   // 読み込み直した画面の続き
draw(true); setTimeout(openIntro, 400);   // 描き終わる前に出て、ちらつかないように
// 電波がなくても使えるようにする（sw.js）。使えない環境では、何もしない
try{ if(/^http/.test(location.protocol)) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {}); }catch(e){}
// ブラウザに、記録を自動で消さないように頼む（画面には出ない）
if(navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(y => y || navigator.storage.persist()).catch(() => {});
})();
