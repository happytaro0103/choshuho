// 国税徴収法トレーニング。画面は住所の # の後ろで決まる（#/home など）。学習記録は localStorage の choshuho に入れる。
'use strict';
(() => {
const KEY = 'choshuho', $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], V = $('#v');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
/* 条文番号を、e-Gov法令検索のその条・項・号へのリンクにする。徴収法と施行令は、このアプリが合わせている2027年4月1日施行の版を開く */
const LAWS = { 法: '334AC0000000147/20270401_508AC0000000012', 令: '334CO0000000329/20270401_508CO0000000097', 規則: '337M50000040031', 通則法: '337AC0000000066', 通則令: '337CO0000000135', 民法: '129AC0000000089', 所得税法: '340AC0000000033', 信託法: '418AC0000000108', 刑法: '140AC0000000045' };
const KAN = '一二三四五六七八九十', kan = t => { const [a, b] = t.includes('十') ? t.split('十') : [null, t]; return (a == null ? 0 : (a ? KAN.indexOf(a) + 1 : 1) * 10) + (b ? KAN.indexOf(b) + 1 : 0); };
const TOK = `第?\\d+(?:の\\d+(?![\\dつ号人点回種項]))*(?![\\d,]|[万円年月日項号つ人回問分％%点])条?(?:[〜・]?[①-⑳]|[〜・]?[${KAN}]+(?!\\p{sc=Han}))*(?:ただし書|かっこ書|後段|各号)?`;
const REF = new RegExp(`(?<!\\p{sc=Han})(国税通則法|通則法|通則令|所得税法|信託法|民法|刑法|規則|法|令)(${TOK}(?:(?:[・〜]|から(?=\\d+条))${TOK})*)`, 'gu');
const ref = h => h.replace(REF, (_, law, body) => { const l = law === '国税通則法' ? '通則法' : law; let first = law;
  return body.replace(new RegExp(TOK, 'gu'), t => { const n = t.match(/\d+(?:の\d+(?![\dつ号人点回種項]))*/)[0].replace(/の/g, '_'), p = t.match(/[①-⑳]/), i = t.match(new RegExp(`[${KAN}]+`)), at = '#Mp-At_' + n + (p || i ? '-Pr_' + (p ? p[0].charCodeAt(0) - 0x245f : 1) : '') + (i ? '-It_' + kan(i[0]) : '');
    const a = `<a href="https://laws.e-gov.go.jp/law/${LAWS[l]}${at}" target="_blank" rel="noopener">${first}${t}</a>`; first = ''; return a; }); });
const bold = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');   // 問題文など、リンクを付けない所
const rich = s => ref(bold(s));
const by = (a, id) => a.find(x => x.id === id);
const today = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };

/* ---------- 学習記録 ----------
   items[id] = { c:回数, k:正解数, l:最後の結果(0 忘れた・0.5 あいまい・1 言えた), iv:間隔(日), due:次に出す日 }
   calc[id] = { c, k, l:最後の結果, d:日 }   past[id] = { s:点, d:日, a:答案, m:[印を付けた項目] }
   exam:試験日   full:カードを全部隠すか   clk:過去問の時計 { id, end:終わる時刻, left:止めたときの残り(ミリ秒) } */
const APP = 'choshuho', blank = () => ({ app: APP, v: 1, look: 'auto', exam: '2027-08-03', full: false, clk: null, time: { quiz: '0', calc: '0', cards: '0' }, items: {}, calc: {}, past: {} });
const num = (x, lo, hi) => typeof x === 'number' && isFinite(x) ? Math.min(hi, Math.max(lo, x)) : lo;
function clean(o){                                       // 読み込んだ記録から、決まった形のものだけを取り出す
  if(!o || typeof o !== 'object' || o.app !== APP || o.v !== 1) return null;
  const d = blank(), each = (src, f) => Object.entries(src && typeof src === 'object' ? src : {}).forEach(([k, x]) => { if(/^[a-z0-9]{1,12}$/.test(k) && x && typeof x === 'object') f(k, x); });
  if(['auto', 'a', 'b'].includes(o.look)) d.look = o.look;
  if(/^20\d\d-\d\d-\d\d$/.test(o.exam) || o.exam === '') d.exam = o.exam;
  d.full = o.full === true;
  if(o.clk && /^[a-z0-9]{1,12}$/.test(o.clk.id)) d.clk = { id: o.clk.id, end: num(o.clk.end, 0, 1e14), left: num(o.clk.left, 0, 72e5) };
  for(const k in d.time) if(o.time && timeOk(k, o.time[k])) d.time[k] = o.time[k];
  each(o.items, (k, x) => d.items[k] = { c: num(x.c, 0, 1e6), k: num(x.k, 0, 1e6), l: num(x.l, 0, 1), iv: num(x.iv, 0, 60), due: num(x.due, 0, 1e6) });
  each(o.calc, (k, x) => d.calc[k] = { c: num(x.c, 0, 1e6), k: num(x.k, 0, 1e6), l: num(x.l, 0, 1), d: num(x.d, 0, 1e6) });
  each(o.past, (k, x) => { d.past[k] = { a: typeof x.a === 'string' ? x.a.slice(0, 20000) : '', m: Array.isArray(x.m) ? x.m.filter(n => Number.isInteger(n) && n >= 0 && n < 50) : [] };
    if(typeof x.s === 'number') { d.past[k].s = num(x.s, 0, 50); d.past[k].d = num(x.d, 0, 1e6); } });
  return d;
}
let S = blank(), saveOk = true;
/* ---------- 時間制限 ----------
   S.time は、学び方ごとに '0'（なし）・'1.5'（ゆっくり）・'1'（標準）・'.7'（速い）・'30s' のような指定した秒数。
   標準の時間は、読む文字の数と、答える所の数から決める。 */
