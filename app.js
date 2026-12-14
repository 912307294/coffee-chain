const VIEWS = [
  ["overview", "总览"],
  ["beans", "豆子库"],
  ["trace", "供应链追溯"],
  ["roasters", "品牌档案"],
  ["shop", "在售商品"],
  ["deals", "交易记录"],
  ["sources", "来源与边界"]
];

let state = {
  view: (location.hash || "").replace("#", "") || "overview",
  q: "",
  group: "",
  onlyTracked: false,
  sort: "default",
  traceBean: "b13",
  dealType: "",
  shopOrigin: "",
  shopCat: ""
};
if (!VIEWS.some(v => v[0] === state.view)) state.view = "overview";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const tag = (g) => g ? `<span class="tag ${g}">${g} 级</span>` : "";
const ttag = (t) => `<span class="tag type">${esc(t)}</span>`;
const money = (v, u) => v == null ? "—" : `${v} ${u || ""}`;
const beanById = (id) => DB.beans.find(b => b.id === id);
const roasterById = (id) => DB.roasters.find(r => r.id === id);
const roasterByName = (n) => DB.roasters.find(r => r.name === n || r.name.startsWith(n));
const productById = (id) => DB.products.find(p => p.id === id);
const stationByName = (n) => DB.stations.find(s => s.name === n);

function nav() {
  $("#nav").innerHTML = VIEWS.map(([k, label]) =>
    `<button data-v="${k}" class="${state.view === k ? "active" : ""}">${label}</button>`).join("");
  $("#updated").textContent = "数据更新 " + DB.meta.updated;
}

/* 只重绘视图，不碰 hash 与滚动以外的状态 */
function switchView() {
  const fn = { overview, beans, trace, roasters, shop, deals, sources }[state.view];
  nav();
  $("#view").innerHTML = fn();
  bind();
  window.scrollTo(0, 0);
}

/* push=true 时写入 hash，产生历史记录，手机返回键可回上一视图 */
function render(push) {
  switchView();
  try {
    if (location.hash !== "#" + state.view) {
      if (push) location.hash = state.view;
      else history.replaceState(null, "", "#" + state.view);
    }
  } catch (e) { /* file:// 下部分浏览器限制 history API，失败不影响功能 */ }
}

function go(view) {
  if (!view || view === state.view) return;
  state.view = view;
  render(true);
}

/* ---------- 总览 ---------- */
function overview() {
  const tracked = DB.beans.filter(b => b.buyers && b.buyers.length).length;
  return `
  <div class="pagehead">
    <h1>从产地到杯子</h1>
    <p>品种 → 产区 → 处理站 → 生豆商 → 烘焙商 → 商品。只收录有公开来源的链路。</p>
  </div>
  <div class="notice">
    <strong>数据边界</strong>：咖啡豆 B2B 交易大多保密。本站收录 <strong>${DB.beans.length} 款豆</strong>、<strong>${DB.roasters.length} 个品牌</strong>、<strong>${DB.deals.length} 条公开记录</strong>，其中 <strong>${tracked} 款豆有公开去向</strong>，其余标注「去向未公开」。没有公开来源的关系，本站不做推测。
  </div>
  <div class="stats">
    ${DB.stats.map(s => `<div class="stat"><div class="k">${esc(s.k)} ${tag(s.grade)}</div><div class="v">${esc(s.v)}</div><div class="sub">${esc(s.sub)}</div></div>`).join("")}
  </div>
  <div class="card">
    <h3>一条完整的链路长什么样</h3>
    <div class="chain">
      <div class="node"><span class="lbl">产区</span><span class="nm">临沧镇康县</span></div><div class="arrow">→</div>
      <div class="node"><span class="lbl">处理站</span><span class="nm">耕夏庄园</span></div><div class="arrow">→</div>
      <div class="node"><span class="lbl">豆</span><span class="nm">水洗瑰夏 91.78 分</span></div><div class="arrow">→</div>
      <div class="node"><span class="lbl">买家</span><span class="nm">瑞幸咖啡</span></div><div class="arrow">→</div>
      <div class="node"><span class="lbl">商品</span><span class="nm">瑰宝冠军豆手冲</span></div>
    </div>
    <p style="font-size:13px;color:var(--muted);margin-top:10px">2026-06-25，1.4 万元/kg 成交，创中国生豆拍卖纪录。<a href="#" data-goto="trace">查看这条链路 →</a></p>
  </div>
  <div class="grid2">
    <div class="card">
      <h3>2026 年产区里的新买家</h3>
      <table>
        <tr><th>品牌</th><th>在产区做了什么</th></tr>
        <tr><td>瑞幸</td><td>采购超 3 万吨 / 近 20 亿元；保山处理厂；产地专列</td></tr>
        <tr><td>库迪</td><td>计划 5 亿元建临沧产业园</td></tr>
        <tr><td>Manner</td><td>孟连设收购站</td></tr>
        <tr><td>三顿半</td><td>年采购超 1 万吨，高于均价 5–8 元</td></tr>
        <tr><td>蜜雪冰城</td><td>与合作社签保底收购协议</td></tr>
        <tr><td>星巴克</td><td>认证农场超 3400 个，累计采购超 7 万吨</td></tr>
      </table>
    </div>
    <div class="card">
      <h3>下游渠道</h3>
      <table><tr><th>渠道</th><th>公开数据</th><th>等级</th></tr>
      ${DB.channels.map(c => `<tr><td>${esc(c.name)}</td><td>${esc(c.detail)}</td><td>${tag(c.grade)}</td></tr>`).join("")}
      </table>
    </div>
  </div>`;
}

