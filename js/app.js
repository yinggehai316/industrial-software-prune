import { CHAPTERS, PRIORITY, ONEPAGE, BIGS, QUESTIONS, MOCKS, TYPE_NAMES } from "./data.js";

const main = document.getElementById("main");
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const h = (tag, cls = "", html = "") => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e; };
const link = (href, html, cls = "") => `<a class="${cls}" href="${href}">${html}</a>`;
const chapterById = Object.fromEntries(CHAPTERS.map(c => [c.id, c]));
const bigById = Object.fromEntries(BIGS.map(x => [x.id, x]));
const questionById = Object.fromEntries(QUESTIONS.map(x => [x.id, x]));

const ICONS = {
  right: '<path d="m9 18 6-6-6-6"/>', left: '<path d="m15 18-6-6 6-6"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', play: '<path d="m8 5 11 7-11 7z"/>',
  check: '<path d="m5 12 4 4L19 6"/>', layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  calc: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h2M16 11h.01M8 15h2M12 15h2M16 15h.01M8 18h2M12 18h2"/>',
  cpu: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3"/>',
  grid: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
  graph: '<circle cx="5" cy="12" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="19" cy="18" r="2"/><path d="m7 11 10-4M7 13l10 4"/>',
  cloud: '<path d="M7 18a5 5 0 0 1-.8-9.94A7 7 0 0 1 19.5 10 4 4 0 0 1 18 18z"/>'
};
const icon = name => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.layers}</svg>`;

function ring(done, total, size = 74, label = "") {
  const r = (size - 16) / 2, c = Math.PI * 2 * r, p = total ? Math.max(0, Math.min(1, done / total)) : 0;
  return `<span class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}"/><circle class="ring-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}"/></svg><span><b>${Math.round(p * 100)}<small>%</small></b>${label ? `<em>${label}</em>` : ""}</span></span>`;
}

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
let progress = read("isp.progress", {});
let wrong = new Set(read("isp.wrong", []));
let got = new Set(read("isp.got", []));
let examRecords = read("isp.exams", {});
for (const p of Object.values(progress)) {
  p.attempts = p.attempts ?? 1;
  p.correct = p.correct ?? (p.ok ? 1 : 0);
  p.streak = p.streak ?? (p.ok ? 1 : 0);
  p.mastered = p.mastered ?? false;
}
const saveProgress = () => write("isp.progress", progress);
const saveWrong = () => write("isp.wrong", [...wrong]);
const saveGot = () => write("isp.got", [...got]);
const saveExams = () => write("isp.exams", examRecords);
const isMastered = p => Boolean(p?.mastered);
const progressFor = ids => {
  let ok = 0, bad = 0, done = 0, mastered = 0, attempts = 0, correct = 0;
  ids.forEach(id => {
    const p = progress[id]; if (!p?.done) return;
    done++; attempts += p.attempts || 0; correct += p.correct || 0;
    if (p.ok) ok++; else bad++;
    if (isMastered(p)) mastered++;
  });
  return { ok, bad, done, mastered, attempts, correct, all: ids.length };
};

function toast(message) {
  let el = $(".toast"); if (!el) { el = h("div", "toast"); document.body.append(el); }
  el.textContent = message; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 1700);
}

function normalize(value) { return String(value || "").toLowerCase().replace(/[\s，。、“”‘’：:；;,.!?！？（）()\-]/g, ""); }
function accepted(q, value) {
  if (q.type === "choice") return value === q.a;
  if (q.type === "judge") return Boolean(value) === q.a;
  const ans = Array.isArray(q.a) ? q.a : [q.a]; return ans.some(x => normalize(x) === normalize(value));
}
function answerText(q) {
  if (q.type === "choice") return `${q.a}. ${q.opts[q.a.charCodeAt(0) - 65]}`;
  if (q.type === "judge") return q.a ? "正确" : "错误";
  return Array.isArray(q.a) ? q.a.join(" / ") : q.a;
}
function record(question, correct) {
  const old = progress[question.id] || { attempts: 0, correct: 0, streak: 0, mastered: false };
  const streak = correct ? (old.streak || 0) + 1 : 0;
  progress[question.id] = {
    done: true,
    ok: correct,
    attempts: (old.attempts || 0) + 1,
    correct: (old.correct || 0) + (correct ? 1 : 0),
    streak,
    mastered: streak >= 2,
    at: Date.now()
  };
  saveProgress();
  if (correct) { wrong.delete(question.id); saveWrong(); } else { wrong.add(question.id); saveWrong(); }
}

/* Theme */
const themeButton = document.getElementById("theme");
themeButton.addEventListener("click", () => {
  const current = document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next; try { localStorage.setItem("isp.theme", next); } catch {}
});

/* Shared header helpers */
function head(title, lead = "", kicker = "") {
  return `<header class="page-h">${kicker ? `<p class="kicker">${esc(kicker)}</p>` : ""}<h1>${esc(title)}</h1>${lead ? `<p class="lead">${esc(lead)}</p>` : ""}</header>`;
}
function secHead(title, more = "") { return `<div class="sec-h"><h2>${esc(title)}</h2>${more}</div>`; }
function chapterProgress(id) { return progressFor(QUESTIONS.filter(q => q.ch === id).map(q => q.id)); }