const SPEED = [['0', 'なし'], ['1.5', 'ゆっくり'], ['1', '標準'], ['.7', '速い']];
// 名前、「−」「＋」1回の秒数、いちばん短い時間と長い時間、「指定」を初めて選んだときの時間（どれも秒）
const TIME = { quiz: ['一問一答', 5, 5, 600, 30], calc: ['計算', 30, 30, 3600, 300], cards: ['理論の暗記', 10, 10, 1800, 120] };
const timeOk = (k, v) => SPEED.some(x => x[0] === v) || /^\d{1,4}s$/.test(v) && parseInt(v) >= TIME[k][2] && parseInt(v) <= TIME[k][3];
const unit = s => s < 60 || s % 60 ? (s > 60 ? Math.floor(s / 60) + '分' : '') + s % 60 + '秒' : s / 60 + '分';
const base = (k, x) => { const n = t => t.reduce((s, v) => s + String(v).length, 0) / 8;
  return k === 'quiz' ? n([x.q, ...x.opts]) + (x.opts.length > 2 ? 20 : 13) : k === 'cards' ? n([x.lead, ...x.items]) + 8 * (x.items.join('').match(/\{\{/g) || []).length + 5
    : n([x.intro, ...x.facts.flat(), ...(x.line || []).flat(), ...x.steps.map(s => s.t + s.h)]) + x.steps.reduce((s, v) => s + 15 + 25 * v.f.length, 0); };
const limit = (k, x) => { const v = S.time[k], r = k === 'calc' ? 30 : 5; return v === '0' ? 0 : v.endsWith('s') ? parseInt(v) : Math.max(k === 'quiz' ? 10 : 30, Math.round(base(k, x) * v / r) * r); };
const timeBox = k => { const v = S.time[k], n = TIME[k][0], own = v.endsWith('s'), s = parseInt(v), inp = (u, x) => `<input data-own="${k}" data-u="${u}" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="${n}の時間（${u}）" value="${x}"><span>${u}</span>`;
  return `<p class="tn">時間制限：${n}</p><div class="seg t" role="group" aria-label="${n}の時間制限">${[...SPEED, ['s', '指定']].map(([x, t]) => `<button data-act="time:${k},${x}" aria-pressed="${own ? x === 's' : x === v}">${t}</button>`).join('')}</div>`
    + (own ? `<div class="step"><button data-step="${k},-1" aria-label="${n}の時間を減らす">−</button>${k === 'quiz' ? inp('秒', s) : inp('分', Math.floor(s / 60)) + inp('秒', s % 60)}<button data-step="${k},1" aria-label="${n}の時間を増やす">＋</button></div><p class="m rng" role="status"></p>` : ''); };
const own = {}; // 「指定」で前に決めた時間。ほかを選んで戻したときに使う
const setOwn = (k, s) => { const [, , lo, hi] = TIME[k], t = Math.min(hi, Math.max(lo, s)); S.time[k] = own[k] = t + 's'; if(k === 'calc') K = null; save();
  $$(`[data-own="${k}"]`).forEach(e => { e.value = k === 'quiz' ? t : e.dataset.u === '分' ? Math.floor(t / 60) : t % 60; }); const m = $(`#t_${k} .rng`); if(m) m.textContent = t === s ? '' : `${unit(lo)}から${unit(hi)}の間で決められます。`; };
const stepOwn = v => { const [k, d] = v.split(','), n = TIME[k][1], s = parseInt(S.time[k]); setOwn(k, +d > 0 ? (Math.floor(s / n) + 1) * n : (Math.ceil(s / n) - 1) * n); };
const clkLeft = () => S.clk ? S.clk.end ? Math.max(0, S.clk.end - Date.now()) : S.clk.left : 0;
let T = null;                                            // { left:残り(ミリ秒), end:終わる時刻, over:過ぎたか }
function faceT(){ const e = $('#lt'); if(!T){ const c = S.clk && S.clk.end, l = clkLeft(), t = l ? '残り' + clock(l) : '時間です', b = $('#tm'); e.hidden = !c; e.classList.toggle('over', !l); if(c && e.textContent !== t){ e.setAttribute('aria-live', l ? 'off' : 'polite'); e.textContent = t; } if(b && S.clk && S.clk.id === cid()) b.textContent = l ? clock(l) : '時間です'; return; } if(T.end){ T.left = Math.max(0, T.end - Date.now()); T.over = !T.left; } e.hidden = false; e.classList.toggle('over', T.over); const t = T.over ? '時間切れ' : '残り' + clock(T.left); if(e.textContent !== t){ e.setAttribute('aria-live', T.over ? 'polite' : 'off'); e.textContent = t; } }
const goT = () => { if(T && !T.over) T.end = Date.now() + T.left; faceT(); }, stopT = () => { faceT(); if(T) T.end = 0; };
setInterval(() => { if(T ? T.end : S.clk && S.clk.end) faceT(); }, 250);
const late = () => T && T.over ? '<p class="m">時間を過ぎたので、記録では正解に数えません。</p>' : '';
// 読めない記録は、消さずに choshuhoBroken へ移す
const get = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } }, put = (k, v) => { try{ v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true; }catch(e){ return false; } }, parse = t => { try{ return JSON.parse(t); }catch(e){ return null; } };
function load(){ const t = get(KEY), d = t == null ? null : clean(parse(t)); if(t != null && !d) put(KEY + 'Broken', t); S = d || blank(); }
function save(){ saveOk = put(KEY, JSON.stringify(S)); $('#err').hidden = saveOk; }
/* 次に出すまでの日数。言えたら 3→7→15→30日。忘れたら1日、あいまいは3日。期日より前に解いたときは延ばさない。
   試験が近いときは短くし、試験の2日前までに必ずもう一度出す。 */