/* ---------- 豆子库 ---------- */
function beanRows() {
  let list = DB.beans.slice();
  const q = state.q.trim().toLowerCase();
  if (q) list = list.filter(b =>
    [b.name, b.variety, b.origin, b.flavor, b.process, b.note, b.altitude, b.rust, (b.buyers || []).join(" ")]
      .join(" ").toLowerCase().includes(q));
  if (state.group) list = list.filter(b => b.group === state.group);
  if (state.onlyTracked) list = list.filter(b => b.buyers && b.buyers.length);
  if (state.sort === "priceDesc") list.sort((a, b) => (b.price || 0) - (a.price || 0));
  if (state.sort === "priceAsc") list.sort((a, b) => (a.price || 1e9) - (b.price || 1e9));
  if (state.sort === "score") list.sort((a, b) => (b.score || 0) - (a.score || 0));
  return list;
}

function beans() {
  const groups = [...new Set(DB.beans.map(b => b.group))];
  const list = beanRows();
  return `
  <div class="pagehead"><h1>豆子库</h1><p>每款豆的品种、产区、处理法、价格与公开去向。点击任意一行看完整链路。</p></div>
  <div class="toolbar">
    <input type="text" id="q" placeholder="搜索：品种 / 产区 / 风味 / 买家" value="${esc(state.q)}">
    <select id="group"><option value="">全部品种群</option>${groups.map(g => `<option ${state.group === g ? "selected" : ""}>${esc(g)}</option>`).join("")}</select>
    <select id="sort">
      <option value="default">默认排序</option>
      <option value="priceDesc" ${state.sort === "priceDesc" ? "selected" : ""}>价格从高到低</option>
      <option value="priceAsc" ${state.sort === "priceAsc" ? "selected" : ""}>价格从低到高</option>
      <option value="score" ${state.sort === "score" ? "selected" : ""}>杯测分从高到低</option>
    </select>
    <label style="font-size:13px"><input type="checkbox" id="tracked" ${state.onlyTracked ? "checked" : ""}> 只看有公开去向</label>
    <span class="count" id="count">${list.length} / ${DB.beans.length} 款</span>
  </div>
  <div class="legend">
    <div><span class="tag A">A 级</span> 官方/权威媒体</div>
    <div><span class="tag B">B 级</span> 行业媒体/电商公开页</div>
    <div><span class="tag C">C 级</span> 平台商家标价，单位需自行核实</div>
    <div>品种条目无公开行情时价格显示「—」，不虚构价格</div>
  </div>
  <div id="tablehost">${beanTable(list)}</div>`;
}