/* 首页 */
function home() {
  const p = progressFor(QUESTIONS.map(q => q.id));
  const opKeys = ONEPAGE.flatMap(g => g.items.map(([t]) => `${g.g}/${t}`));
  const gotCount = opKeys.filter(k => got.has(k)).length;
  main.innerHTML = `
    <section class="hero">
      <div>
        <p class="kicker">工业软件导论 · 期末</p>
        <h1>工业软件导论<br>考试速成</h1>
        <p class="lead">十二章知识点按框架背，图片划重点优先练，综合题按流程答，客观题按章刷。</p>
        <div class="row"><a class="btn pri big" href="#/big">从综合题开始</a><a class="btn big" href="#/practice">${icon("play")}<span>开始刷题</span></a></div>
      </div>
      <div class="hero-r card">
        <div class="ps-bar"><span style="--w:30" class="c-choice"></span><span style="--w:20" class="c-fill"></span><span style="--w:10" class="c-judge"></span><span style="--w:40" class="c-big"></span></div>
        <dl class="ps-leg">
          <div><dt><i class="c-choice"></i>选择</dt><dd>30 分</dd></div><div><dt><i class="c-fill"></i>填空</dt><dd>20 分</dd></div>
          <div><dt><i class="c-judge"></i>判断</dt><dd>10 分</dd></div><div><dt><i class="c-big"></i>综合题</dt><dd>40 分</dd></div>
        </dl>
        <div class="hero-p">${ring(p.mastered, p.all, 104, "已掌握")}<dl><div><dt>做过</dt><dd>${p.done}</dd></div><div><dt>已掌握</dt><dd>${p.mastered}</dd></div><div><dt>末次答错</dt><dd>${p.bad}</dd></div></dl></div>
      </div>
    </section>
    <a class="onepage" href="#/must" style="background:radial-gradient(120% 140% at 0% 0%,#424245 0%,#1d1d1f 60%,#000 100%);box-shadow:0 12px 32px rgba(0,0,0,.22)"><span class="op-ic">${icon("bolt")}</span><span class="op-t"><b>图片划重点 · ${PRIORITY.length} 项</b><span>数字孪生、工业软件设计关键环节、CAE/有限元、软件生命周期、图形学、云计算与第五章</span></span><span class="op-n"><b>优先</b><em>点击复习</em></span>${icon("right")}</a>
    <a class="onepage" href="#/onepage" style="margin-top:12px"><span class="op-ic">${icon("bolt")}</span><span class="op-t"><b>考前 OnePage</b><span>定义、流程、必背结论、易混点，一页背完</span></span><span class="op-n"><b>${gotCount}<small> / ${opKeys.length}</small></b><em>已背</em></span>${icon("right")}</a>
    <section class="sec">
      ${secHead("综合题 · 常见考法", `<a href="#/big">全部专题${icon("right")}</a>`)}
      <div class="kinds" style="grid-template-columns:repeat(3,1fr)">
        ${BIGS.map(b => { const pr = chapterProgress(b.chapter); return `<a class="kind card" href="#/big/${b.id}"><span class="k-ic">${icon(b.icon)}</span><span class="k-b"><b>${esc(b.name)}</b><small>${esc(b.note)}</small></span><span class="k-tag ${b.pts >= 8 ? "must" : ""}">${b.pts} 分</span><span class="k-p"><i style="width:${pr.all ? pr.mastered / pr.all * 100 : 0}%"></i></span></a>`; }).join("")}
      </div>
    </section>
    <section class="sec">
      ${secHead("知识点 · 一至十一章", `<a href="#/learn">全部章节${icon("right")}</a>`)}
      <div class="chs">
        ${CHAPTERS.map((c, i) => { const pr = chapterProgress(c.id); return `<a class="ch card" href="#/learn/${c.id}"><span class="ch-n">${String(i + 1).padStart(2, "0")}</span><b>${esc(c.name)}</b><small>${esc(c.one)}</small><span class="ch-f"><span>掌握 ${pr.mastered} / ${pr.all}</span><span class="mini"><i style="width:${pr.all ? pr.mastered / pr.all * 100 : 0}%"></i></span></span></a>`; }).join("")}
      </div>
    </section>
    <section class="sec">
      ${secHead("整卷与专项练习", `<a href="#/exam">模拟考试${icon("right")}</a>`)}
      <div class="papers">
        <a class="paper card" href="#/practice">${ring(p.mastered, p.all, 58)}<span><b>智能题库</b><small>连续答对 2 次记为掌握</small><small>掌握 ${p.mastered} / ${p.all} 题</small></span></a>
        <a class="paper card" href="#/wrong">${ring(wrong.size, wrong.size, 58)}<span><b>错题复习</b><small>自动收集答错的题</small><small>${wrong.size} 题待消化</small></span></a>
        ${MOCKS.map(m => { const r = examRecords[m.id]; return `<a class="paper card" href="#/exam/${m.id}"><span class="score-b">${r ? `<b>${r.best}</b><small>/100</small>` : "<b>—</b>"}</span><span><b>${esc(m.name)}</b><small>${esc(m.sub)}</small><small>${r ? `最高分 ${r.best}` : `限时 ${m.duration} 分钟`}</small></span></a>`; }).join("")}
      </div>
    </section>`;
}

/* 图片划重点 */
function mustPage() {
  const priorityQs = QUESTIONS.filter(q => q.priority), pr = progressFor(priorityQs.map(q => q.id));
  main.innerHTML = `${head("图片划重点", "把你之前发来的图片中明确点出的知识点集中放在这里。先背答案，再刷标有“图片重点”的题。", `${PRIORITY.length} 个高频点`)}
    <div class="lab-box" style="border-color:rgba(232,89,12,.28);background:linear-gradient(135deg,var(--accent-bg),var(--card))">
      <div class="row" style="justify-content:space-between"><div><b style="font-size:19px">优先复习顺序</b><p class="soft small" style="margin-top:5px">数字孪生大题 → 工业软件定义与设计关键环节 → 四大流程 → 图形学/云计算 → 第五章</p></div><a class="btn pri" href="#/practice/mode?status=priority&order=weak">刷图片重点题</a></div>
      <div class="progress-line" style="margin:18px 0 0"><span class="small soft">图片重点题已掌握 ${pr.mastered}/${pr.all}</span><span class="bar"><i style="width:${pr.all ? pr.mastered / pr.all * 100 : 0}%"></i></span></div>
    </div>
    <section class="sec">
      <div class="sec-h"><h2>图片逐条答案</h2><span class="small soft">绿色题号表示答对</span></div>
      <div class="opg">
        ${PRIORITY.map((x, i) => `<article class="opc" style="border-color:${i < 7 ? "rgba(232,89,12,.28)" : "var(--line)"}"><div class="q-top" style="margin-bottom:9px"><span class="pill">${esc(x.label)}</span><span class="q-meta">重点 ${i + 1}</span></div><h3>${esc(x.title)}</h3><p>${esc(x.answer)}</p>${x.points ? `<ul class="priority-points">${x.points.map(v => `<li>${esc(v)}</li>`).join("")}</ul>` : ""}<p style="margin-top:10px;color:var(--accent)"><strong>提示：</strong>${esc(x.tip)}</p><div class="row" style="margin-top:14px"><a class="btn sm" href="#/learn/${x.chapter}">看章节</a><a class="btn sm ghost" href="#/practice/${x.chapter}">做本章题</a></div></article>`).join("")}
      </div>
    </section>`;
}