const left = () => { const m = S.exam.match(/(\d+)-(\d+)-(\d+)/); return m ? Math.round(Date.UTC(m[1], m[2] - 1, m[3]) / 864e5) - today() : 0; };
const cap = n => { const d = left(); return d > 0 ? Math.max(1, Math.min(n, d > 60 ? 30 : d > 30 ? 14 : 7, d - 2)) : Math.min(n, 30); };
function next(o, g){                                     // { iv:間隔, day:今日から何日後か }
  const wait = o ? o.due - today() : 0; let iv = g === 0 ? 1 : g === .5 ? 3 : !o || o.iv < 2 ? 3 : o.iv < 4 ? 7 : Math.round(o.iv * 2.2);
  if(o && wait > 0 && (g === 1 || o.iv < iv)) return { iv: o.iv, day: wait };
  iv = cap(iv); return { iv, day: iv };
}
function mark(id, g){
  const o = S.items[id], n = next(o, g);
  S.items[id] = { c: (o ? o.c : 0) + 1, k: (o ? o.k : 0) + (g === 1 ? 1 : 0), l: g, iv: n.iv, due: today() + n.day }; save();
}
const all = () => [...DATA.cards, ...DATA.quiz], due = () => all().filter(x => S.items[x.id] && S.items[x.id].due <= today());
const fieldOf = x => by(DATA.arts, x.art).field;
function progress(list){ return list.length ? Math.round(list.filter(x => S.items[x.id] && S.items[x.id].l === 1).length / list.length * 100) : 0; }
const shuffle = a => { a = [...a]; for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- 部品 ---------- */
const link = (to, t, d, p) => `<a href="#/${to}"><span class="t"><b>${esc(t)}</b>${d ? `<span class="m">${esc(d)}</span>` : ''}${p != null ? `<span class="bar"><i style="width:${p}%"></i></span>` : ''}</span></a>`;
const list = a => `<div class="list">${a.join('')}</div>`;
const btn = (act, t, sub) => `<button class="btn${sub ? ' sub' : ''}" data-act="${act}">${t}</button>`;
const doc = t => '<div class="doc">' + t.split('\n').map(l => /^[〔（](第|設例|資産|債務)/.test(l) || /^問\d　/.test(l) && l.length < 5 ? `<p class="h">${esc(l)}</p>` : /^([\d]{1,2}|[⑴-⒇①-⑳イロハニ])　|^・/.test(l) ? `<p class="i">${esc(l)}</p>` : `<p>${esc(l)}</p>`).join('') + '</div>';
// 設定の1行。項目名は左、操作は右、説明は下
const item = (n, c, m) => `<div class="it"><div class="l"><span>${n}</span>${c}</div><p class="m">${m}</p></div>`;
const seg = (name, a) => `<div class="seg" role="group" aria-label="${name}">${a.map(([act, t, on]) => `<button data-act="${act}" aria-pressed="${on}">${t}</button>`).join('')}</div>`;
const lookBox = () => seg('外観モード', [['auto', '自動'], ['a', 'ライト'], ['b', 'ダーク']].map(([v, t]) => ['look:' + v, t, S.look === v]));
const SIZE = [.9, 1, 1.15, 1.3, 1.5, 1.7], sizeAt = () => SIZE.reduce((b, x, i) => Math.abs(x - scale()) < Math.abs(SIZE[b] - scale()) ? i : b, 0);   // ほかのアプリと同じ段階
const sizeBox = () => { const i = sizeAt(); return `<div class="seg" role="group" aria-label="文字の大きさ"><button data-act="size:-1" aria-label="小さくする"${i ? '' : ' disabled'}>A−</button><span role="status">${Math.round(SIZE[i] * 100)}%</span><button data-act="size:1" aria-label="大きくする"${i < SIZE.length - 1 ? '' : ' disabled'}>A+</button></div>`; };
function bottom(sel){ const e = $(sel), m = $('#main'); if(e){ const r = e.getBoundingClientRect(), b = m.getBoundingClientRect(); if(r.bottom > b.bottom - 16) m.scrollTop += Math.min(r.bottom - b.bottom + 24, r.top - b.top - 16); } }

/* ---------- 出題の列（復習・分野ごとの練習） ---------- */
let run = null;
const ART = 20, tries = () => run.ids.slice(0, run.i).filter(x => x === run.ids[run.i]).length;   // tries: この回で、前に何回出したか
function start(kind, ids, title, home){ if(!ids.length) return; run = { kind, ids, i: 0, title, home, n: ids.length, good: 0, pick: null }; go('run'); }
function startReview(){ start('mix', shuffle(due().sort((x, y) => S.items[x.id].due - S.items[y.id].due).slice(0, ART)).map(x => x.id), '今日の復習', 'home'); }
const fresh = () => { const f = a => a.filter(x => !S.items[x.id]), c = f(DATA.cards); return c.length ? [c, 'カード', '枚', '新しいカードを覚える'] : [f(DATA.quiz), '一問一答', '問', '新しい問題を解く']; };
function startNew(){ const [a, n] = fresh(); start('mix', a.slice(0, 10).map(x => x.id), '新しい' + n, 'home'); }
// 忘れた・間違えたものは、この回の中で2問あとにもう一度出す（2回まで）。2回目からは記録しない
function result(g){ const id = run.ids[run.i], t = tries(); if(!t){ mark(id, g); if(g === 1) run.good++; } if(g === 0 && t < 2) run.ids.splice(Math.min(run.i + 3, run.ids.length), 0, id); }
// もう一度解く時期の計算と過去問。計算は間違えたら3日後・合っていたら21日後、過去問は書けた項目が6割未満なら14日後・それ以外は45日後
const redo = () => { const t = today(), a = (o, n) => o && o.d ? o.d + n - t : 1; return [...DATA.past.map(p => { const o = S.past[p.id]; return [o && o.s != null ? a(o, o.s < p.points.length * .6 ? 14 : 45) : 1, link('past/' + p.id, p.title, p.orig ? '事例' : '過去問')]; }), ...DATA.calc.list.map(c => { const o = S.calc[c.id]; return [a(o, o && o.l ? 21 : 3), link('calc/' + c.id, c.name, '計算')]; })].filter(x => x[0] <= 0).sort((x, y) => x[0] - y[0]).slice(0, 3).map(x => x[1]); };
function weakFirst(a){ const w = x => { const o = S.items[x.id]; return !o ? 1 : o.l < 1 ? 0 : 2; }; return shuffle(a).sort((x, y) => w(x) - w(y)); }

// 過去問を、試験の回ごとにまとめる
const part = p => /第二問/.test(p.title) ? 2 : 1;
const YEARS = [...new Set(DATA.past.filter(p => !p.orig).map(p => p.title.match(/^第\d+回(?: 再試験)?/)[0]))].map(n => ({ id: n.match(/\d+/)[0] + (/再/.test(n) ? 's' : ''), name: n, list: DATA.past.filter(p => !p.orig && p.title.match(/^第\d+回(?: 再試験)?/)[0] === n).sort((x, y) => x.title.replace(/一/g, '1').replace(/二/g, '2') < y.title.replace(/一/g, '1').replace(/二/g, '2') ? -1 : 1) })).sort((x, y) => x.id < y.id ? 1 : -1);

/* ---------- 画面 ---------- */
const P = {
home(){
  const n = due().length, [f, name, u, go1] = fresh(), d = left(), again = redo();
  const top = n ? `<h3>今日の復習</h3><p class="m">間違えたものと、忘れやすい時期のものが${n}問あります。${n > ART ? `1回に${ART}問ずつ出します。` : ''}</p>${btn('review', '復習を始める')}`
    : f.length ? `<h3>${Object.keys(S.items).length ? '今日の復習は終わりました' : '暗記カードから始める'}</h3><p class="m">まだ見ていない${name}が${f.length}${u}あります。</p>${btn('fresh', go1)}`
    : '<h3>今日の復習は終わりました</h3><p class="m">次の復習の日になると、ここに表示します。</p>';
  return ['国税徴収法トレーニング', (get(KEY + 'Broken') ? `<div class="card"><h3>前の記録を読み込めませんでした</h3><p class="m">元のデータは残してあります。ファイルに取り出してから、消してください。</p><div class="row">${btn('broken', 'エクスポート', 1)}${btn('brokenDel', '消す', 1)}</div></div>` : '') + (d > 0 ? `<p class="m">試験日まで、あと${d}日</p>` : '') + `<div class="card">${top}</div>` + (again.length ? '<h2>もう一度解く時期のもの</h2>' + list(again) : '') + '<h2>学び方を選ぶ</h2>' + list([link('points', '要点解説', '条文の要件・限度・趣旨'), link('cards', '理論の暗記', '穴埋めで思い出す'), link('quizzes', '一問一答', '期限・数字・似た制度の違い'), link('calcs', '計算', '限度額と配当を段階ごとに解く'), link('pasts', '過去問・事例', '時間を計って書き、自己採点')])
    + '<h2>分野ごとの進み具合</h2>' + fields()];
},
learn: () => ['覚える', list([link('points', '要点解説', '読んで確認する'), link('cards', '理論の暗記', '隠して思い出す')]) + '<h2>分野から選ぶ</h2>' + fields()],
solve: () => ['解く', list([link('quizzes', '一問一答', '1問ずつ、すぐ答え合わせ'), link('calcs', '計算', '解くたびに数値が変わる'), link('pasts', '過去問・事例', `過去問${DATA.past.filter(p => !p.orig).length}問と、書き下ろし${DATA.past.filter(p => p.orig).length}問`), link('years', '過去問を1回分通して解く', '2時間を計って、本番と同じ順に')])],
field(id){
  const f = by(DATA.fields, id); if(!f || !f.ready) return null;
  return [f.name, list(DATA.arts.filter(a => a.field === id).map(a => link('art/' + a.id, a.name, a.no, progress(all().filter(x => x.art === a.id))))) + '<p class="m">緑の線は、覚えたカードと正解した問題の割合です。</p>'];
},
points: () => ['要点解説', byField(f => DATA.arts.filter(a => a.field === f).map(a => link('art/' + a.id, a.name, a.no)))],
art(id){
  const a = by(DATA.arts, id); if(!a) return null;
  const c = DATA.cards.filter(x => x.art === id), q = DATA.quiz.filter(x => x.art === id), p = DATA.past.filter(x => x.arts.includes(id)), k = DATA.calc.list.filter(x => x.art === id);
  return ['要点解説', `<h2>${esc(a.name)}</h2><p><span class="tag">${ref(esc(a.no))}</span></p><div class="card"><p>${rich(a.lead)}</p></div>`
    + a.secs.map(([h, l]) => { const o = h === '要件' || h === '手続の流れ' ? 'ol' : 'ul'; return `<div class="card"><h3>${rich(h)}</h3>${l.length === 1 ? `<p>${rich(l[0])}</p>` : `<${o}>${l.map(x => `<li>${rich(x)}</li>`).join('')}</${o}>`}</div>`; }).join('')
    + `<p class="m">参考：<a href="${a.src}" target="_blank" rel="noopener">${/laws\.e-gov/.test(a.src) ? '国税通則法（e-Gov法令検索）' : /tsusoku/.test(a.src) ? '国税庁 国税通則法基本通達（徴収部関係）' : '国税庁 国税徴収法基本通達'}</a></p><h2>この条文を練習する</h2>`
    + (c.length ? `<button class="btn" data-act="cards:${id}">暗記カード（${c.length}枚）</button>` : '') + (q.length ? `<button class="btn sub" data-act="quiz:${id}">一問一答（${q.length}問）</button>` : '')
    + (k.length + p.length ? '<div style="height:12px"></div>' + list([...k.map(x => link('calc/' + x.id, x.name, '計算')), ...p.map(x => link('past/' + x.id, x.title, x.orig ? '事例' : '過去問'))]) : '')];
},
cards: () => ['理論の暗記', btn('cardsAll', 'まとめて練習する') + '<p class="m" style="margin-top:8px">苦手なもの、まだのものから順に10枚出します。</p>' + byField(f => DATA.arts.filter(a => a.field === f).flatMap(a => { const c = DATA.cards.filter(x => x.art === a.id); return c.length ? [link('run/cards/' + a.id, a.name, `${a.no}　${c.length}枚`, progress(c))] : []; }))],
quizzes: () => ['一問一答', btn('quizAll', 'まとめて練習する') + '<p class="m" style="margin-top:8px">苦手なもの、まだのものから順に10問出します。</p>' + byField(f => DATA.arts.filter(a => a.field === f).flatMap(a => { const c = DATA.quiz.filter(x => x.art === a.id); return c.length ? [link('run/quiz/' + a.id, a.name, `${a.no}　${c.length}問`, progress(c))] : []; }))],
run(kind, id){
  if(kind){ const a = by(DATA.arts, id), src = kind === 'cards' ? DATA.cards : kind === 'quiz' ? DATA.quiz : null; if(!a || !src) return null;
    const key = kind + id; if(!run || run.key !== key || run.i >= run.ids.length && cur !== location.hash.slice(2)) run = { key, kind, ids: weakFirst(src.filter(x => x.art === id)).map(x => x.id), i: 0, title: kind === 'cards' ? '理論の暗記' : '一問一答', home: kind === 'cards' ? 'cards' : 'quizzes', good: 0, pick: null }, run.n = run.ids.length; }
  if(!run) return null;
  if(run.i >= run.ids.length) return [run.title, `<div class="card"><h3>${run.n}問が終わりました</h3><p>1回目で「言えた」と正解は、合わせて${run.good}問です。</p><p class="m">忘れたものと間違えたものは、明日の復習にも出します。</p>${btn('up:' + run.home, '一覧へ戻る')}</div>`];
  const x = by(all(), run.ids[run.i]), a = by(DATA.arts, x.art), t = tries(), head = `<p class="m">${esc(a.no)}　${esc(a.name)}　${run.i + 1}／${run.ids.length}${t ? '　もう一度' : ''}</p>`;
  if(x.items){ const hole = (t, c) => `<button class="blank${c}" aria-label="空欄。押すと答えが見えます">${t}</button>`;
    return [run.title, `${seg('隠し方', [['full:', '空欄だけ隠す', !S.full], ['full:1', '全部隠す', S.full]])}` + head + `<div class="card"><h3>${esc(x.label)}</h3><p>${esc(x.lead)}</p><ol>${x.items.map(t => '<li>' + (S.full ? hole(esc(t.replace(/\{\{|\}\}/g, '')), ' full') : esc(t).replace(/\{\{(.+?)\}\}/g, (_, w) => hole(w, ''))) + '</li>').join('')}</ol><p class="m">${S.full ? `全部で${x.items.length}項目です。声に出すか、紙に書いてから、押して確かめてください。` : '空欄を押すと、答えが見えます。'}</p></div>${btn('open', 'すべての答えを見る')}
    <div id="rate" hidden><h2>思い出せましたか</h2><div class="row">${[[0, '忘れた'], [.5, 'あいまい'], [1, '言えた']].map(([g, n]) => `<button class="btn sub" data-act="rate:${g}">${n}${t ? '' : `<small>${next(S.items[x.id], g).day}日後</small>`}</button>`).join('')}</div>${t ? '<p class="m" style="margin-top:8px">2回目からは、記録に入れません。</p>' : ''}<p class="m" style="margin-top:8px">条文：${ref(esc(a.no))}</p></div>`]; }
  if(run.pick == null) run.ord = x.opts.length > 2 ? shuffle(x.opts.map((_, i) => i)) : [0, 1];
  return [run.title, head + `<p class="q">${bold(x.q)}</p>${run.ord.map(i => `<button class="opt" data-act="ans:${i}">${esc(x.opts[i])}</button>`).join('')}<div id="ex" aria-live="polite"></div>`];
},
calcs: () => ['計算', byField(f => DATA.calc.list.filter(x => x.field === f).map(x => { const o = S.calc[x.id]; return link('calc/' + x.id, x.name, x.law + (o ? `　${o.c}回中${o.k}回正解` : '')); }), true)],
calc(id){
  const c = by(DATA.calc.list, id); if(!c) return null;
  if(!K || K.id !== id || K.fin) { K = { id, q: c.make(Math.random), i: 0, miss: false }; const s = limit('calc', K.q); K.T = s ? { left: s * 1000, end: 0, over: false } : null; }
  const q = K.q, s = q.steps[K.i];
  return ['計算', `<p><span class="tag">${ref(esc(c.law))}</span>${esc(c.name)}</p><div class="card"><p>${esc(q.intro)}</p>${q.facts.length ? `<table>${q.facts.map(([a, b]) => `<tr><td>${esc(a)}</td><td class="n">${esc(b)}</td></tr>`).join('')}</table>` : ''}${q.line ? `<ul class="tl">${q.line.map(([d, t, nm, k]) => `<li class="${k}"><span class="m">${esc(d)}${t ? '　' + esc(t) : ''}</span><br><b>${esc(nm)}</b></li>`).join('')}</ul>` : ''}</div>
    <div class="card" id="step"><div class="sh"><p class="m">第${K.i + 1}段階（全${q.steps.length}段階）</p><button class="pill" id="dbtn" data-act="den" aria-expanded="false"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h.01M12 19h.01M16 19h.01"/></svg><span>電卓</span></button></div><h3>${esc(s.t)}</h3><p>${esc(s.h)}</p>${s.f.map(([t, , u]) => `<label class="in"><span>${esc(t)}</span><input type="text" inputmode="numeric" autocomplete="off">${u || '万円'}</label>`).join('')}<div id="ex" aria-live="polite"></div><div id="cb"><div class="row">${btn('show', '答えを見る', 1)}${btn('check', '答え合わせ')}</div></div></div>`];
},
pasts(){
  const row = p => { const o = S.past[p.id]; return link('past/' + p.id, p.title, p.arts.map(a => by(DATA.arts, a).no).join('・') + `　目安${p.mins}分` + (o && o.s != null ? `　前回${o.s}／${p.points.length}項目` : o && o.a ? '　書きかけ' : '')); };
  return ['過去問・事例', byField(f => { const l = DATA.past.filter(p => p.field === f); return [...l.filter(p => !p.orig), ...l.filter(p => p.orig)].map(row); }) + '<p class="m">目安の時間は、配点などから独自に決めたものです。</p>'];
},
years: () => ['1回分を通して解く', '<p>本番は2時間です。1つの時計で、すべての問を続けて解きます。直前の時期は、紙に手で書き、このアプリでは採点だけをするのがおすすめです。</p>' + list(YEARS.map(y => { const n = y.list.filter(p => S.past[p.id] && S.past[p.id].s != null).length; return link('year/' + y.id, y.name, `全${y.list.length}問　採点ずみ${n}問`); }))],
year(id){
  const y = by(YEARS, id); if(!y) return null; const two = +(y.list.map(p => p.text.match(/〔第二問〕\s*（(\d+)点/)).find(m => m) || [0, 50])[1], full = [100 - two, two], sum = [1, 2].map(k => { const l = y.list.filter(p => part(p) === k), t = l.reduce((s, p) => s + p.mins, 0); return l.every(p => S.past[p.id] && S.past[p.id].s != null) ? Math.round(l.reduce((s, p) => s + p.mins / t * S.past[p.id].s / p.points.length, 0) * full[k - 1]) : null; });
  return ['1回分を通して解く', `<h2>${esc(y.name)}</h2>` + clockBox(120) + list(y.list.map(p => { const o = S.past[p.id]; return link('past/' + p.id, p.title.replace(y.name + ' ', ''), `目安${p.mins}分` + (o && o.s != null ? `　前回${o.s}／${p.points.length}項目` : o && o.a ? '　書きかけ' : '')); }))
    + `<div class="card"><h3>得点の目安</h3>${sum.map((v, i) => `<p>第${'一二'[i]}問　${v == null ? '採点していない問があります' : v + `／${full[i]}点`}</p>`).join('')}${sum.every(v => v != null) ? `<p class="res">合計　${sum[0] + sum[1]}点</p>` : ''}<p class="m">書けた項目の割合を、目安の時間で重みを付けて点に直したものです。実際の配点や採点とは違います。</p></div>`];
},
past(id){
  const p = by(DATA.past, id); if(!p) return null; const o = S.past[id] || {};
  return [p.orig ? '書き下ろし事例' : '過去問', `<h2>${esc(p.title.replace(/^書き下ろし /, ''))}</h2><p>${p.arts.map(a => `<span class="tag">${ref(esc(by(DATA.arts, a).no))}</span>`).join('')}</p><div class="card">${doc(p.text)}${p.src ? `<p class="m" style="margin-top:12px">出典：国税庁ホームページ（<a href="${p.src}" target="_blank" rel="noopener">税理士試験 試験問題</a>）を加工して作成</p>` : ''}</div>
    ${o.s != null ? `<div class="card"><p>前回は${o.s}／${p.points.length}項目でした（${o.d ? new Date(o.d * 864e5).toLocaleDateString('ja-JP', { month: 'long', day: 'numeric', timeZone: 'UTC' }) : ''}）。</p>${btn('retry', '答案と印を消して、もう一度解く', 1)}</div>` : ''}
    ${S.clk && /^y/.test(S.clk.id) ? '' : clockBox(p.mins)}
    <label class="m" for="ans">答案（書かずに、頭の中で組み立ててもかまいません）</label><textarea id="ans" maxlength="20000"></textarea>${btn('score', '骨子を見て自己採点する')}
    <div id="sc" hidden><h2>答案の骨子</h2><div class="card"><ul>${p.outline.map(x => `<li>${rich(x)}</li>`).join('')}</ul></div>${p.note ? `<div class="card"><h3>注意</h3><p>${rich(p.note)}</p></div>` : ''}
    <h2>書けた項目に印を付ける</h2><div class="card">${p.points.map((x, i) => `<label class="ck"><input type="checkbox" value="${i}"${(o.m || []).includes(i) ? ' checked' : ''}><span>${esc(x)}</span></label>`).join('')}<p id="pt" class="res" style="margin-top:12px" aria-live="polite"></p></div>
    <p class="m">骨子と採点項目は、このアプリが独自に作ったものです。公式の解答ではありません。${p.point ? `<a href="${p.point}" target="_blank" rel="noopener">国税庁「出題のポイント」</a>` : ''}</p>${btn('done', 'この採点を記録する')}</div>`];
},
log(){
  const sum = a => a.reduce((t, x) => { const o = S.items[x.id]; if(o){ t[0] += o.c; t[1] += o.k; } return t; }, [0, 0]), pc = ([c, k]) => c ? Math.round(k / c * 100) + '％' : '−';
  const c = sum(DATA.cards), q = sum(DATA.quiz), k = Object.values(S.calc).reduce((t, o) => [t[0] + o.c, t[1] + o.k], [0, 0]), done = DATA.past.filter(p => S.past[p.id] && S.past[p.id].s != null);
  const weak = DATA.arts.map(a => { const l = all().filter(x => x.art === a.id && S.items[x.id]), w = l.filter(x => S.items[x.id].l < 1); return { a, l: l.length, w: w.length }; }).filter(x => x.w).sort((x, y) => y.w - x.w).slice(0, 5);
  return ['記録', '<p id="msg" class="res ok-t" role="status"></p>' + `<div class="card"><table><tr><th>学び方</th><th class="n">回数</th><th class="n">正解率</th></tr>${[['理論の暗記', c], ['一問一答', q], ['計算', k]].map(([t, x]) => `<tr><td>${t}</td><td class="n">${x[0]}</td><td class="n">${pc(x)}</td></tr>`).join('')}<tr><td>過去問・事例</td><td class="n">${done.length}／${DATA.past.length}問</td><td class="n">−</td></tr></table><p class="m" style="margin-top:8px">暗記は「言えた」、計算は全段階を一度で正解したときに数えます。</p></div>`
    + '<h2>もう一度確かめたい条文</h2>' + (weak.length ? list(weak.map(x => link('art/' + x.a.id, x.a.name, `${x.a.no}　${x.l}問中${x.w}問が不正解・あいまい`))) : '<div class="card"><p class="m">間違えたものがあると、ここに表示します。</p></div>')
    + `<p><a class="go" href="#/set/data">エクスポート・インポート・削除</a></p>`];
},
set: () => ['設定', `<h2 class="sec">表示</h2><div class="card">${item('外観モード', '<div id="lookbox">' + lookBox() + '</div>', '「自動」は、端末の設定に合わせます。')}${item('文字の大きさ', '<div id="sizebox">' + sizeBox() + '</div>', 'このサイトのほかのアプリにも、同じ大きさが使われます。')}</div>
  <h2 class="sec">練習</h2><div class="card">${item('試験日', `<input type="date" id="exam" aria-label="試験日" value="${esc(S.exam)}">`, '初めの日付は、国税審議会の予定（2027年8月3日〜5日）の初日です。公告が出たら、国税徴収法の試験日に直してください。試験が近づくと、復習の間隔が短くなります。')}
  ${Object.keys(TIME).map(k => `<div class="it" id="t_${k}">${timeBox(k)}</div>`).join('')}<p class="m">「ゆっくり・標準・速い」は、問題の長さに合わせて1問ごとに時間が変わります。「指定」は、どの問題も同じ時間になります。数字を押すと、入力もできます。時間を過ぎても最後まで解けますが、記録では正解に数えません。</p></div>
  <p class="mid"><button class="tx" data-act="reset">設定を初期値に戻す</button></p>
  <h2 class="sec" id="data">学習記録</h2><p id="msg" class="res ok-t" role="status"></p><div class="card"><div class="it"><h3>別の端末に移す</h3><p class="m">記録は、この端末のブラウザの中だけに保存します。機種を変えるときや、記録が消えたときのために、ときどきエクスポートしておいてください。移すときは、そのファイルを新しい端末でインポートします。</p>
  <div class="acts">${btn('export', 'エクスポート', 1)}${btn('pickfile', 'インポート', 1)}</div><p class="m" id="exs" style="text-align:right">${expStatus()}</p><input type="file" id="file" accept=".json,application/json,text/plain" hidden>
  <details><summary>ファイルを使わずに、文字で移す</summary><div class="acts">${btn('copy', '記録をコピー', 1)}</div><textarea id="paste" aria-label="コピーした記録" placeholder="コピーした記録を、ここに貼り付けます"></textarea><div class="acts">${btn('import', '貼り付けた記録をインポート', 1)}</div></details><div id="im" aria-live="polite"></div></div>
  <div class="it"><h3>学習記録を削除</h3><p class="m">回数、復習の予定、答案、採点をすべて消します。直前の記録は1つだけ残り、「前に戻す」で戻せます。設定は残ります。</p><div class="acts">${(u => u && clean(u.state) ? btn('undo', `${u.kind === '削除' ? '削除' : 'インポート'}の前に戻す<small>${esc(stamp(num(u.at, 0, 1e14)))}</small>`, 1) : '')(parse(get(KEY + 'Undo')))}<button class="btn sub red" data-act="del">削除する</button></div></div></div>
  ${list([link('howto', '使い方'), link('about', 'このアプリについて')])}`],
howto: () => ['使い方', `<div class="card"><ul><li><b>復習</b>：「言えた」と正解は、3日、7日、15日、30日と間隔を広げて出します。忘れたものは、次の日にもう一度出します。</li><li><b>理論の暗記</b>：空欄が言えるようになったら、「全部隠す」に切り替えます。項目を全部言えるまで続けると、答案に書ける力が付きます。</li><li><b>過去問・事例</b>：根拠の条文、要件、設例への当てはめ、結論の順に書けたかを確かめます。言葉だけで要件が足りないときは、印を付けません。</li><li><b>進め方の例</b>：4月までに全分野を一巡し、5月から理論を全部隠して練習し、7月は1回分を2時間で通して解きます。</li><li><b>開くブラウザ</b>：いつも同じ端末の Safari か Chrome で開いてください。LINE などのアプリの中で開くと、記録が別になります。</li></ul></div>`],
about: () => ['このアプリについて', `<div class="card"><ul><li>税理士試験「国税徴収法」の学習用です。国税庁や試験の実施機関とは関係ありません。</li><li>国税徴収法は、2027年4月1日に施行される予定の条文に合わせています。試験で使う法令の基準日は、公告で必ず確かめてください。</li><li>解説、問題、答案の骨子は、条文と国税庁の基本通達をもとに独自に作りました。誤りがある場合があります。</li><li>過去問の問題文は、国税庁ホームページの公表資料を加工して作成しました。</li><li>学習記録や答案を、外部に送ることはありません。</li></ul></div><p class="m">参考：<a href="https://laws.e-gov.go.jp/law/334AC0000000147" target="_blank" rel="noopener">e-Gov法令検索 国税徴収法</a>、<a href="https://www.nta.go.jp/taxes/zeirishi/zeirishishiken/zeirishi.htm" target="_blank" rel="noopener">国税庁 税理士試験</a></p>`],
};
const fields = () => list(DATA.fields.map(f => { if(!f.ready) return `<div class="off"><span class="t"><b>${esc(f.name)}</b><span class="m">準備中</span></span></div>`; const p = progress(all().filter(x => fieldOf(x) === f.id)); return link('field/' + f.id, f.name, p + '％', p); }));
const byField = (g, any) => DATA.fields.filter(f => any || f.ready).map(f => { const r = g(f.id); return r.length ? `<h2>${esc(f.name)}</h2>` + list(r) : ''; }).join('');

/* ---------- 画面の切りかえ ---------- */
const TAB = { home: 'home', set: 'home', howto: 'home', about: 'home', learn: 'learn', points: 'learn', art: 'learn', cards: 'learn', field: 'learn', solve: 'solve', quizzes: 'solve', calcs: 'solve', calc: 'solve', pasts: 'solve', past: 'solve', log: 'log', years: 'solve', year: 'solve' };
const UP = { years: 'solve', year: 'years', howto: 'set', about: 'set', set: 'home', points: 'learn', cards: 'learn', field: 'learn', art: 'points', quizzes: 'solve', calcs: 'solve', pasts: 'solve', calc: 'calcs', past: 'pasts' };
let K = null, cur = '', moved = false; const pos = {}, trail = [];
const go = h => { if(location.hash === '#/' + h) draw(true); else location.hash = '#/' + h; };
function draw(top){
  let h = location.hash.replace(/^#\//, '') || 'home', [k, a, b] = h.split('/');
  let r = Object.hasOwn(P, k) ? P[k](a, b) : null; if(!r){ h = k = 'home'; r = P.home(); history.replaceState(null, '', '#/home'); }
  if(cur && cur !== h){ pos[cur] = $('#main').scrollTop; if(trail.at(-2) === h) trail.pop(); else trail.push(h); } else if(!trail.length) trail.push(h);
  const back = cur !== h && !top && trail.at(-1) === h && pos[h] && !/^(run|calc\/|past\/)/.test(h);
  const same = cur === h; cur = h;
  $('#ttl').textContent = r[0]; document.title = (k === 'home' ? '' : r[0] + '｜') + '国税徴収法トレーニング'; V.innerHTML = r[1];
  $('#back').hidden = ['home', 'learn', 'solve', 'log'].includes(k); $('#gear').hidden = k === 'set';
  const tab = TAB[k] || (run && run.home === 'home' ? 'home' : run && run.home === 'quizzes' ? 'solve' : 'learn');
  $$('nav a').forEach(x => x.hash === '#/' + tab ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'));
  $('#main').scrollTop = back && !same ? pos[h] : 0;
  if(k === 'set' && a === 'data' && !back) $('#main').scrollTop += $('#data').getBoundingClientRect().top - $('#main').getBoundingClientRect().top - 16;
  if(k !== 'calc') $('#den').hidden = true; aim();
  if(T) stopT();
  if(k === 'calc') T = K.T; else { const x = k === 'run' && run && run.pick == null && run.i < run.ids.length && by(all(), run.ids[run.i]), s = x ? limit(x.items ? 'cards' : 'quiz', x) : 0; T = s ? { left: s * 1000, end: 0, over: false } : null; }
  goT();
  if(k === 'run' && run && run.pick != null && run.i < run.ids.length) A.ans(run.pick);
  if(moved) $('#ttl').focus({ preventScroll: true }); moved = true;
  if(k === 'past'){ const t = $('#ans'); t.value = (S.past[a] || {}).a || ''; grow(t); points(); }
}
// 電卓。tg は答えを入れる欄。開いている間は、欄を押してもキーボードを出さない
const dn = Den.make(); let tg = null;
const face = () => { const t = Den.text(dn); $('#dv').textContent = t; $('#dv').classList.toggle('long', t.length > 9); $('#dm').textContent = Den.marks(dn); };
const aim = e => { const on = !$('#den').hidden, d = $('#dbtn'); if(d){ d.setAttribute('aria-expanded', on); d.lastChild.textContent = on ? '閉じる' : '電卓'; } const i = $$('#step input'); tg = !on ? null : e || i.find(x => !x.value) || i[0] || null; i.forEach(x => { x.inputMode = on ? 'none' : 'numeric'; x.classList.toggle('tg', x === tg); }); };
const grow = t => { const m = $('#main'), y = m.scrollTop; t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; m.scrollTop = y; };
const points = () => { const n = $$('.ck input:checked').length; $('#pt').textContent = `${n}／${$$('.ck input').length}項目`; return n; };
// 過去問の時計。画面を離れても、読み込み直しても続く
// 電卓を開いたとき、問題と入力欄が見える位置に合わせる。入りきらないときは、入力欄を優先する
const seat = () => { const m = $('#main'), r = m.getBoundingClientRect(), i = $$('#step input').at(-1).getBoundingClientRect(), t = $('#step').getBoundingClientRect().top; m.scrollTop += Math.max(t - r.top - 16, i.bottom - r.bottom + 22); };
const cid = () => { const [k, a] = location.hash.slice(2).split('/'); return k === 'year' ? 'y' + a : a; };
const clockBox = m => { const c = S.clk && S.clk.id === cid() ? S.clk : null, l = c ? clkLeft() : 0; return `<div class="timer"><b id="tm" aria-label="残り時間">${c ? l ? clock(l) : '時間です' : m + ':00'}</b><button class="btn sub" data-act="timer:${m}">${!c ? '計り始める' : !l ? '初めに戻す' : c.end ? '止める' : '続ける'}</button>${c && l && !c.end ? '<button class="btn sub" data-act="timer0">初めに戻す</button>' : ''}</div>`; };
const pid = () => cur.split('/')[1];
const past = () => S.past[pid()] || (S.past[pid()] = { a: '', m: [] });
const scale = () => { const v = parseFloat(get('bjTextScale')); return v >= .85 && v <= 1.8 ? v : 1; };
function look(){ document.documentElement.style.fontSize = scale() === 1 ? '' : scale() * 100 + '%'; const b = S.look === 'b' || S.look !== 'a' && matchMedia('(prefers-color-scheme:dark)').matches; document.documentElement.dataset.look = b ? 'b' : 'a'; $('meta[name=theme-color]').content = b ? '#0a3527' : '#f5f6f3'; }
const clock = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* ---------- 押したときの動き ---------- */
let incoming = null;
const reclock = m => { $('.timer').outerHTML = clockBox(m); faceT(); };
const stamp = t => new Date(t).toLocaleString('ja-JP', { year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const size = s => { const n = (o, f) => Object.values(o).reduce((t, x) => t + f(x), 0); return [n(s.items, x => x.c), n(s.calc, x => x.c), n(s.past, x => x.s != null ? 1 : 0), n(s.past, x => x.a ? 1 : 0)]; }, sig = s => size(s).reduce((a, b) => a + b, 0);
function download(t, n){ const p = x => String(x).padStart(2, '0'), d = new Date(), a = document.createElement('a'), u = URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.href = u; a.download = `choshuho-${n}-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }
// 最後のエクスポートの日時。14日以上たち、記録が増えていたら案内する
function expStatus(){
  let m = parse(get(KEY + 'Meta')); if(!m || typeof m !== 'object'){ m = { at: 0, since: Date.now(), sig: sig(S) }; put(KEY + 'Meta', JSON.stringify(m)); }
  const day = t => { const d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }, n = today() - day(m.at || m.since);
  return (m.at ? `最後にエクスポート：${esc(stamp(m.at))}（${n ? n + '日前' : '今日'}）` : 'まだエクスポートしていません。') + (n >= 14 && sig(S) !== m.sig ? '<br><b>そろそろエクスポートしておくと安心です。</b>' : '');
}
const swap = (kind, s) => { put(KEY + 'Undo', JSON.stringify({ kind, at: Date.now(), state: S })); S = s; run = K = null; save(); look(); };
const toast = t => { draw(true); $('#msg').textContent = t; $('#main').scrollTop += $('#data').getBoundingClientRect().top - $('#main').getBoundingClientRect().top - 16; };
function offer(text){
  const o = parse(text), d = clean(o), at = o && Date.parse(o.exportedAt); incoming = d;
  if(!d) $('#im').innerHTML = '<p>読み込めませんでした。国税徴収法トレーニングでエクスポートした記録かどうかを確かめてください。</p>';
  else { const a = size(S), b = size(d), row = (t, x, y) => `<tr><td>${t}</td><td class="n">${x}</td><td class="n">${y}</td></tr>`;
    $('#im').innerHTML = `<h3>インポートする記録の確認</h3><table><tr><th></th><th class="n">今の記録</th><th class="n">このファイル</th></tr>${row('保存した日時', '−', at ? esc(stamp(at)) : '不明')}${[['カード・一問一答', '回'], ['計算', '回'], ['採点した過去問', '問'], ['書いた答案', '問']].map(([t, u], i) => row(t, a[i] + u, b[i] + u)).join('')}</table><p style="margin-top:8px">今の記録は、このファイルの記録に置きかわります。</p>${b.some((x, i) => x < a[i]) ? '<p><b>今の記録より少ない項目があります。</b></p>' : ''}<div class="row">${btn('importNo', 'やめる', 1)}${btn('importOk', '読み込む')}</div>`; }
  bottom('#im');
}
const pick10 = a => weakFirst(a).slice(0, 10).map(x => x.id);
const A = {
  review: startReview, fresh: startNew,
  cards: id => go('run/cards/' + id), quiz: id => go('run/quiz/' + id),
  cardsAll: () => start('cards', pick10(DATA.cards), '理論の暗記', 'cards'), quizAll: () => start('quiz', pick10(DATA.quiz), '一問一答', 'quizzes'),
  open(_, b){ stopT(); $$('.blank').forEach(x => { x.classList.add('open'); x.removeAttribute('aria-label'); }); b.hidden = true; $('#rate').hidden = false; if(T && T.over) $('#rate h2').insertAdjacentHTML('afterend', late()), $('[data-act="rate:1"] small').textContent = $('[data-act="rate:.5"] small, [data-act="rate:0.5"] small').textContent; bottom('#rate'); },
  rate(g){ if(T && T.over) g = Math.min(g, .5); result(+g); run.i++; draw(true); },
  ans(i){
    const x = by(all(), run.ids[run.i]), ok = +i === x.a; stopT(); if(run.pick == null){ run.pick = +i; run.late = !!late(); result(ok && !run.late ? 1 : 0); }
    $$('.opt').forEach(o => { o.disabled = true; const n = +o.dataset.act.slice(4), good = n === x.a; if(good || n === +i){ o.classList.add(good ? 'ok' : 'ng'); o.insertAdjacentHTML('afterbegin', `<small>${good ? n === +i ? '選んだ答え・正しい答え' : '正しい答え' : '選んだ答え'}</small>`); } });
    $('#ex').innerHTML = `<div class="card"><p class="res ${ok ? 'ok-t' : 'ng-t'}">${ok ? '正解です' : '不正解です'}</p>${ok && run.late ? '<p class="m">時間を過ぎたので、記録では正解に数えません。</p>' : ''}<p>${rich(x.ex)}</p><p><a class="go" href="#/art/${x.art}">要点解説を読む</a></p><p class="m">条文：${ref(esc(by(DATA.arts, x.art).no))}</p></div>${btn('qnext', run.i + 1 < run.ids.length ? '次へ' : '結果を見る')}`; bottom('#ex');
  },
  qnext(){ run.i++; run.pick = null; draw(true); },
  check(){
    const s = K.q.steps[K.i], v = $$('#step input').map(i => i.value.normalize('NFKC').replace(/[,、\s]/g, ''));
    if(v.some(x => !/^\d+$/.test(x))){ $('#ex').innerHTML = '<p>すべての欄に、数字を整数で入れてください。</p>'; return; }
    if(v.every((x, i) => +x === s.f[i][1])) return A.shown('正解です');
    K.miss = true; $('#ex').innerHTML = '<p class="res">まだ合っていません。もう一度考えるか、答えを見てください。</p>';
  },
  show(){ K.miss = true; $$('#step input').forEach((e, i) => e.value = K.q.steps[K.i].f[i][1].toLocaleString('ja-JP')); A.shown('答え'); },
  shown(t){
    const s = K.q.steps[K.i], last = K.i + 1 === K.q.steps.length; $$('#step input').forEach(e => e.readOnly = true); $('#cb').hidden = $('#dbtn').hidden = true;
    stopT(); if(T && T.over) K.miss = true;
    if(last){ K.fin = true; const o = S.calc[K.id] || { c: 0, k: 0 }; S.calc[K.id] = { c: o.c + 1, k: o.k + (K.miss ? 0 : 1), l: K.miss ? 0 : 1, d: today() }; save(); }
    $('#ex').innerHTML = `<p class="res${t === '答え' ? '' : ' ok-t'}">${t}</p>${last ? late() : ''}<p>${rich(s.ex)}</p>` + (last ? btn('again', '数値を変えてもう一度') + btn('up:calcs', '一覧へ戻る', 1) : btn('cnext', '次の段階へ')); bottom('#ex');
  },
  cnext(){ K.i++; draw(true); if(!$('#den').hidden) return seat(); const m = $('#main'), s = $('#step').getBoundingClientRect(); m.scrollTop += s.bottom - m.getBoundingClientRect().bottom + 24; },
  again(){ K = null; draw(true); },
  timer(m){
    const c = S.clk && S.clk.id === cid() ? S.clk : null, l = clkLeft();
    if(!c && S.clk && S.clk.end && l && !confirm('ほかの問題の時間を計っています。その時計を止めて、計り始めますか。')) return;
    S.clk = !c ? { id: cid(), end: Date.now() + m * 6e4, left: 0 } : !l ? null : c.end ? { id: c.id, end: 0, left: l } : { id: c.id, end: Date.now() + l, left: 0 }; save(); reclock(m); },
  timer0(){ S.clk = null; save(); reclock(cur.startsWith('year') ? 120 : by(DATA.past, pid()).mins); },
  score(_, b){ const c = S.clk; if(c && c.id === cid() && c.end && clkLeft()) A.timer(0); b.hidden = true; $('#sc').hidden = false; const m = $('#main'); m.scrollTop += $('#sc').getBoundingClientRect().top - m.getBoundingClientRect().top - 8; },
  done(_, b){ const o = past(); o.s = points(); o.d = today(); save(); b.outerHTML = (saveOk ? '<p class="res ok-t" role="status">記録しました。</p>' : '') + btn('up:' + (/^year/.test(trail.at(-2)) ? trail.at(-2) : 'pasts'), '一覧へ戻る', 1); },
  retry(){ if(!confirm('答案と印を消します。前回の点は残ります。')) return; const o = past(); o.a = ''; o.m = []; if(S.clk && S.clk.id === cid()) S.clk = null; save(); draw(true); },
  up(h){ if(trail.at(-2) === h) $('#back').click(); else go(h); },
  full(v){ S.full = !!v; save(); draw(true); },
  export(){ download(JSON.stringify({ ...S, exportedAt: new Date().toISOString() }), 'progress'); put(KEY + 'Meta', JSON.stringify({ at: Date.now(), since: 0, sig: sig(S) })); $('#exs').innerHTML = expStatus(); },
  broken: () => download(get(KEY + 'Broken'), 'broken'), brokenDel(){ if(confirm('読み込めなかった元のデータを消します。元には戻せません。')){ put(KEY + 'Broken', null); draw(true); } },
  async copy(_, b){ let ok = true; try{ await navigator.clipboard.writeText(JSON.stringify({ ...S, exportedAt: new Date().toISOString() })); }catch(e){ ok = false; } b.textContent = ok ? 'コピーしました' : 'コピーできませんでした'; },
  pickfile: () => $('#file').click(), import: () => offer($('#paste').value),
  den(){ const d = $('#den'); d.hidden = !d.hidden; aim(); face(); if(!d.hidden){ if(innerHeight < 480 && tg) tg.scrollIntoView({ block: 'center' }); else seat(); } },
  key(k){ Den.press(dn, k); face(); },
  put(){ const t = Den.text(dn); if(!tg || tg.readOnly || !/\d/.test(t)) return; tg.value = t; dn.end = true; const i = $$('#step input'), n = i[i.indexOf(tg) + 1]; aim(n && !n.value ? n : tg); },
  importNo(){ incoming = null; $('#im').innerHTML = ''; },
  importOk(){ if(!incoming) return; swap('インポート', incoming); incoming = null; toast('インポートしました。'); },
  time(v){ const [k, x] = v.split(','); if(x === 's' && S.time[k].endsWith('s')) return; if(S.time[k].endsWith('s')) own[k] = S.time[k]; S.time[k] = x === 's' ? own[k] || TIME[k][4] + 's' : x; if(k === 'calc') K = null; save(); $('#t_' + k).innerHTML = timeBox(k); $(`[data-act="time:${v}"]`).focus(); },
  look(v){ S.look = v; save(); look(); $('#lookbox').innerHTML = lookBox(); $(`[data-act="look:${v}"]`).focus(); },
  size(d){ const i = Math.min(SIZE.length - 1, Math.max(0, sizeAt() + +d)); put('bjTextScale', String(SIZE[i])); look(); $('#sizebox').innerHTML = sizeBox(); ($(`[data-act="size:${d}"]:not([disabled])`) || $('#sizebox button:not([disabled])')).focus({ preventScroll: true }); $('#sizebox').scrollIntoView({ block: 'nearest' }); },
  reset(){ if(!confirm('設定を初期値に戻しますか。外観モード、文字の大きさ、試験日、時間制限、暗記の隠し方が、最初の状態に戻ります。学習記録はそのままです。')) return; const { look: l, exam, time, full } = blank(); Object.assign(S, { look: l, exam, time, full }); Object.keys(own).forEach(k => delete own[k]); K = null; put('bjTextScale', '1'); save(); look(); draw(true); },
  del(){ if(!confirm('学習記録と答案を、すべて削除します。設定は残ります。すぐ後なら「削除の前に戻す」で戻せます。')) return; swap('削除', { ...blank(), look: S.look, exam: S.exam, time: S.time, full: S.full }); toast('削除しました。'); },
  undo(){ const u = parse(get(KEY + 'Undo')), d = u && clean(u.state); if(!d || !confirm(`${u.kind}の前の記録に戻します。今の記録は消えます。`)) return; S = d; run = K = null; save(); put(KEY + 'Undo', null); look(); toast('元に戻しました。'); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if(!b) return;
  if(b.id === 'back'){ const was = cur, k = cur.split('/')[0], up = () => go(trail.length > 1 ? trail.at(-2) : k === 'run' ? (run ? run.home : 'home') : UP[k] || 'home');
    // アプリの中の画面で開くと履歴で戻れないことがあるので、変わらなければ自分で1つ前を開く
    if(trail.length > 1){ history.back(); setTimeout(() => { if(cur === was) up(); }, 250); } else up(); return; }
  if(b.id === 'gear') return go('set');
  if(b.classList.contains('blank')){ b.classList.toggle('open') ? b.removeAttribute('aria-label') : b.setAttribute('aria-label', '空欄。押すと答えが見えます'); if(!$('.blank:not(.open)') && $('#rate').hidden) A.open(0, $('[data-act=open]')); return; }
  const [f, x] = (b.dataset.act || '').split(':'); if(Object.hasOwn(A, f)) A[f](x, b);
});
document.addEventListener('focusin', e => { if(!$('#den').hidden && e.target.matches('#step input')) aim(e.target); });
document.addEventListener('input', e => { const t = e.target; if(t.id === 'ans'){ past().a = t.value; save(); } if(t.tagName === 'TEXTAREA') grow(t); });
document.addEventListener('change', async e => {
  const t = e.target;
  if(t.dataset.own){ const k = t.dataset.own, a = $$(`[data-own="${k}"]`).map(e => e.value.normalize('NFKC').trim()); setOwn(k, a.every(x => /^\d*$/.test(x)) && a.some(x => x) ? a.reduce((s, x) => s * 60 + +x, 0) : parseInt(S.time[k])); }
  else if(t.id === 'exam'){ S.exam = t.value; save(); }
  else if(t.type === 'checkbox'){ points(); past().m = $$('.ck input:checked').map(x => +x.value); save(); }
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
addEventListener('hashchange', () => draw());
// ほかのタブで記録が変わったとき。書いていない答案の欄は、新しい中身に合わせる
function sync(){ load(); look(); const [k, a] = cur.split('/'); if(k === 'past'){ const t = $('#ans'), v = (S.past[a] || {}).a || ''; if(t.value !== v && (!document.hasFocus() || document.activeElement !== t)){ t.value = v; grow(t); } } else if(['home', 'log'].includes(k) && !incoming && !($('#paste') || {}).value) draw(true); faceT(); }
addEventListener('storage', e => { if(e.key === KEY) sync(); else if(e.key === 'bjTextScale') look(); });
document.addEventListener('visibilitychange', () => { if(!document.hidden) sync(); });
load(); look(); draw(true);
// ブラウザに、記録を自動で消さないように頼む（画面には出ない）
if(navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(y => y || navigator.storage.persist()).catch(() => {});
})();