/* 表格单独渲染：搜索/筛选时只替换这一块，输入框不被重建，输入法不会被打断 */
function beanTable(list) {
  list = list || beanRows();
  return `<div class="tablewrap cardwrap"><table class="card-table">
    <thead><tr><th>豆子</th><th>品种群</th><th>产区</th><th>处理法</th><th>海拔 / 抗锈</th><th>价格</th><th>杯测分</th><th>公开买家</th><th>来源</th></tr></thead>
    <tbody>
    ${list.map(b => `
      <tr class="clickable" data-bean="${b.id}">
        <td data-label="豆子 / 品种"><strong>${esc(b.name)}</strong><div style="font-size:11px;color:var(--muted)">${esc(b.variety)}</div></td>
        <td data-label="品种群">${ttag(b.group)}</td>
        <td data-label="产区">${esc(b.origin)}</td>
        <td data-label="处理法">${esc(b.process)}</td>
        <td data-label="海拔 / 抗锈">${b.altitude ? esc(b.altitude) : "—"}${b.rust ? `<div style="font-size:11px;color:var(--muted)">抗锈 ${esc(b.rust)}</div>` : ""}</td>
        <td data-label="价格" class="num">${b.price != null ? `<strong>${b.price}</strong> ${esc(b.unit)}` : "—"}<div style="font-size:11px;color:var(--muted)">${esc(b.priceDate)}</div></td>
        <td data-label="杯测分" class="num">${b.score ? `<strong>${b.score}</strong>` : "—"}</td>
        <td data-label="公开买家">${b.buyers && b.buyers.length ? b.buyers.map(x => ttag(x)).join(" ") : '<span style="color:var(--muted)">去向未公开</span>'}</td>
        <td data-label="来源等级">${tag(b.grade)}</td>
      </tr>`).join("") || `<tr><td colspan="9" class="empty" data-label="">没有匹配的豆子</td></tr>`}
    </tbody>
  </table></div>`;
}

/* ---------- 供应链追溯 ---------- */
function trace() {
  const b = beanById(state.traceBean) || DB.beans[0];
  const st = b.station ? stationByName(b.station) : null;
  const buyers = (b.buyers || []).map(roasterByName).filter(Boolean);
  const prods = (b.products || []).map(productById).filter(Boolean);
  const related = DB.deals.filter(d =>
    (b.station && d.from.includes(b.station.replace(/（.*/, ""))) ||
    buyers.some(r => d.to.includes(r.name) || d.from.includes(r.name)));
  return `
  <div class="pagehead"><h1>供应链追溯</h1><p>选一款豆，看它从产地到商品的完整链路。</p></div>
  <div class="toolbar">
    <select id="traceBean" style="flex:1 1 auto;min-width:0;width:100%">
      ${DB.beans.map(x => `<option value="${x.id}" ${x.id === b.id ? "selected" : ""}>${esc(x.name)} — ${esc(x.origin)}</option>`).join("")}
    </select>
  </div>
  <div class="card">
    <h3>${esc(b.name)} ${tag(b.grade)}</h3>
    <div class="chain">
      <div class="node"><span class="lbl">产区</span><span class="nm">${esc(b.origin)}</span></div><div class="arrow">→</div>
      <div class="node"><span class="lbl">处理站 / 庄园</span><span class="nm">${esc(b.station || "未公开")}</span></div><div class="arrow">→</div>
      <div class="node"><span class="lbl">品种 / 处理法</span><span class="nm">${esc(b.variety)} · ${esc(b.process)}</span></div><div class="arrow">→</div>
      <div class="node"><span class="lbl">公开买家</span><span class="nm">${buyers.length ? buyers.map(r => esc(r.name)).join("、") : "去向未公开"}</span></div><div class="arrow">→</div>
      <div class="node"><span class="lbl">商品</span><span class="nm">${prods.length ? prods.map(p => esc(p.name)).join("、") : "无公开商品记录"}</span></div>
    </div>
    <dl class="detail-list">
      <dt>价格</dt><dd>${b.price != null ? `<strong>${money(b.price, b.unit)}</strong>（${esc(b.priceDate)}）` : "未公开"}</dd>
      ${b.score ? `<dt>杯测分</dt><dd><strong>${b.score}</strong> 分</dd>` : ""}
      <dt>风味</dt><dd>${esc(b.flavor)}</dd>
      <dt>品种群</dt><dd>${esc(b.group)}</dd>
      ${b.altitude ? `<dt>适宜海拔</dt><dd>${esc(b.altitude)}</dd>` : ""}
      ${b.rust ? `<dt>抗锈病</dt><dd>${esc(b.rust)}</dd>` : ""}
      ${b.yield ? `<dt>产量潜力</dt><dd>${esc(b.yield)}</dd>` : ""}
      ${b.supplier ? `<dt>生豆供应商</dt><dd>${esc(b.supplier)}</dd>` : ""}
      ${b.note ? `<dt>备注</dt><dd>${esc(b.note)}</dd>` : ""}
    </dl>
  </div>
  ${st ? `<div class="card"><h3>处理站：${esc(st.name)} ${tag(st.grade)}</h3>
    <dl class="detail-list">
      <dt>位置</dt><dd>${esc(st.location)}${st.altitude !== "—" ? " · 海拔 " + esc(st.altitude) : ""}</dd>
      <dt>类型</dt><dd>${esc(st.type)}</dd>
      <dt>处理能力</dt><dd>${esc(st.capacity)}</dd>
      <dt>负责人 / 归属</dt><dd>${esc(st.owner)}</dd>
      <dt>备注</dt><dd>${esc(st.note)}</dd>
    </dl></div>` : ""}
  ${buyers.length ? `<div class="card"><h3>下游买家</h3>
    ${buyers.map(r => `<div style="margin-bottom:14px"><strong>${esc(r.name)}</strong> ${tag(r.grade)}
      <div style="font-size:13px;color:var(--muted)">${esc(r.type)} · 采购来源：${r.sourcing.map(esc).join("、")}</div>
      <div style="font-size:13px">${esc(r.scale)}</div>
      <div style="font-size:13px;color:var(--muted)">${esc(r.assets)}</div></div>`).join("")}</div>` : ""}
  ${prods.length ? `<div class="card"><h3>产出的商品</h3>
    <table><tr><th>商品</th><th>品牌</th><th>形态</th><th>价格</th><th>时间</th></tr>
    ${prods.map(p => `<tr><td>${esc(p.name)}</td><td>${esc(p.brand)}</td><td>${esc(p.form)}</td><td>${esc(p.price)}</td><td>${esc(p.date)}</td></tr>`).join("")}</table></div>` : ""}
  ${related.length ? `<div class="card"><h3>相关公开记录</h3>
    ${related.map(d => `<div style="margin-bottom:10px;font-size:13px"><span style="color:var(--muted)">${esc(d.date)}</span> ${ttag(d.type)} ${esc(d.subject)}
      ${d.amount && d.amount !== "—" ? ` · <strong>${esc(d.amount)}</strong>` : ""}
      <div style="font-size:12px"><a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.source)}</a> ${tag(d.grade)}</div></div>`).join("")}</div>` : ""}`;
}