/* OnePage */
function onepage() {
  const keys = ONEPAGE.flatMap(g => g.items.map(([t]) => `${g.g}/${t}`));
  main.innerHTML = `${head("考前 OnePage", "最后一遍：点右侧圆圈标记“背熟了”，背熟的内容会变淡。", "一页背完")}
    <div class="op-bar"><span class="num">已背 <b>${keys.filter(k => got.has(k)).length}</b> / ${keys.length}</span><button class="chip" id="hide-got">只看没背熟的</button><button class="chip" id="print-page">打印</button></div>
    <nav class="tabs">${ONEPAGE.map(g => `<a class="tab" href="#op-${g.g}">${esc(g.g)}</a>`).join("")}</nav>`;
  const wrap = h("div");
  ONEPAGE.forEach(g => {
    const s = h("section", "sec", secHead(g.g)), grid = h("div", "opg" + (g.g === "必考流程" || g.g === "易错点" ? " wide" : ""));
    g.items.forEach(([title, body]) => {
      const key = `${g.g}/${title}`, c = h("div", "opc" + (got.has(key) ? " got" : ""), `<h3>${esc(title)}</h3><p>${esc(body)}</p><button class="got-b" type="button" title="背熟了" aria-label="背熟了">${icon("check")}</button>`);
      $(".got-b", c).addEventListener("click", () => { if (got.has(key)) got.delete(key); else got.add(key); saveGot(); c.classList.toggle("got", got.has(key)); refreshOpCount(); });
      grid.append(c);
    });
    s.append(grid); wrap.append(s);
  });
  main.append(wrap);
  const tabs = $(".tabs", main);
  tabs.addEventListener("click", e => { const a = e.target.closest("a"); if (!a) return; e.preventDefault(); document.getElementById(a.getAttribute("href").slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" }); });
  $("#hide-got", main).addEventListener("click", e => { main.classList.toggle("hide-got"); e.currentTarget.classList.toggle("on"); });
  $("#print-page", main).addEventListener("click", () => print());
  function refreshOpCount() { const n = keys.filter(k => got.has(k)).length; $(".op-bar .num", main).innerHTML = `已背 <b>${n}</b> / ${keys.length}`; }
}

/* 综合题 */
function bigHub() {
  main.innerHTML = `${head("综合题专题", "每个专题按“答题步骤→易错点→流程工具→例题”整理。考试先写层级，再写流程，最后说明反馈闭环。", "常见综合题")}
    <section class="sec">${secHead("六类高频综合题")}<div class="kinds big-k">${BIGS.map(b => { const pr = chapterProgress(b.chapter); return `<a class="kind card" href="#/big/${b.id}"><span class="k-ic">${icon(b.icon)}</span><span class="k-b"><b>${esc(b.name)}</b><small>${esc(b.lead)}</small><small class="k-meta">第${CHAPTERS.findIndex(c => c.id === b.chapter) + 1}章 · ${b.pts} 分 · 掌握 ${pr.mastered}/${pr.all}</small></span>${icon("right")}</a>`; }).join("")}</div></section>`;
}

const LABELS = { chain: "软件闭环", cae: "有限元流程", system: "控制系统辨析", mrp: "MRP计算", kg: "三元组构建器", platform: "平台层级" };
function bigTopic(id) {
  const b = bigById[id]; if (!b) return notFound();
  main.innerHTML = `<div class="topic">
    <aside class="tnav">${BIGS.map(x => `<a href="#/big/${x.id}" ${x.id === id ? 'aria-current="page"' : ""}>${icon(x.icon)}<span>${esc(x.name)}</span><em>${x.pts}分</em></a>`).join("")}</aside>
    <article class="tbody">
      ${head(b.name, b.lead, `第${CHAPTERS.findIndex(c => c.id === b.chapter) + 1}章 · ${b.pts} 分`)}
      <nav class="tabs sticky"><a class="tab" href="#t-steps">答题步骤</a><a class="tab" href="#t-traps">易错点</a><a class="tab" href="#t-lab">流程工具</a><a class="tab" href="#t-ex">例题</a></nav>
      <section class="sec" id="t-steps"><h2>答题步骤</h2><ol class="steps">${b.steps.map(([t, d]) => `<li><b>${esc(t)}</b><p>${esc(d)}</p></li>`).join("")}</ol></section>
      <section class="sec" id="t-traps"><h2>易错点</h2><ul class="traps">${b.traps.map(t => `<li>${esc(t)}</li>`).join("")}</ul></section>
      <section class="sec" id="t-lab"><h2>${LABELS[b.lab]}</h2><p class="soft small">改输入参数，按考试格式给出结果。</p><div id="lab-root"></div></section>
      <section class="sec" id="t-ex"><h2>例题</h2><div class="opg">${b.examples.map((x, i) => `<details class="opc"><summary><b>例题 ${i + 1}</b></summary><p>${esc(x)}</p><p class="soft small" style="margin-top:10px">作答时套用上方步骤，并至少写出两个关键反馈环节。</p></details>`).join("")}</div></section>
      <div class="pager">${BIGS[Math.max(0, BIGS.findIndex(x => x.id === id) - 1)] ? link(`#/big/${BIGS[Math.max(0, BIGS.findIndex(x => x.id === id) - 1)].id}`, icon("left") + BIGS[Math.max(0, BIGS.findIndex(x => x.id === id) - 1)].name) : "<span></span>"}${BIGS[Math.min(BIGS.length - 1, BIGS.findIndex(x => x.id === id) + 1)] ? link(`#/big/${BIGS[Math.min(BIGS.length - 1, BIGS.findIndex(x => x.id === id) + 1)].id}`, BIGS[Math.min(BIGS.length - 1, BIGS.findIndex(x => x.id === id) + 1)].name + icon("right")) : "<span></span>"}</div>
    </article></div>`;
  $(".tabs", main).addEventListener("click", e => { const a = e.target.closest("a"); if (!a) return; e.preventDefault(); document.getElementById(a.getAttribute("href").slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" }); });
  renderLab(b.lab, $("#lab-root", main));
}

function renderLab(type, root) {
  if (type === "mrp") {
    root.innerHTML = `<div class="lab-box"><div class="lab-grid"><div class="field"><label>毛需求</label><input class="input" id="mrp-gross" type="number" value="200"></div><div class="field"><label>可用库存</label><input class="input" id="mrp-stock" type="number" value="45"></div></div><button class="btn pri" id="mrp-run">计算净需求</button><div class="lab-result" id="mrp-out">等待计算</div></div>`;
    $("#mrp-run", root).addEventListener("click", () => { const gross = Number($("#mrp-gross", root).value || 0), stock = Number($("#mrp-stock", root).value || 0), net = Math.max(0, gross - stock); $("#mrp-out", root).textContent = `净需求＝毛需求－可用库存＝${gross}－${stock}＝${net}\n结论：需要计划采购或生产 ${net} 件；若为负数则形成可用结余。`; });
  } else if (type === "kg") {
    root.innerHTML = `<div class="lab-box"><div class="lab-grid"><div class="field"><label>头实体</label><input class="input" id="kg-h" value="温度传感器1"></div><div class="field"><label>关系</label><input class="input" id="kg-r" value="检测"></div><div class="field"><label>尾实体</label><input class="input" id="kg-t" value="反应釜温度"></div></div><button class="btn pri" id="kg-run">生成三元组</button><div class="lab-result" id="kg-out">等待构建</div></div>`;
    $("#kg-run", root).addEventListener("click", () => { const head = $("#kg-h", root).value.trim() || "头实体", rel = $("#kg-r", root).value.trim() || "关系", tail = $("#kg-t", root).value.trim() || "尾实体"; $("#kg-out", root).textContent = `三元组：(${head}, ${rel}, ${tail})\n推理示例：若“${head}检测${tail}”且“${tail}异常”，则可由${head}监测到异常征兆。`; });
  } else {
    const configs = {
      chain: ["产品类型", ["汽车车身", "船舶结构", "电子控制器"], "生成研发闭环", val => `研发闭环：\n需求与PLM → CAD建模（${val}）→ CAE仿真优化 → CAM生成刀位与NC程序 → MES/PLC执行制造 → 质量与现场数据反馈CAD和CAE。\n核心：设计、仿真、工艺、制造和数据反馈形成闭环。`],
      cae: ["分析类型", ["静态结构", "热传导", "流体", "电磁场"], "生成CAE流程", val => `CAE流程（${val}）：\n1. 前处理：定义材料、性能目标、载荷和边界，导入或修复CAD几何，划分有限元网格；\n2. 求解：推导单元关系并总装为整体方程组，完成数值求解；\n3. 后处理：可视化结果，与设计准则比较并反馈迭代。`],
      system: ["业务场景", ["大型连续流程工厂", "控制点分散的远程站点", "汽车装配车间", "现场开关量逻辑控制"], "判断软件类型", val => val === "大型连续流程工厂" ? "优先DCS：强调大型连续过程、可靠闭环控制、分散控制与集中监控。" : val === "控制点分散的远程站点" ? "优先SCADA：强调跨地域数据采集、远程监控、参数调节和报警。" : val === "汽车装配车间" ? "MES负责车间执行，上接ERP计划、下接PLC和现场控制。" : "PLC负责现场装置级逻辑、顺序、定时、计数和I/O控制。"],
      platform: ["平台层级", ["边缘层", "IaaS", "PaaS", "SaaS"], "说明层级职责", val => ({ 边缘层: "连接设备、协议转换、清洗缓存和边缘实时分析。", IaaS: "对计算、存储和网络资源虚拟化、池化并动态部署。", PaaS: "沉淀工业机理、模型、知识、算法和开发环境，是平台核心。", SaaS: "形成面向生产、质量、运维和服务的工业APP，是价值最终体现。" }[val])]
    };
    const [label, options, button, make] = configs[type];
    root.innerHTML = `<div class="lab-box"><div class="field"><label>${label}</label><select class="select" id="lab-select">${options.map(x => `<option>${x}</option>`).join("")}</select></div><button class="btn pri" id="lab-run" style="margin-top:12px">${button}</button><div class="lab-result" id="lab-out">等待生成</div></div>`;
    $("#lab-run", root).addEventListener("click", () => { $("#lab-out", root).textContent = make($("#lab-select", root).value); });
  }
}

/* 知识点 */
function learnHub() {
  main.innerHTML = `${head("知识点", "十一章逐一过概念。章节标签、背诵结论和流程题都从课件与复习资料对齐。", "一至十一章")}
    <div class="chs grid">${CHAPTERS.map((c, i) => { const pr = chapterProgress(c.id); return `<a class="ch card" href="#/learn/${c.id}"><span class="ch-n">${String(i + 1).padStart(2, "0")}</span><b>${esc(c.name)}</b><span class="ch-tag">${esc(c.tag)}</span><small>${esc(c.one)}</small><span class="ch-f"><span>掌握 ${pr.mastered} / ${pr.all}</span><span class="mini"><i style="width:${pr.all ? pr.mastered / pr.all * 100 : 0}%"></i></span></span></a>`; }).join("")}</div>`;
}
function learnChapter(id) {
  const c = chapterById[id]; if (!c) return notFound();
  const index = CHAPTERS.findIndex(x => x.id === id), qs = QUESTIONS.filter(q => q.ch === id), pr = progressFor(qs.map(q => q.id));
  main.innerHTML = `${head(c.name, c.one, `第 ${index + 1} 章`)}
    <div class="progress-line"><span class="small soft">已掌握 ${pr.mastered}/${pr.all} · 末次答错 ${pr.bad} · 未做 ${pr.all - pr.done}</span><span class="bar"><i style="width:${pr.all ? pr.mastered / pr.all * 100 : 0}%"></i></span><a class="btn sm pri" href="#/practice/${id}">刷本章</a></div>
    <section class="sec"><h2>必背知识块</h2><div class="opg">${c.sections.map(([t, d]) => `<article class="opc"><h3>${esc(t)}</h3><p>${esc(d)}</p></article>`).join("")}</div></section>
    <div class="pager">${index > 0 ? link(`#/learn/${CHAPTERS[index - 1].id}`, icon("left") + CHAPTERS[index - 1].name) : "<span></span>"}${index < CHAPTERS.length - 1 ? link(`#/learn/${CHAPTERS[index + 1].id}`, CHAPTERS[index + 1].name + icon("right")) : "<span></span>"}</div>`;
}

/* 练习 */
function shuffled(list, seed = Date.now() % 1000003) {
  const out = [...list]; let x = Math.abs(Number(seed) || 1) % 2147483647;
  for (let i = out.length - 1; i > 0; i--) {
    x = (x * 48271) % 2147483647;
    const j = x % (i + 1); [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
let runnerTimer = 0;
function practiceHub() {
  const allActive = QUESTIONS.filter(q => !isMastered(progress[q.id]));
  main.innerHTML = `${head("章节刷题", "每章一个独立做题页，一屏一题。答对后题号变绿并自动跳到下一题；答错显示解析，手动进入下一题。", "答题卡模式")}
    <section class="sec">
      <div class="sec-h"><h2>专项模式</h2></div>
      <div class="papers">
        <a class="paper card" href="#/must"><span class="score-b"><b>${PRIORITY.length}</b><small>重点</small></span><span><b>图片划重点</b><small>先看图片逐条答案再刷题</small></span></a>
        <a class="paper card" href="#/practice/mode?status=priority&order=weak"><span class="score-b"><b>${QUESTIONS.filter(q => q.priority).length}</b><small>重点题</small></span><span><b>图片重点题</b><small>数字孪生、流程与定义优先</small></span></a>
        <a class="paper card" href="#/practice/mode?status=todo"><span class="score-b"><b>${QUESTIONS.filter(q => !progress[q.id]?.done).length}</b><small>未做</small></span><span><b>没做过的题</b><small>按题库顺序补全覆盖</small></span></a>
        <a class="paper card" href="#/practice/mode?status=wrong"><span class="score-b"><b>${wrong.size}</b><small>错题</small></span><span><b>错题专项</b><small>答对后自动移出错题本</small></span></a>
        <a class="paper card" href="#/practice/mode?status=weak&order=weak"><span class="score-b"><b>${allActive.length}</b><small>未掌握</small></span><span><b>薄弱优先</b><small>错题和只对过一次的题先做</small></span></a>
        <a class="paper card" href="#/practice/mode?order=random"><span class="score-b"><b>∞</b><small>随机</small></span><span><b>随机练习</b><small>打乱题库顺序，适合冲刺</small></span></a>
      </div>
    </section>
    <section class="sec">
      <div class="sec-h"><h2>按章节进入</h2><span class="small soft">共 ${QUESTIONS.length} 题</span></div>
      <div class="chs grid">
        ${CHAPTERS.map((c, i) => {
          const pr = chapterProgress(c.id);
          return `<a class="ch card" href="#/practice/${c.id}"><span class="ch-n">${String(i + 1).padStart(2, "0")}</span><b>${esc(c.name)}</b><span class="ch-tag">${pr.all} 题</span><small>已做 ${pr.done} · 掌握 ${pr.mastered} · 错题 ${pr.bad}</small><span class="ch-f"><span>掌握 ${pr.mastered}/${pr.all}</span><span class="mini"><i style="width:${pr.all ? pr.mastered / pr.all * 100 : 0}%"></i></span></span></a>`;
        }).join("")}
      </div>
    </section>`;
}
function aggregatePractice(params) {
  const type = params.get("type") || "all", chapter = params.get("chapter") || "all", status = params.get("status") || "all", order = params.get("order") || "sequence";
  let qs = QUESTIONS.filter(q => {
    const p = progress[q.id];
    return (type === "all" || q.type === type) &&
      (chapter === "all" || q.ch === chapter) &&
      (status === "all" || status === "todo" && !p?.done || status === "wrong" && wrong.has(q.id) || status === "weak" && !isMastered(p) || status === "priority" && q.priority);
  });
  if (order === "random") qs = shuffled(qs);
  if (order === "weak") {
    qs = [...qs].sort((a, b) => {
      const pa = progress[a.id], pb = progress[b.id];
      const score = q => wrong.has(q.id) ? 0 : progress[q.id]?.streak === 1 ? 2 : 1;
      return score(a) - score(b) || (pa?.attempts || 0) - (pb?.attempts || 0);
    });
  }
  const names = { todo: "未做专项", wrong: "错题专项", weak: "薄弱专项", priority: "图片重点题", all: "专项练习" };
  mountRunner(qs, {
    key: `mode-${type}-${status}-${order}`,
    title: names[status] || (order === "random" ? "随机练习" : "专项练习"),
    lead: qs.length ? `当前共 ${qs.length} 题。答对自动跳下一题，答错停留查看解析。` : "当前没有符合条件的题目。",
    kicker: "专项模式",
    back: "#/practice"
  });
}
function chapterPractice(id) {
  const chapter = chapterById[id]; if (!chapter) return notFound();
  const qs = QUESTIONS.filter(q => q.ch === id);
  const index = CHAPTERS.findIndex(c => c.id === id);
  mountRunner(qs, {
    key: id,
    title: chapter.name,
    lead: chapter.one + "。答对自动进入下一题，题号在答题卡中变绿。",
    kicker: `第 ${index + 1} 章 · ${qs.length} 题`,
    back: "#/practice"
  });
}
function practiceRoute(id = "", params = null) {
  if (!id) return practiceHub();
  if (id === "mode") return aggregatePractice(params || new URLSearchParams());
  return chapterPractice(id);
}
function mountRunner(qs, { key, title, lead, kicker, back }) {
  if (!qs.length) {
    main.innerHTML = `${head(title, lead, kicker)}<div class="empty">这一组暂时没有题目。<br><br><a class="btn pri" href="${back}">返回章节列表</a></div>`; return;
  }
  const positions = read("isp.quizPositions", {});
  let current = Math.max(0, Math.min(qs.length - 1, Number(positions[key]) || 0)), answered = new Set();
  clearTimeout(runnerTimer);
  main.innerHTML = `${head(title, lead, kicker)}
    <div class="quiz-layout">
      <section class="quiz-stage">
        <div class="run-prog"><i></i></div>
        <div id="runner-card"></div>
        <div class="run-bar"><button class="btn" id="runner-prev">${icon("left")}<span>上一题</span></button><span class="pos"><b>${current + 1}</b> / ${qs.length}</span><button class="btn pri" id="runner-next"><span>下一题</span>${icon("right")}</button></div>
      </section>
      <aside class="quiz-side card">
        <div class="row" style="justify-content:space-between;margin-bottom:12px"><h3>答题卡</h3><a class="small" href="${back}">返回</a></div>
        <div class="quiz-summary" id="quiz-summary"></div>
        <div class="number-grid" id="number-grid"></div>
        <div class="number-legend"><span><i class="n-ok"></i>答对</span><span><i class="n-no"></i>答错</span><span><i class="n-cur"></i>当前</span></div>
        <p class="small soft" style="margin-top:14px">答对后约 0.8 秒自动进入下一题；答错会停留并显示解析。</p>
      </aside>
    </div>`;
  const stage = $("#runner-card", main), grid = $("#number-grid", main);
  const go = (next, direction = "") => {
    clearTimeout(runnerTimer); current = Math.max(0, Math.min(qs.length - 1, next));
    positions[key] = current; write("isp.quizPositions", positions); renderQuestion(direction);
  };
  const paintCard = () => {
    const pr = progressFor(qs.map(q => q.id));
    $("#quiz-summary", main).innerHTML = `<b>${pr.done}/${pr.all}</b> 已做<br><span>${pr.mastered} 掌握 · ${pr.bad} 答错</span>`;
    grid.innerHTML = qs.map((q, i) => {
      const p = progress[q.id], state = p?.ok ? "ok" : p?.done ? "no" : "";
      return `<button type="button" data-qnum="${i}" class="${state} ${i === current ? "cur" : ""}" title="第 ${i + 1} 题">${i + 1}</button>`;
    }).join("");
    $$("[data-qnum]", grid).forEach(b => b.addEventListener("click", () => go(Number(b.dataset.qnum))));
    $(".run-prog i", main).style.width = `${pr.done / pr.all * 100}%`;
  };
  const renderQuestion = direction => {
    clearTimeout(runnerTimer);
    const q = qs[current]; answered = new Set();
    stage.innerHTML = questionCard(q, current + 1, qs.length, false, null, true);
    if (direction) $(".question", stage)?.classList.add(direction === "left" ? "slide-left" : "slide-right");
    bindQuestion(stage, q, {
      onPrev: () => go(current - 1, "left"),
      onNext: () => go(current + 1, "right"),
      onAnswer: correct => {
        answered.add(q.id); paintCard();
        if (correct) {
          runnerTimer = setTimeout(() => {
            if (!document.contains(stage)) return;
            if (current < qs.length - 1) go(current + 1, "right");
            else toast("已到最后一题；答对题号已变绿");
          }, 800);
        }
      }
    });
    $("#runner-prev", main).disabled = current === 0;
    $("#runner-next", main).disabled = current === qs.length - 1;
    $(".pos", main).innerHTML = `<b>${current + 1}</b> / ${qs.length}`;
    paintCard();
  };
  $("#runner-prev", main).addEventListener("click", () => go(current - 1, "left"));
  $("#runner-next", main).addEventListener("click", () => go(current + 1, "right"));
  renderQuestion();
}
function questionCard(q, index, total, exam = false, saved = null, hideNav = false) {
  const c = chapterById[q.ch];
  const p = progress[q.id];
  const mastery = isMastered(p) ? "已掌握" : wrong.has(q.id) ? "错题" : p?.done ? "待巩固" : "未做";
  let body = "";
  if (q.type === "choice") body = `<div class="opts">${q.opts.map((x, i) => `<button class="opt ${saved === String.fromCharCode(65 + i) ? "chosen" : ""}" data-value="${String.fromCharCode(65 + i)}"><span>${String.fromCharCode(65 + i)}</span><span>${esc(x)}</span></button>`).join("")}</div>`;
  else if (q.type === "judge") body = `<div class="opts"><button class="opt ${saved === true ? "chosen" : ""}" data-value="true"><span>√</span><span>正确</span></button><button class="opt ${saved === false ? "chosen" : ""}" data-value="false"><span>×</span><span>错误</span></button></div>`;
  else body = `<div class="fill-row"><input class="input" id="fill-answer" placeholder="输入答案" ${exam ? "" : ""}><button class="btn pri" id="fill-submit">提交</button></div>`;
  return `<article class="question" data-id="${q.id}"><div class="q-top"><span class="pill">${TYPE_NAMES[q.type]}</span>${q.priority ? '<span class="pill">图片重点</span>' : ""}${exam ? "" : `<span class="pill" style="background:var(--fill);color:var(--soft)">${mastery}</span>`}<span class="q-meta">第${CHAPTERS.findIndex(x => x.id === q.ch) + 1}章 · ${esc(c.name)} · ${index}/${total}</span></div><h2 class="q-title">${esc(q.q)}</h2>${body}<div class="result hidden" id="q-result"></div>${hideNav ? "" : `<div class="row end" style="margin-top:18px">${exam ? '<span class="small soft">选择后会自动保存</span>' : `<button class="btn sm" id="q-prev">上一题</button><button class="btn sm" id="q-next">下一题</button>`}</div>`}</article>`;
}
function bindQuestion(root, q, opts) {
  let locked = false;
  const result = $("#q-result", root);
  const finish = (value, raw) => {
    if (locked) return; locked = true; const correct = accepted(q, value); record(q, correct);
    const p = progress[q.id];
    const masteryText = p.mastered
      ? "本题已掌握：已连续答对 2 次。"
      : correct
        ? "已连续答对 1 次，再连续答对 1 次即可掌握。"
        : "本题已加入错题本，建议先看解析，再重新练习。";
    $$(".opt", root).forEach(b => { const v = q.type === "judge" ? b.dataset.value === "true" : b.dataset.value; if (v === q.a) b.classList.add("right"); else if (b.classList.contains("chosen")) b.classList.add("wrong"); b.disabled = true; });
    result.className = `result ${correct ? "ok" : "bad"}`; result.innerHTML = `<b>${correct ? "回答正确" : "回答错误"}</b><p>正确答案：${esc(answerText(q))}</p><p>${esc(q.ex)}</p><p><strong>${masteryText}</strong></p>`; result.classList.remove("hidden");
    opts.onAnswer?.(correct);
  };
  $$(".opt", root).forEach(b => b.addEventListener("click", () => { if (locked) return; $$(".opt", root).forEach(x => x.classList.remove("chosen")); b.classList.add("chosen"); finish(q.type === "judge" ? b.dataset.value === "true" : b.dataset.value); }));
  if (q.type === "fill") $("#fill-submit", root).addEventListener("click", () => finish($("#fill-answer", root).value.trim()));
  if ($("#fill-answer", root)) $("#fill-answer", root).addEventListener("keydown", e => { if (e.key === "Enter") finish(e.currentTarget.value.trim()); });
  if ($("#q-next", root)) $("#q-next", root).addEventListener("click", opts.onNext);
  if ($("#q-prev", root)) $("#q-prev", root).addEventListener("click", opts.onPrev);
}

/* 模拟考 */
const EXAM_SESSION_KEY = "isp.examSession";
let activeExam = read(EXAM_SESSION_KEY, null), examTimer = null;
const saveExamSession = () => write(EXAM_SESSION_KEY, activeExam);
function examHub() {
  const session = read(EXAM_SESSION_KEY, null);
  main.innerHTML = `${head("模拟考试", "三套分篇模拟卷，每题自动评分，成绩与最高分保存在本机浏览器。", "限时训练")}
    <div class="exam-grid">${MOCKS.map(m => {
      const r = examRecords[m.id], n = QUESTIONS.filter(q => m.chapters.includes(q.ch)).length;
      const resumable = session?.id === m.id && session.started && session.endsAt > Date.now();
      return `<a class="exam card" href="#/exam/${m.id}"><span class="pill">${m.duration} 分钟</span><b>${esc(m.name)}</b><small>${esc(m.sub)}</small><small>${n} 题 · 按正确率折算 100 分</small><span class="mini"><i style="width:${r ? r.best : 0}%"></i></span><span class="mode-line"><small>${resumable ? "有未完成考试，点击继续" : r ? `历史最高 ${r.best} 分` : "尚未作答"}</small></span></a>`;
    }).join("")}</div>`;
}
function examStart(id) {
  const m = MOCKS.find(x => x.id === id); if (!m) return notFound();
  clearInterval(examTimer); examTimer = null;
  const qs = QUESTIONS.filter(q => m.chapters.includes(q.ch));
  if (!activeExam || activeExam.id !== id) {
    const saved = read(EXAM_SESSION_KEY, null);
    activeExam = saved?.id === id ? saved : { id, questions: qs, current: 0, answers: {}, started: false, endsAt: 0, confirmPending: false };
  }
  if (activeExam.started && activeExam.endsAt <= Date.now()) return submitExam();
  if (!activeExam.started) {
    main.innerHTML = `${head(m.name, m.sub, "模拟考试")}<div class="lab-box"><div class="stat-row"><div class="stat"><b>${qs.length}</b><span>题目数量</span></div><div class="stat"><b>${m.duration}</b><span>考试分钟</span></div><div class="stat"><b>100</b><span>折算总分</span></div></div><div class="row" style="margin-top:22px"><button class="btn pri big" id="exam-begin">开始考试</button><a class="btn big" href="#/exam">返回</a></div></div>`;
    $("#exam-begin", main).addEventListener("click", () => { activeExam.started = true; activeExam.startedAt = Date.now(); activeExam.endsAt = Date.now() + m.duration * 60000; activeExam.confirmPending = false; saveExamSession(); renderExamQuestion(); startTimer(); });
    return;
  }
  renderExamQuestion(); startTimer();
}
function startTimer() {
  clearInterval(examTimer); examTimer = setInterval(() => { if (!activeExam?.started) return; const left = Math.max(0, activeExam.endsAt - Date.now()); const t = $(".time", main); if (t) t.textContent = formatTime(left); if (!left) submitExam(); }, 1000);
}
function formatTime(ms) { const s = Math.ceil(ms / 1000), m = Math.floor(s / 60), r = s % 60; return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`; }
function renderExamQuestion() {
  const a = activeExam, m = MOCKS.find(x => x.id === a.id), q = a.questions[a.current], saved = a.answers[q.id];
  const left = Math.max(0, a.endsAt - Date.now());
  main.innerHTML = `<div class="exam-bar"><a class="btn sm" href="#/exam">退出</a><b>${esc(m.name)}</b><span class="small soft">${a.current + 1}/${a.questions.length}</span><span class="time">${formatTime(left)}</span></div>
    <nav class="exam-nav">${a.questions.map((x, i) => `<button data-i="${i}" class="${a.answers[x.id] !== undefined ? "done" : ""} ${i === a.current ? "cur" : ""}">${i + 1}</button>`).join("")}</nav>
    <div id="exam-card">${questionCard(q, a.current + 1, a.questions.length, true, saved)}</div>
    <div class="row" style="margin-top:16px"><button class="btn" id="exam-prev">上一题</button><button class="btn pri" id="exam-next">${a.current === a.questions.length - 1 ? "提交试卷" : "下一题"}</button></div>`;
  $$(".exam-nav button", main).forEach(b => b.addEventListener("click", () => { activeExam.current = Number(b.dataset.i); activeExam.confirmPending = false; saveExamSession(); renderExamQuestion(); }));
  const root = $("#exam-card", main);
  const setAns = value => { activeExam.answers[q.id] = value; activeExam.confirmPending = false; saveExamSession(); renderExamQuestion(); };
  $$(".opt", root).forEach(b => b.addEventListener("click", () => setAns(q.type === "judge" ? b.dataset.value === "true" : b.dataset.value)));
  if (q.type === "fill") { const input = $("#fill-answer", root); input.value = saved ?? ""; const submit = () => setAns(input.value.trim()); $("#fill-submit", root).addEventListener("click", submit); input.addEventListener("keydown", e => { if (e.key === "Enter") submit(); }); }
  $("#exam-prev", main).addEventListener("click", () => { if (activeExam.current > 0) { activeExam.current--; activeExam.confirmPending = false; saveExamSession(); renderExamQuestion(); } });
  $("#exam-next", main).addEventListener("click", () => {
    if (activeExam.current < activeExam.questions.length - 1) {
      activeExam.current++; activeExam.confirmPending = false; saveExamSession(); renderExamQuestion(); return;
    }
    const unanswered = activeExam.questions.map((x, i) => activeExam.answers[x.id] === undefined ? i : -1).filter(i => i >= 0);
    if (unanswered.length && !activeExam.confirmPending) {
      activeExam.confirmPending = true; activeExam.current = unanswered[0]; saveExamSession(); toast(`还有 ${unanswered.length} 题未答，已跳到第一题；再次提交将直接结束`);
      renderExamQuestion(); return;
    }
    submitExam();
  });
}
function submitExam() {
  if (!activeExam?.started) return; clearInterval(examTimer); examTimer = null;
  const a = activeExam, total = a.questions.length;
  let correct = 0; a.questions.forEach(q => { const ok = a.answers[q.id] !== undefined && accepted(q, a.answers[q.id]); if (ok) correct++; record(q, ok); });
  const score = Math.round(correct / total * 100), m = MOCKS.find(x => x.id === a.id), old = examRecords[a.id];
  examRecords[a.id] = { best: Math.max(score, old?.best || 0), last: score, at: Date.now() }; saveExams();
  const chapterRows = m.chapters.map(ch => {
    const list = a.questions.filter(q => q.ch === ch), got = list.filter(q => accepted(q, a.answers[q.id])).length;
    return { ch, got, total: list.length };
  });
  main.innerHTML = `${head("考试完成", `${m.name} · 自动判分 · 连续答对两次的题已计入掌握`, "成绩")}<div class="lab-box"><div class="stat-row"><div class="stat"><b>${score}</b><span>本次得分</span></div><div class="stat"><b>${correct}/${total}</b><span>答对题数</span></div><div class="stat"><b>${examRecords[a.id].best}</b><span>历史最高</span></div></div><div class="chips" style="margin-top:16px">${chapterRows.map(x => `<span class="chip">第${CHAPTERS.findIndex(c => c.id === x.ch) + 1}章 ${x.got}/${x.total}</span>`).join("")}</div><div class="row" style="margin-top:22px"><a class="btn pri" href="#/exam/${a.id}">再考一次</a><a class="btn" href="#/exam">返回模拟卷</a><a class="btn" href="#/practice/mode?status=wrong">只练错题</a></div></div><section class="sec"><h2>答案回顾</h2><div class="wrong-list">${a.questions.map((q, i) => `<article class="wrong-item"><div><span class="pill">${TYPE_NAMES[q.type]} · ${i + 1}</span><h3>${esc(q.q)}</h3><p>正确答案：${esc(answerText(q))}</p><p>${esc(q.ex)}</p></div><div>${accepted(q, a.answers[q.id]) ? '<span class="pill" style="background:var(--ok-bg);color:var(--ok)">正确</span>' : '<span class="pill" style="background:var(--no-bg);color:var(--no)">错误</span>'}</div></article>`).join("")}</div></section>`;
  write(EXAM_SESSION_KEY, null); activeExam = null;
}

/* 错题本 */
function wrongBook() {
  const ids = [...wrong].filter(id => questionById[id]);
  main.innerHTML = `${head("错题本", "错题保存在浏览器中。答对后会自动移出，也可以手动移除。", `${ids.length} 题`)}
    ${ids.length ? `<div class="row" style="margin-bottom:18px"><a class="btn pri" href="#/practice/mode?status=wrong">只练错题</a><a class="btn" href="#/practice/mode?status=weak&order=weak">薄弱题优先</a><button class="btn" id="clear-wrong">清空错题</button></div><div class="wrong-list">${ids.map(id => { const q = questionById[id], p = progress[id]; return `<article class="wrong-item" data-id="${id}"><div><span class="pill">${TYPE_NAMES[q.type]} · 第${CHAPTERS.findIndex(c => c.id === q.ch) + 1}章</span><h3>${esc(q.q)}</h3><p>正确答案：${esc(answerText(q))}</p><p>${esc(q.ex)}</p><p>已尝试 ${p?.attempts || 1} 次 · 连续答对 ${p?.streak || 0} 次</p></div><button class="btn sm" data-remove="${id}">移除</button></article>`; }).join("")}</div>` : '<div class="empty">还没有错题。去刷题页做几道题吧。</div>'}`;
  $$("[data-remove]", main).forEach(b => b.addEventListener("click", () => { wrong.delete(b.dataset.remove); saveWrong(); wrongBook(); }));
  if ($("#clear-wrong", main)) $("#clear-wrong", main).addEventListener("click", () => { wrong.clear(); saveWrong(); wrongBook(); toast("错题已清空"); });
}
function notFound() {
  main.innerHTML = `<div class="error"><div><b>页面不存在</b><p>这个链接没有对应内容。</p><a class="btn pri" href="#/">返回首页</a></div></div>`;
}

/* Router */
function route() {
  clearInterval(examTimer); examTimer = null;
  const raw = location.hash.replace(/^#\/?/, ""), [pathPart, queryPart = ""] = raw.split("?");
  const parts = pathPart.split("/").filter(Boolean), params = new URLSearchParams(queryPart);
  const page = parts[0] || "home";
  $$(".nav a").forEach(a => { if (a.dataset.nav === page) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  if (page === "home") home();
  else if (page === "must") mustPage();
  else if (page === "onepage") onepage();
  else if (page === "big") parts[1] ? bigTopic(parts[1]) : bigHub();
  else if (page === "learn") parts[1] ? learnChapter(parts[1]) : learnHub();
  else if (page === "practice") practiceRoute(parts[1] || "", params);
  else if (page === "exam") parts[1] ? examStart(parts[1]) : examHub();
  else if (page === "wrong") wrongBook();
  else notFound();
  main.classList.remove("enter"); requestAnimationFrame(() => main.classList.add("enter"));
  if (page !== "big" && page !== "practice") scrollTo({ top: 0, behavior: "instant" });
}
window.addEventListener("hashchange", route);
if (!location.hash) location.hash = "#/"; else route();
