/* Practice copy of the ROADS screens used in this demo.
   Simplified, drawn in HTML from the course lessons. Sample data only. Not connected to ROADS.
   The engine (app.js) listens to events and can block a default action with ROADS.before. */
(function () {
  const R = (window.ROADS = {});
  const CONTACTS = {
    "": "",
    "J. Reid (you)": "306-555-0142",
    "Priya Nair (night)": "306-555-0177",
    "Tom Kaye (evening)": "306-555-0163",
  };
  const ITEMS = { Crew: ["CRW1 (EA)", "CRW1 (IA)", "CRW2 (SA)", "CRW3 (MU)"], IMT: [], Overhead: [] };
  const SIZE = { "CRW1 (EA)": 20, "CRW1 (IA)": 5, "CRW2 (SA)": 20, "CRW3 (MU)": 20 };
  const LOCS = ["Prince Albert", "La Ronge", "Meadow Lake", "Saskatoon"];
  const DATES = ["Jul 14", "Jul 15", "Jul 16", "Jul 17"];
  R.CONTACTS = CONTACTS;

  let root, S, listeners = [];
  R.before = null;

  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const flagSvg = '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3 1h1.5v14H3zM5 2h8l-2 3.2L13 8.5H5z"/></svg>';
  const bellSvg = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 22a2.5 2.5 0 0 0 2.4-2h-4.8A2.5 2.5 0 0 0 12 22Zm7-6V11a7 7 0 0 0-5.5-6.8V3a1.5 1.5 0 0 0-3 0v1.2A7 7 0 0 0 5 11v5l-2 2v1h18v-1Z"/></svg>';
  const trashSvg = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 3h6l1 2h4v2H4V5h4Zm-3 6h12l-1 12H7Z"/></svg>';

  R.newRow = () => ({ sub: "", item: "", qty: "", size: "", loc: "", date: "", dur: 14 });
  R.newRequest = () => ({ id: null, agNo: "", type: "", by: S.user, byPhone: S.phone, p: "", s: "", rows: [R.newRow()], special: "", status: "New", next: "", created: "" });

  R.mount = function (el) {
    root = el;
    root.addEventListener("click", onClick);
    root.addEventListener("change", onChange);
    root.addEventListener("input", onInput);
  };
  R.on = (fn) => (listeners.push(fn), () => (listeners = listeners.filter((f) => f !== fn)));
  const emit = (e) => listeners.slice().forEach((f) => f(e));
  R.state = () => S;
  R.reset = function (preset) {
    S = Object.assign(
      { agency: "SK", user: "J. Reid", phone: "306-555-0142", now: { day: 1, date: "Jul 14", time: "06:40" }, toggle: "receiving", view: "home",
        cur: null, order: null, lend: null, requests: [], lendReqs: [], orders: [], nextRR: 119, changeChips: [], ribbon: "" },
      preset || {}
    );
    R.go("home");
  };
  R.q = (sel) => root && root.querySelector(sel);
  R.body = () => R.q(".r-body");

  /* ---------- rendering ---------- */
  function top(title, small) {
    return `<div class="r-top"><div class="ttl">${title}${small ? `<small>${small}</small>` : ""}</div>
      <span class="pill">English</span><span class="pill">Acting as <b>${S.agency}</b> Duty Officer</span>
      <span class="r-bell" aria-label="Notifications">${bellSvg}</span><span class="r-user"><i>JR</i>${esc(S.user)}</span></div>`;
  }
  const st = (s) => `<span class="st ${s}">${s === "New" ? "Draft" : s}</span>`;
  function arb(next) {
    if (!next) return "—";
    if (next === S.agency) return `<span class="flag" data-flag>${flagSvg}${next}</span>`;
    return esc(next);
  }
  R.renderHome = function (state) {
    const s = state || S;
    const rec = s.toggle === "receiving";
    const reqRows = rec
      ? s.requests.map((r) => `<tr class="click" data-act="open" data-id="${r.id}"><td><button class="r-link" data-act="open" data-id="${r.id}">${r.id}</button></td><td>${esc(r.agNo)}</td><td>${r.type ? "P" : "—"}</td><td>${esc(r.created)}</td><td data-col="arb">${arb(r.next)}</td><td>${st(r.status)}</td></tr>`).join("")
      : s.lendReqs.map((r) => `<tr class="click" data-act="openLend" data-id="${r.id}"><td><button class="r-link" data-act="openLend" data-id="${r.id}">${r.id}</button></td><td>${r.from}</td><td>P</td><td>${esc(r.created)}</td><td data-col="arb">${arb(r.next)}</td><td>${st(r.status)}</td></tr>`).join("");
    const ords = s.orders.filter((o) => (rec ? o.recv === s.agency : o.lender === s.agency));
    const ordRows = ords.map((o) => `<tr class="click" data-act="openOrder" data-id="${o.id}"><td><button class="r-link" data-act="openOrder" data-id="${o.id}">${o.id}</button></td><td>P</td><td>${o.lender}</td><td>${o.mob}</td><td data-col="arb">${arb(o.next)}</td><td>${st(o.status)}</td></tr>`).join("");
    return `<div class="roads">${top("Home")}
      <div class="r-body">
        <section class="r-sec" id="secReq"><h3>Requests
          <span class="r-hdr-actions"><span class="r-toggle" role="group" aria-label="Receiving or lending">
            <button data-act="toggle" data-v="receiving" aria-pressed="${rec}">Receiving</button><button data-act="toggle" data-v="lending" aria-pressed="${!rec}">Lending</button></span>
            <button class="rb solid" data-act="new">New Request</button><span class="r-va">View All <i>›</i></span></span></h3>
          <table class="r-tbl"><thead><tr><th>CIFFC#</th><th>${rec ? "Agency #" : "Requesting Agency"}</th><th>Type</th><th>Created</th><th data-col="arbh">Action Required By</th><th>Status</th></tr></thead>
          <tbody>${reqRows || `<tr><td colspan="6" class="r-empty">No requests to show.</td></tr>`}</tbody></table></section>
        <section class="r-sec" id="secOrd"><h3>Orders<span class="r-va" style="margin-left:auto">View All <i>›</i></span></h3>
          <table class="r-tbl"><thead><tr><th>CIFFC#</th><th>Type</th><th>Lending Agency</th><th>Mobilization Date</th><th>Action Required By</th><th>Status</th></tr></thead>
          <tbody>${ordRows || `<tr><td colspan="6" class="r-empty">No orders to show.</td></tr>`}</tbody></table></section>
      </div>${ribbon()}</div>`;
  };
  const ribbon = () => `<div class="practice-ribbon">Practice copy · Sample data${S.ribbon ? " · " + S.ribbon : ""}</div>`;

  function sel(k, opts, val, extra = "", row) {
    return `<select class="r-sel" data-k="${k}" ${row != null ? `data-row="${row}"` : ""} ${extra}>${opts.map((o) => `<option value="${esc(o)}" ${o === val ? "selected" : ""}>${o === "" ? "Select…" : esc(o)}</option>`).join("")}</select>`;
  }
  function inp(k, val, extra = "", row) {
    return `<input class="r-in" data-k="${k}" ${row != null ? `data-row="${row}"` : ""} value="${esc(val)}" ${extra}>`;
  }
  const ro = (val, k) => `<input class="r-in r-ro" readonly tabindex="-1" value="${esc(val)}" ${k ? `data-ro="${k}"` : ""}>`;
  const f = (label, req, html, cls = "") => `<div class="r-f ${cls}"><label>${label}${req ? " <em>*</em>" : ""}</label>${html}</div>`;

  function rowHTML(r, i, edit) {
    if (!edit) {
      return `<tr data-rowi="${i}"><td>${ro("Personnel")}</td><td>${ro(r.sub, "sub")}</td><td>${ro(r.item, "item")}</td><td>${ro(r.qty, "qty")}</td><td>${ro(r.size, "size")}</td><td>${ro(r.loc, "loc")}</td><td>${ro(r.date, "date")}</td><td>${ro(r.dur, "dur")}</td><td></td></tr>`;
    }
    const items = r.sub === "Crew" ? ["", ...ITEMS.Crew] : r.sub ? ["", "Not used in this practice"] : [""];
    return `<tr data-rowi="${i}"><td>${ro("Personnel")}</td>
      <td>${sel("sub", ["", "Crew", "IMT", "Overhead"], r.sub, 'aria-label="Sub-category"', i)}</td>
      <td>${sel("item", items, r.item, 'aria-label="Item"', i)}</td>
      <td>${inp("qty", r.qty, 'inputmode="numeric" aria-label="Quantity"', i)}</td>
      <td>${inp("size", r.size, 'inputmode="numeric" aria-label="Crew or IMT size"', i)}</td>
      <td>${sel("loc", ["", ...LOCS], r.loc, 'aria-label="Location"', i)}</td>
      <td>${sel("date", ["", ...DATES], r.date, 'aria-label="Arrival date"', i)}</td>
      <td>${inp("dur", r.dur, 'inputmode="numeric" aria-label="Estimated duration in days"', i)}</td>
      <td><button class="r-trash" data-act="rmRow" data-row="${i}" aria-label="Remove row">${trashSvg}</button></td></tr>`;
  }

  R.renderForm = function () {
    const c = S.cur, edit = c.status === "New" || c.status === "Draft";
    const title = c.id ? `Request ${c.id}` : "New Request";
    const cs = Object.keys(CONTACTS);
    const common = edit
      ? `<section class="r-sec" id="secDetails"><h3>Request Details</h3><div class="r-grid">
          ${f("Requesting Agency #", 1, inp("agNo", c.agNo, 'placeholder="Your own reference"'))}
          ${f("Request Type", 1, sel("type", ["", "Aircraft", "Equipment", "Personnel", "Services"], c.type))}
          ${f("CIFFC RR#", 0, ro(c.id || ""))}${f("Rev #", 0, ro(c.id ? "0" : ""))}</div></section>
        <section class="r-sec" id="secContact"><h3>Agency Contact</h3><div class="r-grid">
          ${f("Requested By", 1, ro(c.by))}${f("Contact Number", 1, inp("byPhone", c.byPhone))}<div></div><div></div>
          ${f("Primary Contact Name", 0, sel("p", cs, c.p))}${f("Primary Contact Phone", 0, ro(CONTACTS[c.p] || "", "pPhone"))}
          ${f("Secondary Contact Name", 0, sel("s", cs, c.s))}${f("Secondary Contact Phone", 0, ro(CONTACTS[c.s] || "", "sPhone"))}</div></section>`
      : `<section class="r-sec" id="secDetails"><h3>Request Details</h3><div class="r-grid">
          ${f("Requesting Agency #", 1, ro(c.agNo))}${f("Request Type", 1, ro(c.type))}${f("CIFFC RR#", 0, ro(c.id))}${f("Rev #", 0, ro(c.rev || 0))}</div></section>
        <section class="r-sec" id="secContact"><h3>Agency Contact</h3><div class="r-grid">
          ${f("Requested By", 1, ro(c.by))}${f("Contact Number", 1, ro(c.byPhone))}<div></div><div></div>
          ${f("Primary Contact Name", 0, ro(c.p))}${f("Primary Contact Phone", 0, ro(CONTACTS[c.p] || ""))}
          ${f("Secondary Contact Name", 0, ro(c.s))}${f("Secondary Contact Phone", 0, ro(CONTACTS[c.s] || ""))}</div></section>`;
    const res = c.type === "Personnel"
      ? `<section class="r-sec" id="secRes"><h3><span class="chev">▾</span> Resources Requested</h3>
          <table class="r-tbl ${edit ? "edit" : ""}"><thead><tr><th style="width:96px">Category</th><th>Sub-category <em style="color:var(--r-red);font-style:normal">*</em></th><th style="width:150px">Item *</th><th style="width:84px">Quantity *</th><th style="width:96px">Crew/IMT Size *</th><th style="width:150px">Location *</th><th style="width:116px">Arrival Date *</th><th style="width:104px">Est. Duration (days) *</th><th style="width:36px"></th></tr></thead>
          <tbody>${c.rows.map((r, i) => rowHTML(r, i, edit)).join("")}</tbody></table>
          ${edit ? `<button class="r-add" data-act="addRow"><i>+</i>Add New Row</button>` : ""}
          <div class="r-f" style="margin-top:12px">${"<label>Special Instructions</label>"}${edit ? `<textarea class="r-ta" data-k="special">${esc(c.special)}</textarea>` : `<textarea class="r-ta r-ro" readonly tabindex="-1">${esc(c.special)}</textarea>`}</div>
        </section>`
      : `<section class="r-sec" id="secRes"><h3><span class="chev">▾</span> Resources Requested</h3><div class="r-empty">Choose a request type to add resources.</div></section>`;
    const acts = edit
      ? `<div class="r-err" id="rErr">Fill in the fields marked with *.</div><div class="r-actions" id="formActs"><button class="rb solid" data-act="submit">Submit</button><button class="rb line" data-act="save">Save</button><button class="rb line" data-act="exit">Exit</button></div>`
      : `<div class="r-actions" id="formActs"><button class="rb solid" data-act="change">Change Request</button><button class="rb line" data-act="cancel">Cancel Request</button><button class="rb line" data-act="exit">Exit</button></div>`;
    return `<div class="roads">${top(title, edit ? (c.id ? "Draft" : "") : st(c.status))}
      <div class="r-body"><button class="r-back" data-act="exit"><i>‹</i>Back</button>${common}${res}${acts}</div>${ribbon()}</div>`;
  };

  R.renderOrder = function () {
    const o = S.order, all = o.res.every((r) => r.arr);
    const rows = o.res.map((r, i) => `<tr data-rowi="${i}"><td><span class="r-tri">▸</span>${r.nid}</td><td>${esc(r.res)}</td><td>${r.size}</td><td>${esc(r.travel)}</td><td>${r.mob}</td>
      <td><input type="checkbox" class="r-chk" data-k="arr" data-row="${i}" ${r.arr ? "checked" : ""} ${o.status === "Arrived" ? "disabled" : ""} aria-label="Arrived: ${esc(r.res)}"></td>
      <td style="width:130px">${o.status === "Arrived" ? esc(r.date) : sel("adate", ["", ...DATES], r.date, 'aria-label="Arrival date"', i)}</td></tr>`).join("");
    return `<div class="roads">${top(`Order ${o.id}`, st(o.status))}
      <div class="r-body"><button class="r-back" data-act="orderExit"><i>‹</i>Back</button>
        <section class="r-sec" id="secOrdDet"><h3>Order Details</h3><div class="r-kv">
          <div><span>CIFFC#</span><b>${o.id}</b></div><div><span>Request</span><b>${o.rr}</b></div><div><span>Lending Agency</span><b>${o.lender}</b></div><div><span>Receiving Agency</span><b>${o.recv}</b></div>
          <div><span>Resource</span><b>${esc(o.item)}</b></div><div><span>Mobilization Date</span><b>${o.mob}</b></div><div><span>Action Required By</span><b>${arb(o.next)}</b></div><div><span>Status</span><b>${st(o.status)}</b></div></div></section>
        <section class="r-sec" id="secArr"><h3>Arrival Confirmation<span style="margin-left:auto"><button class="rb solid" data-act="arriveAll" ${o.status === "Arrived" ? "disabled" : ""}>Arrive All</button></span></h3>
          <table class="r-tbl"><thead><tr><th>National ID</th><th>Resource</th><th>Crew/IMT Size</th><th>Travel Plan</th><th>Mobilization Date</th><th>Arr.</th><th>Date</th></tr></thead><tbody>${rows}</tbody></table>
          <div class="r-f" style="margin-top:12px"><label>Comments</label><textarea class="r-ta" data-k="ocomments" ${o.status === "Arrived" ? "disabled" : ""}>${esc(o.comments)}</textarea></div>
        </section>
        <div class="r-actions" id="ordActs"><button class="rb solid" data-act="orderSubmit" ${all && o.status !== "Arrived" ? "" : "disabled"}>Submit</button><button class="rb line" data-act="orderSave" ${o.status === "Arrived" ? "disabled" : ""}>Save</button><button class="rb line" data-act="orderExit">Exit</button></div>
      </div>${ribbon()}</div>`;
  };

  R.renderLend = function () {
    const l = S.lend, done = l.status !== "Shopping";
    const rows = l.rows.map((r, i) => `<tr data-rowi="${i}"><td>${r.item}</td><td>${r.qty}</td><td>${r.size}</td><td>${l.loc}</td><td>${l.date}</td><td>${l.dur}</td>
      <td style="width:130px">${done ? esc(r.avail) : inp("avail", r.avail, `inputmode="numeric" aria-label="Quantity available, ${r.item}"`, i)}</td></tr>`).join("");
    return `<div class="roads">${top(`Request ${l.id}`, "Availability request")}
      <div class="r-body"><button class="r-back" data-act="exit"><i>‹</i>Back</button>
        <section class="r-sec" id="secLendDet"><h3>Request Details</h3><div class="r-kv">
          <div><span>CIFFC#</span><b>${l.id}</b></div><div><span>Requesting Agency</span><b>${l.from}</b></div><div><span>Request Type</span><b>Personnel</b></div><div><span>Status</span><b>${st(l.status)}</b></div></div></section>
        <section class="r-sec" id="secLendRes"><h3><span class="chev">▾</span> Resources Requested</h3>
          <table class="r-tbl edit"><thead><tr><th>Item</th><th>Quantity</th><th>Crew/IMT Size</th><th>Location</th><th>Arrival Date</th><th>Est. Duration</th><th>Quantity Available</th></tr></thead><tbody>${rows}</tbody></table>
          ${done ? "" : `<button class="r-add" data-act="lendAddRow"><i>+</i>Add New Row</button>`}
          <div class="r-f" style="margin-top:12px"><label>Comments</label><textarea class="r-ta" data-k="lcomments" ${done ? "disabled" : ""}>${esc(l.comments)}</textarea></div></section>
        <div class="r-actions" id="lendActs"><button class="rb solid" data-act="lendSubmit" ${done ? "disabled" : ""}>Submit</button><button class="rb line" data-act="unable" ${done ? "disabled" : ""}>Unable to Fill</button><button class="rb line" data-act="exit">Exit</button></div>
      </div>${ribbon()}</div>`;
  };

  R.render = function () {
    if (!root) return;
    const v = S.view;
    root.innerHTML = v === "home" ? R.renderHome() : v === "form" ? R.renderForm() : v === "order" ? R.renderOrder() : R.renderLend();
    root.insertAdjacentHTML("beforeend", `<div class="r-toast" id="rToast" role="status"></div><div class="r-tip" id="rTip" role="tooltip"></div>`);
    emit({ t: "render", view: v });
  };
  R.go = function (view, arg) {
    S.view = view;
    if (view === "form" && arg) S.cur = arg;
    if (view === "order" && arg) S.order = arg;
    if (view === "lend" && arg) S.lend = arg;
    R.render();
  };

  /* ---------- feedback inside the screen ---------- */
  let toastT;
  R.toast = function (msg, kind) {
    const t = R.q("#rToast");
    if (!t) return;
    t.className = "r-toast " + (kind || "");
    t.innerHTML = (kind === "info" ? "ⓘ " : "✓ ") + esc(msg);
    requestAnimationFrame(() => t.classList.add("on"));
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("on"), 3200);
  };
  let tipT;
  R.tip = function (target, msg) {
    const t = R.q("#rTip");
    if (!t || !target) return;
    const rr = root.getBoundingClientRect(), tr = target.getBoundingClientRect(), sc = rr.width / root.offsetWidth || 1;
    t.textContent = msg;
    t.style.left = Math.min((tr.left - rr.left) / sc, root.offsetWidth - 360) + "px";
    t.style.top = (tr.bottom - rr.top) / sc + 6 + "px";
    t.classList.add("on");
    clearTimeout(tipT);
    tipT = setTimeout(() => t.classList.remove("on"), 2600);
  };
  R.modal = function (html) {
    R.closeModal();
    const m = document.createElement("div");
    m.className = "r-modal-bg";
    m.innerHTML = `<div class="r-modal" role="dialog" aria-modal="true">${html}</div>`;
    root.appendChild(m);
    const fcs = m.querySelector("textarea, button");
    fcs && setTimeout(() => fcs.focus(), 30);
    return m;
  };
  R.closeModal = () => root && root.querySelectorAll(".r-modal-bg").forEach((m) => m.remove());

  /* ---------- default actions ---------- */
  function validate() {
    const c = S.cur, miss = [];
    root.querySelectorAll(".err").forEach((e) => e.classList.remove("err"));
    const mark = (k, row) => { miss.push(k); const el = R.q(row != null ? `[data-k="${k}"][data-row="${row}"]` : `[data-k="${k}"]`); el && el.classList.add("err"); };
    if (!c.agNo.trim()) mark("agNo");
    if (!c.type) mark("type");
    if (!String(c.byPhone).trim()) mark("byPhone");
    if (c.type === "Personnel") c.rows.forEach((r, i) => {
      ["sub", "item", "loc", "date"].forEach((k) => !r[k] && mark(k, i));
      ["qty", "size", "dur"].forEach((k) => !(+r[k] > 0) && mark(k, i));
    });
    const e = R.q("#rErr");
    e && e.classList.toggle("on", miss.length > 0);
    return miss;
  }
  R.validate = validate;
  R.ensureId = function () {
    const c = S.cur;
    if (!c.id) { c.id = "RR-" + String(S.nextRR++).padStart(3, "0"); c.created = S.now.date + " " + S.now.time; S.requests.unshift(c); }
  };
  const A = (R.actions = {
    toggle(e) { S.toggle = e.v; R.render(); },
    new() { R.go("form", R.newRequest()); },
    open(e) { const r = S.requests.find((x) => x.id === e.id); r && R.go("form", r); },
    openLend(e) { const r = S.lendReqs.find((x) => x.id === e.id); r && R.go("lend", r); },
    openOrder(e) { const o = S.orders.find((x) => x.id === e.id); o && R.go("order", o); },
    exit() { R.closeModal(); R.go("home"); },
    addRow() { S.cur.rows.push(R.newRow()); R.render(); },
    rmRow(e) { if (S.cur.rows.length > 1) { S.cur.rows.splice(e.row, 1); R.render(); } },
    save() {
      R.ensureId(); S.cur.status = "Draft";
      const t = R.q(".r-top .ttl"); if (t) t.innerHTML = `Request ${S.cur.id}<small>Draft</small>`;
      root.querySelectorAll('.r-ro').forEach((x) => { if (x.closest(".r-f")?.querySelector("label")?.textContent.startsWith("CIFFC RR#")) x.value = S.cur.id; });
      R.toast(`Draft saved as ${S.cur.id}. Only your agency can see it.`);
    },
    submit() {
      if (validate().length) return { invalid: true };
      R.ensureId(); const c = S.cur;
      c.status = "Submitted"; c.next = "CIFFC";
      R.modal(`<div class="r-success"><div class="ok">✓</div><div><h4>Submission successful</h4><p>Your request number is <b>${c.id}</b>. CIFFC will review it next.</p></div></div>
        <div class="r-actions"><button class="rb solid" data-act="successOk">OK</button></div>`);
    },
    successOk() { R.closeModal(); R.go("home"); },
    change() {
      const chips = (S.changeChips || []).map((c) => `<button class="r-chip" data-act="chip" data-v="${esc(c)}">${esc(c)}</button>`).join("");
      R.modal(`<h4>Change requested</h4><p>Describe the change. CIFFC updates the request.</p>${chips ? `<div class="chips">${chips}</div>` : ""}
        <textarea class="r-ta" id="chgText" style="height:84px" aria-label="Describe the change"></textarea>
        <div class="r-actions" style="margin-top:12px"><button class="rb solid" data-act="changeSend">Submit</button><button class="rb line" data-act="closeModal">Close</button></div>`);
    },
    chip(e) { const t = R.q("#chgText"); if (t) { t.value = e.v; t.focus(); } },
    changeSend() {
      const t = R.q("#chgText"), v = t ? t.value.trim() : "";
      if (!v) { R.tip(t, "Describe the change first."); return { invalid: true }; }
      S.cur.changeReq = v; S.cur.rev = (S.cur.rev || 0) + 1; R.closeModal(); R.toast("Change request sent to CIFFC.");
      return { text: v };
    },
    closeModal() { R.closeModal(); },
    cancel() {
      R.modal(`<h4>Cancel request ${S.cur.id}?</h4><p>Costs can still apply once orders have been issued.</p>
        <div class="r-actions"><button class="rb solid" data-act="cancelYes">Yes</button><button class="rb line" data-act="cancelNo">No</button></div>`);
    },
    cancelYes() { S.cur.status = "Cancelled"; S.cur.next = ""; R.closeModal(); R.go("home"); R.toast(`${S.cur.id} cancelled.`, "info"); },
    cancelNo() { R.closeModal(); },
    arriveAll() { S.order.res.forEach((r) => { r.arr = true; r.date = r.date || S.now.date; }); R.render(); },
    orderSave() { R.toast("Saved. Arrivals recorded. No notifications sent."); },
    orderSubmit() {
      const o = S.order; if (!o.res.every((r) => r.arr)) return { invalid: true };
      o.status = "Arrived"; o.next = ""; const rq = S.requests.find((r) => r.id === o.rr); if (rq) { rq.status = "Arrived"; rq.next = ""; }
      R.render(); R.toast("Arrival confirmation submitted.");
    },
    orderExit() { R.go("home"); },
    lendAddRow() { R.toast("Add New Row offers an alternative resource. You don't need one here.", "info"); },
    lendSubmit() {
      const l = S.lend; if (!l.rows.some((r) => r.avail !== "" && r.avail != null)) { R.tip(R.q('[data-k="avail"]'), "Enter how many you can offer."); return { invalid: true }; }
      l.status = "Offered"; l.next = "CIFFC"; R.render(); R.toast("Availability sent to CIFFC.");
    },
    unable() { R.toast("Unable to Fill tells CIFFC you can't offer anything. You have crews available here.", "info"); },
  });
  R.act = function (e) {
    if (R.before && R.before(e) === false) return;
    const fn = A[e.t];
    const res = fn ? fn(e) || {} : {};
    emit(Object.assign({}, e, res));
  };

  function onClick(ev) {
    const b = ev.target.closest("[data-act]");
    if (b && root.contains(b)) {
      if (b.disabled) return;
      ev.preventDefault();
      const e = { t: b.dataset.act, v: b.dataset.v, id: b.dataset.id, row: b.dataset.row != null ? +b.dataset.row : undefined, el: b };
      R.act(e);
      return;
    }
    const r = ev.target.closest(".r-ro");
    if (r && S.view === "form" && S.cur && !["New", "Draft"].includes(S.cur.status)) {
      R.tip(r, "You can't edit a submitted request. Use Change Request.");
      emit({ t: "greyClick", el: r });
    }
  }
  function setVal(k, v, row) {
    if (S.view === "form") {
      const c = S.cur;
      if (row != null) {
        const r = c.rows[row];
        r[k] = v;
        if (k === "sub") { r.item = ""; r.size = ""; const tr = R.q(`tr[data-rowi="${row}"]`); if (tr) { tr.outerHTML = rowHTML(r, row, true); } }
        if (k === "item") {
          r.size = SIZE[v] || "";
          const s = R.q(`[data-k="size"][data-row="${row}"]`);
          if (s) { s.value = r.size; s.classList.remove("flash"); void s.offsetWidth; s.classList.add("flash"); }
        }
      } else {
        c[k] = v;
        if (k === "type") R.render();
        if (k === "p" || k === "s") { const ph = R.q(`[data-ro="${k}Phone"]`); if (ph) ph.value = CONTACTS[v] || ""; }
      }
    } else if (S.view === "order") {
      const o = S.order;
      if (k === "arr") { o.res[row].arr = v; if (v && !o.res[row].date) o.res[row].date = S.now.date; if (!v) o.res[row].date = ""; R.render(); }
      else if (k === "adate") o.res[row].date = v;
      else if (k === "ocomments") o.comments = v;
    } else if (S.view === "lend") {
      if (k === "avail") S.lend.rows[row].avail = v;
      if (k === "lcomments") S.lend.comments = v;
    }
  }
  R.setVal = (k, v, row) => { setVal(k, v, row); emit({ t: "field", k, v, row }); };
  function onChange(ev) {
    const el = ev.target;
    if (!el.dataset || !el.dataset.k) return;
    const row = el.dataset.row != null ? +el.dataset.row : undefined;
    const v = el.type === "checkbox" ? el.checked : el.value;
    el.classList.remove("err");
    if (el.tagName === "SELECT" || el.type === "checkbox") { setVal(el.dataset.k, v, row); emit({ t: "field", k: el.dataset.k, v, row }); }
  }
  function onInput(ev) {
    const el = ev.target;
    if (!el.dataset || !el.dataset.k || el.tagName === "SELECT" || el.type === "checkbox") return;
    const row = el.dataset.row != null ? +el.dataset.row : undefined;
    el.classList.remove("err");
    setVal(el.dataset.k, el.value, row);
    emit({ t: "field", k: el.dataset.k, v: el.value, row });
  }
  R.SIZE = SIZE;
})();