/* ---------- 品牌档案 ---------- */
function roasters() {
  return `
  <div class="pagehead"><h1>品牌档案</h1><p>每个烘焙商 / 连锁品牌的采购来源、产区布局、买了哪些豆、产了哪些商品。</p></div>
  ${DB.roasters.map(r => {
    const buys = (r.buys || []).map(beanById).filter(Boolean);
    const prods = (r.products || []).map(productById).filter(Boolean);
    return `<div class="card">
      <h3>${esc(r.name)} ${tag(r.grade)} <span class="tag grade">${esc(r.type)}</span></h3>
      <dl class="detail-list">
        <dt>采购来源</dt><dd>${r.sourcing.map(esc).join("、")}</dd>
        <dt>规模</dt><dd>${esc(r.scale)}</dd>
        <dt>产区资产</dt><dd>${esc(r.assets)}</dd>
        ${r.note ? `<dt>备注</dt><dd>${esc(r.note)}</dd>` : ""}
      </dl>
      ${buys.length ? `<div style="margin-top:10px"><strong style="font-size:13px">有公开记录的采购豆</strong><div style="margin-top:6px">${buys.map(b => `<a href="#" class="tag type" data-bean="${b.id}">${esc(b.name)}</a>`).join(" ")}</div></div>` : ""}
      ${prods.length ? `<div style="margin-top:8px"><strong style="font-size:13px">相关商品</strong><div style="margin-top:6px;font-size:13px">${prods.map(p => `${esc(p.name)}（${esc(p.price)}）`).join("；")}</div></div>` : ""}
    </div>`;
  }).join("")}`;
}

/* ---------- 在售商品 ---------- */
function shopRows() {
  let list = DB.shopItems.slice();
  if (state.shopOrigin) list = list.filter(x => (x.origin || "未标注") === state.shopOrigin);
  if (state.shopCat) list = list.filter(x => x.cat === state.shopCat);
  // 默认按每 500g 单价升序，贵的在后
  return list.sort((a, b) => (a.per500 || 1e9) - (b.per500 || 1e9));
}

function shop() {
  const origins = [...new Set(DB.shopItems.map(x => x.origin || "未标注"))];
  const cats = [...new Set(DB.shopItems.map(x => x.cat))];
  const list = shopRows();
  return `
  <div class="pagehead"><h1>在售商品</h1><p>烘焙商公开商城在售的豆子，价格与规格取自其官网公示，按每 500g 折算便于横向比较。</p></div>
  <div class="notice"><strong>数据边界</strong>：淘宝、天猫、京东、拼多多、抖音等电商平台的商品页为动态渲染且需登录，无法抓取，本站只收录<strong>有独立商城的品牌</strong>。当前 ${DB.shopItems.length} 款来自前街咖啡官网公示价；电商平台实际成交价通常低于官网参考价。挂耳按净含量折算，含滤袋重量，可比性弱于咖啡豆。</div>
  <div class="toolbar">
    <select id="shopOrigin"><option value="">全部产地</option>${origins.map(o => `<option ${state.shopOrigin === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>
    <select id="shopCat"><option value="">全部类型</option>${cats.map(c => `<option ${state.shopCat === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
    <span class="count" id="shopcount">${list.length} / ${DB.shopItems.length} 款</span>
  </div>
  <div id="shophost">${shopTable(list)}</div>`;
}

function shopTable(list) {
  list = list || shopRows();
  return `<div class="tablewrap cardwrap"><table class="card-table">
    <thead><tr><th>商品</th><th>产地 / 品种</th><th>处理法</th><th>烘焙</th><th>规格</th><th>价格</th><th>元/500g</th><th>链接</th></tr></thead>
    <tbody>
    ${list.map(x => `
      <tr>
        <td data-label="商品"><strong>${esc(x.name)}</strong><div style="font-size:11px;color:var(--muted)">${esc(x.brand)} · ${esc(x.cat)}</div></td>
        <td data-label="产地 / 品种">${esc(x.origin || (x.cat === "意式拼配" ? "拼配（多产区）" : "未标注"))}${x.variety ? `<div style="font-size:11px;color:var(--muted)">${esc(x.variety)}</div>` : ""}</td>
        <td data-label="处理法">${x.process ? esc(x.process) : "—"}</td>
        <td data-label="烘焙">${x.roast ? esc(x.roast) : "—"}</td>
        <td data-label="规格">${esc(x.spec)}</td>
        <td data-label="价格" class="num"><strong>${x.price}</strong> 元</td>
        <td data-label="元/500g" class="num"><strong>${x.per500 != null ? x.per500 : "—"}</strong></td>
        <td data-label="链接"><a href="${esc(x.url)}" target="_blank" rel="noopener">官网</a></td>
      </tr>`).join("") || `<tr><td colspan="8" class="empty" data-label="">没有匹配的商品</td></tr>`}
    </tbody>
  </table></div>`;
}

/* ---------- 交易记录 ---------- */
function deals() {
  const types = [...new Set(DB.deals.map(d => d.type))];
  let list = DB.deals.slice().sort((a, b) => b.date.localeCompare(a.date));
  if (state.dealType) list = list.filter(d => d.type === state.dealType);
  return `
  <div class="pagehead"><h1>交易记录</h1><p>拍卖、直采协议、建厂、签约、政府发布。每条附来源链接。</p></div>
  <div class="toolbar">
    <select id="dealType"><option value="">全部类型</option>${types.map(t => `<option ${state.dealType === t ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>
    <span class="count">${list.length} 条公开记录</span>
  </div>
  <div class="card"><div class="timeline">
    ${list.map(d => `<div class="tl-item">
      <div class="tl-date">${esc(d.date)} ${ttag(d.type)} ${tag(d.grade)}</div>
      <div class="tl-title">${esc(d.subject)}</div>
      <div class="tl-body">${esc(d.from)} → ${esc(d.to)}${d.amount && d.amount !== "—" ? ` · <strong>${esc(d.amount)}</strong>` : ""}${d.volume ? ` · ${esc(d.volume)}` : ""}</div>
      ${d.note ? `<div class="tl-body" style="color:var(--muted)">${esc(d.note)}</div>` : ""}
      <div class="tl-meta"><a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.source)}</a></div>
    </div>`).join("")}
  </div></div>`;
}

/* ---------- 来源 ---------- */
function sources() {
  return `
  <div class="pagehead"><h1>来源与边界</h1><p>每条数据的出处与可靠性分级。</p></div>
  <div class="card">
    <h3>这个网站不做什么</h3>
    <ul style="font-size:13px;line-height:1.9">
      <li><strong>不推测交易关系</strong>。没有公开来源的「某庄园卖给某品牌」，一律标「去向未公开」。</li>
      <li><strong>不覆盖全部豆子</strong>。全球阿拉比卡有数百个产区、上千个庄园，绝大多数没有公开销售记录。</li>
      <li><strong>不保证价格时效</strong>。生豆价取 2026 年 7 月云南官方监测月报；零售价取 2026 年电商公开页，随促销波动。</li>
      <li><strong>C 级数据的单位待核</strong>。1688 平台商家标价未标明每公斤或每 500g，引用前必须自行核实。</li>
    </ul>
  </div>
  <div class="card">
    <h3>可靠性分级</h3>
    <table><tr><th>等级</th><th>含义</th></tr>
    ${Object.entries(DB.meta.grades).map(([k, v]) => `<tr><td>${tag(k)}</td><td>${esc(v)}</td></tr>`).join("")}</table>
  </div>
  <div class="card">
    <h3>全部来源（${DB.sources.length} 个）</h3>
    <ul class="src-list">
    ${DB.sources.map(s => `<li>${tag(s.grade)} <strong>${esc(s.name)}</strong>
      ${s.url ? `<br><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url)}</a>` : ""}
      <div class="used">用于：${esc(s.used)}</div></li>`).join("")}
    </ul>
  </div>
  <div class="footer">配套文档：《阿拉比卡全书》（同目录上级，含品种谱系、产区、分级、处理链、价格结构分析）。<br>数据更新：${DB.meta.updated}。本地静态页面，无后端、不联网、不收集任何信息。</div>`;
}

/* ---------- 事件 ---------- */
function bind() {
  const q = $("#q");
  if (q) {
    let composing = false;
    // 只更新表格与计数，输入框本身不重建，中文输入法的组词过程不会被打断
    const apply = () => {
      state.q = q.value;
      const host = $("#tablehost");
      if (host) host.innerHTML = beanTable();
      const c = $("#count");
      if (c) c.textContent = beanRows().length + " / " + DB.beans.length + " 款";
    };
    q.addEventListener("compositionstart", () => { composing = true; });
    q.addEventListener("compositionend", () => { composing = false; apply(); });
    q.addEventListener("input", () => { if (!composing) apply(); });

    const g = $("#group");
    if (g) g.onchange = () => { state.group = g.value; apply(); };
    const s = $("#sort");
    if (s) s.onchange = () => { state.sort = s.value; apply(); };
    const t = $("#tracked");
    if (t) t.onchange = () => { state.onlyTracked = t.checked; apply(); };
  }
  const tb = $("#traceBean");
  if (tb) tb.onchange = () => { state.traceBean = tb.value; switchView(); };
  const dt = $("#dealType");
  if (dt) dt.onchange = () => { state.dealType = dt.value; switchView(); };

  const so = $("#shopOrigin");
  const sc = $("#shopCat");
  if (so || sc) {
    const applyShop = () => {
      const host = $("#shophost");
      if (host) host.innerHTML = shopTable();
      const c = $("#shopcount");
      if (c) c.textContent = shopRows().length + " / " + DB.shopItems.length + " 款";
    };
    if (so) so.onchange = () => { state.shopOrigin = so.value; applyShop(); };
    if (sc) sc.onchange = () => { state.shopCat = sc.value; applyShop(); };
  }
}

/* 事件委托：内容重绘后无需重新绑定，卡片和链接都能点击 */
$("#nav").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-v]");
  if (b) go(b.dataset.v);
});
$("#view").addEventListener("click", (e) => {
  const beanEl = e.target.closest("[data-bean]");
  if (beanEl) {
    e.preventDefault();
    state.traceBean = beanEl.dataset.bean;
    if (state.view === "trace") switchView();
    else go("trace");
    return;
  }
  const gotoEl = e.target.closest("[data-goto]");
  if (gotoEl) { e.preventDefault(); go(gotoEl.dataset.goto); }
});

/* 手机返回键：hash 变化时跟着切视图，而不是直接退出页面 */
window.addEventListener("hashchange", () => {
  const v = (location.hash || "").replace("#", "") || "overview";
  if (!VIEWS.some(x => x[0] === v) || v === state.view) return;
  state.view = v;
  switchView();
});

render();
