(() => {
  "use strict";

  const state = {
    data: null,
    chartMode: { v1: "index", v2: "index" },
    v2Sort: { key: "ai_quant_weight_pct", dir: "desc" },
    v1Sort: { key: "weight_pct", dir: "desc" },
    v2Search: "",
    v2Sector: "",
    v1Search: "",
    v1Sector: "",
  };

  const tooltip = document.getElementById("chart-tooltip");

  function esc(val) {
    return String(val ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function fmtPct(v, signed = false, digits = 2) {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return "n/a";
    const n = Number(v);
    const sign = signed && n > 0 ? "+" : "";
    return `${sign}${n.toFixed(digits)}%`;
  }

  function fmtNum(v, digits = 2, signed = false) {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return "n/a";
    const n = Number(v);
    const sign = signed && n > 0 ? "+" : "";
    return `${sign}${n.toFixed(digits)}`;
  }

  function fmtBps(v) {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return "n/a";
    const n = Number(v);
    return `${n > 0 ? "+" : ""}${n.toFixed(2)} bps`;
  }

  function toneClass(v) {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return "neu";
    if (Number(v) > 0) return "pos";
    if (Number(v) < 0) return "neg";
    return "neu";
  }

  function kpiCard(label, valueHtml, subText, cls = "neu") {
    return `<div class="kpi-card">
      <div class="kpi-label">${esc(label)}</div>
      <div class="kpi-value ${cls}">${valueHtml}</div>
      <div class="kpi-sub">${esc(subText)}</div>
    </div>`;
  }

  function statusBadge(status) {
    const labelMap = {
      ok: "OK",
      recovered: "Recovered",
      outage: "Outage",
      missing: "Missing",
      archived: "Archived",
      not_started: "—",
    };
    const cls = `badge badge-${status || "missing"}`;
    return `<span class="${cls}">${esc(labelMap[status] || status)}</span>`;
  }

  function renderChart(containerId, dates, seriesDefs, mode) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const width = 920;
    const height = 270;
    const padL = 62;
    const padR = 22;
    const padT = 30;
    const padB = 34;

    const values = [];
    seriesDefs.forEach((s) => {
      s.data.forEach((v) => {
        if (v !== null && v !== undefined && Number.isFinite(Number(v))) values.push(Number(v));
      });
    });

    if (!dates || dates.length === 0 || values.length === 0) {
      el.innerHTML = `<div class="card-sub">No chart data available yet.</div>`;
      return;
    }

    let ymin = Math.min(...values);
    let ymax = Math.max(...values);
    if (mode === "index") {
      ymin = Math.min(ymin, 100);
      ymax = Math.max(ymax, 100);
    } else if (mode === "ret") {
      ymin = Math.min(ymin, 0);
      ymax = Math.max(ymax, 0);
    } else if (mode === "dd") {
      ymax = 0;
      ymin = Math.min(ymin, -0.5);
    }
    const span = ymax - ymin;
    const pad = span < 1e-6 ? 1 : span * 0.1;
    ymin -= mode === "dd" ? pad : pad;
    ymax += mode === "dd" ? 0 : pad;

    const plotW = width - padL - padR;
    const plotH = height - padT - padB;
    const denom = Math.max(1, dates.length - 1);
    const xAt = (i) => padL + (i / denom) * plotW;
    const yAt = (v) => padT + (1 - (v - ymin) / (ymax - ymin)) * plotH;

    const formatTick = (v) => {
      if (mode === "index") return v.toFixed(1);
      return `${v > 0 ? "+" : ""}${v.toFixed(1)}%`;
    };

    const grid = [];
    for (let k = 0; k <= 4; k++) {
      const val = ymin + (k / 4) * (ymax - ymin);
      const y = yAt(val);
      grid.push(
        `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke="#1e293b" stroke-width="1"/>` +
          `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#64748b" font-size="11">${esc(formatTick(val))}</text>`
      );
    }

    // Reference baseline (100 for index, 0% for return)
    const refVal = mode === "index" ? 100 : 0;
    const refY = yAt(refVal);
    if (refY >= padT && refY <= height - padB) {
      grid.push(
        `<line x1="${padL}" y1="${refY.toFixed(1)}" x2="${width - padR}" y2="${refY.toFixed(1)}" stroke="#334155" stroke-dasharray="4 4" stroke-width="1.2"/>`
      );
    }

    const lines = [];
    const legend = [];
    seriesDefs.forEach((s, idx) => {
      const pts = [];
      s.data.forEach((v, i) => {
        if (v !== null && v !== undefined && Number.isFinite(Number(v))) {
          pts.push(`${xAt(i).toFixed(1)},${yAt(Number(v)).toFixed(1)}`);
        }
      });
      if (pts.length > 0) {
        const dash = s.dashed ? 'stroke-dasharray="5 4"' : "";
        lines.push(
          `<polyline fill="none" stroke="${s.color}" stroke-width="${s.width || 2.3}" stroke-linejoin="round" stroke-linecap="round" ${dash} points="${pts.join(" ")}"/>`
        );
      }
      const lx = padL + idx * 175;
      legend.push(
        `<rect x="${lx}" y="6" width="12" height="4" rx="2" fill="${s.color}"/>` +
          `<text x="${lx + 18}" y="12" fill="#cbd5e1" font-size="11.5">${esc(s.label)}</text>`
      );
    });

    const xLabels = [];
    const step = Math.max(1, Math.ceil(dates.length / 6));
    for (let i = 0; i < dates.length; i += step) {
      xLabels.push(
        `<text x="${xAt(i).toFixed(1)}" y="${height - 10}" text-anchor="middle" fill="#64748b" font-size="11">${esc(dates[i].slice(5))}</text>`
      );
    }
    if ((dates.length - 1) % step !== 0) {
      const last = dates.length - 1;
      xLabels.push(
        `<text x="${xAt(last).toFixed(1)}" y="${height - 10}" text-anchor="end" fill="#64748b" font-size="11">${esc(dates[last].slice(5))}</text>`
      );
    }

    el.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Strategy performance chart">
      ${grid.join("")}
      ${lines.join("")}
      ${legend.join("")}
      ${xLabels.join("")}
      <line class="crosshair" x1="0" y1="${padT}" x2="0" y2="${height - padB}" stroke="#475569" stroke-width="1" stroke-dasharray="3 3" visibility="hidden"/>
      <g class="hover-dots"></g>
      <rect class="hover-zone" x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent"/>
    </svg>`;

    const svg = el.querySelector("svg");
    const zone = svg.querySelector(".hover-zone");
    const crosshair = svg.querySelector(".crosshair");
    const dotsGroup = svg.querySelector(".hover-dots");

    const onMove = (evt) => {
      const rect = svg.getBoundingClientRect();
      const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
      const clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;
      const relX = ((clientX - rect.left) / rect.width) * width;
      const frac = Math.max(0, Math.min(1, (relX - padL) / plotW));
      const idx = Math.round(frac * denom);
      const cx = xAt(idx);
      crosshair.setAttribute("x1", cx.toFixed(1));
      crosshair.setAttribute("x2", cx.toFixed(1));
      crosshair.setAttribute("visibility", "visible");

      const dotsHtml = [];
      const rowsHtml = [];
      seriesDefs.forEach((s) => {
        const val = s.data[idx];
        if (val !== null && val !== undefined && Number.isFinite(Number(val))) {
          dotsHtml.push(`<circle cx="${cx.toFixed(1)}" cy="${yAt(Number(val)).toFixed(1)}" r="4" fill="${s.color}" stroke="#070d19" stroke-width="1.5"/>`);
        }
        rowsHtml.push(
          `<div class="tooltip-row"><span><span class="dot" style="background:${s.color}"></span>${esc(s.label)}</span><strong>${esc(val === null || val === undefined ? "n/a" : formatTick(Number(val)))}</strong></div>`
        );
      });
      dotsGroup.innerHTML = dotsHtml.join("");

      tooltip.innerHTML = `<div class="tooltip-date">${esc(dates[idx])}</div>${rowsHtml.join("")}`;
      tooltip.classList.remove("hidden");
      const tw = tooltip.offsetWidth || 180;
      const left = clientX + 16 + tw > window.innerWidth ? clientX - tw - 16 : clientX + 16;
      tooltip.style.left = `${Math.max(8, left)}px`;
      tooltip.style.top = `${Math.max(8, clientY - 24)}px`;
    };

    const onLeave = () => {
      crosshair.setAttribute("visibility", "hidden");
      dotsGroup.innerHTML = "";
      tooltip.classList.add("hidden");
    };

    zone.addEventListener("mousemove", onMove);
    zone.addEventListener("touchmove", onMove, { passive: true });
    zone.addEventListener("mouseleave", onLeave);
    zone.addEventListener("touchend", onLeave);
  }

  function renderV2Chart() {
    const s = state.data.strategies.v2.series;
    const mode = state.chartMode.v2;
    const keyMap = {
      index: ["ai_quant_index", "quant_only_index", "equal_weight_index"],
      ret: ["ai_quant_ret_pct", "quant_only_ret_pct", "equal_weight_ret_pct"],
      dd: ["ai_quant_drawdown_pct", "quant_only_drawdown_pct", "equal_weight_drawdown_pct"],
    };
    const [k1, k2, k3] = keyMap[mode];
    renderChart(
      "chart-v2-overview",
      s.dates,
      [
        { label: "V2 AI+Quant", data: s[k1], color: "#34d399", width: 2.5 },
        { label: "V2 Quant-Only", data: s[k2], color: "#a78bfa", width: 2.0 },
        { label: "V2 Equal-Weight", data: s[k3], color: "#94a3b8", width: 1.7, dashed: true },
      ],
      mode
    );
  }

  function renderV1Chart() {
    const s = state.data.strategies.v1.series;
    const mode = state.chartMode.v1;
    const keyMap = {
      index: ["ai_index", "benchmark_index"],
      ret: ["ai_ret_pct", "benchmark_ret_pct"],
      dd: ["ai_drawdown_pct", "benchmark_drawdown_pct"],
    };
    const [k1, k2] = keyMap[mode];
    renderChart(
      "chart-v1-overview",
      s.dates,
      [
        { label: "V1 AI Manager", data: s[k1], color: "#38bdf8", width: 2.5 },
        { label: "V1 EW Benchmark", data: s[k2], color: "#94a3b8", width: 1.8, dashed: true },
      ],
      mode
    );
  }

  function renderOverview() {
    const d = state.data;
    const v1 = d.strategies.v1;
    const v2 = d.strategies.v2;
    const ic1 = v2.realized_ic["1d"].combined;
    const ic5 = v2.realized_ic["5d"].combined;

    document.getElementById("overview-kpis").innerHTML = [
      kpiCard(
        "V2 AI+Quant Return",
        fmtPct(v2.metrics.ai_quant.cum_ret_pct, true),
        `vs QO ${fmtPct(v2.metrics.spread_vs_quant_only_pct, true)} · vs EW ${fmtPct(v2.metrics.spread_vs_equal_weight_pct, true)}`,
        toneClass(v2.metrics.ai_quant.cum_ret_pct)
      ),
      kpiCard(
        v1.status === "archived" ? "V1 AI Return (Archived)" : "V1 AI Return",
        fmtPct(v1.metrics.ai.cum_ret_pct, true),
        `Active alpha ${fmtPct(v1.metrics.active_alpha_pct, true)} · ${v1.metrics.ai.trading_days}d${v1.retired_date ? ` · retired ${v1.retired_date}` : ""}`,
        toneClass(v1.metrics.ai.cum_ret_pct)
      ),
      kpiCard(
        "V2 Realized Rank IC (1d)",
        fmtNum(ic1.mean, 4, true),
        `5d ${fmtNum(ic5.mean, 4, true)} (n=${ic5.n}) · AI dz ${fmtPct(v2.ai_sleeve.above_deadzone_pct, false, 1)}`,
        toneClass(ic1.mean)
      ),
      kpiCard(
        "V2 Fill Slippage / Uptime",
        fmtBps(v2.execution.fill_vs_close_mean_bps),
        `V2 uptime ${fmtPct(d.health.v2_day_uptime_pct, false, 1)} · V1 ${fmtPct(d.health.v1_day_uptime_pct, false, 1)}`,
        "neu"
      ),
    ].join("");

    renderV2Chart();
    renderV1Chart();

    const v1Tag = v1.status === "archived" ? " (Archived)" : "";
    const rows = [
      { label: "V2 AI+Quant (Net)", m: v2.metrics.ai_quant, spread: v2.metrics.spread_vs_equal_weight_pct },
      { label: "V2 Quant-Only Twin (Net)", m: v2.metrics.quant_only, spread: v2.metrics.quant_only.cum_ret_pct !== null && v2.metrics.equal_weight.cum_ret_pct !== null ? v2.metrics.quant_only.cum_ret_pct - v2.metrics.equal_weight.cum_ret_pct : null },
      { label: "V2 Equal-Weight (Net)", m: v2.metrics.equal_weight, spread: 0 },
      { label: `V1 AI Manager${v1Tag}`, m: v1.metrics.ai, spread: v1.metrics.active_alpha_pct },
      { label: `V1 EW Benchmark${v1Tag}`, m: v1.metrics.benchmark, spread: 0 },
    ];
    document.querySelector("#comparison-table tbody").innerHTML = rows
      .map(
        (r) => `<tr>
          <td><strong>${esc(r.label)}</strong></td>
          <td>${esc(r.m.trading_days)}</td>
          <td class="${toneClass(r.m.cum_ret_pct)}">${esc(fmtPct(r.m.cum_ret_pct, true))}</td>
          <td>${esc(fmtPct(r.m.ann_vol_pct))}</td>
          <td>${esc(fmtNum(r.m.sharpe))}</td>
          <td>${esc(fmtNum(r.m.sortino))}</td>
          <td class="neg">${esc(fmtPct(r.m.max_dd_pct))}</td>
          <td class="${toneClass(r.spread)}">${esc(fmtPct(r.spread, true))}</td>
        </tr>`
      )
      .join("");
  }

  function renderV2HoldingsTable() {
    const v2 = state.data.strategies.v2;
    const q = state.v2Search.trim().toUpperCase();
    const secFilter = state.v2Sector;
    const { key, dir } = state.v2Sort;
    const mult = dir === "asc" ? 1 : -1;

    const filtered = v2.holdings
      .filter((h) => (!q || h.symbol.includes(q)) && (!secFilter || h.sector === secFilter))
      .slice()
      .sort((a, b) => {
        const av = a[key];
        const bv = b[key];
        if (typeof av === "string") return av.localeCompare(bv) * mult;
        return (Number(av) - Number(bv)) * mult;
      });

    const maxW = Math.max(10, ...v2.holdings.map((h) => Math.max(h.ai_quant_weight_pct, h.quant_only_weight_pct)));
    const rows = filtered.map((h) => {
      const pctBar = Math.min(100, (h.ai_quant_weight_pct / maxW) * 100);
      return `<tr>
        <td class="ticker-cell">${esc(h.symbol)}</td>
        <td><span class="sector-pill">${esc(h.sector)}</span></td>
        <td class="num">${esc(fmtPct(h.ai_quant_weight_pct))}</td>
        <td class="num">${esc(fmtPct(h.quant_only_weight_pct))}</td>
        <td class="num ${toneClass(h.active_tilt_pct)}">${esc(fmtPct(h.active_tilt_pct, true))}</td>
        <td><div class="bar-track"><div class="bar-fill" style="width:${pctBar.toFixed(1)}%"></div></div></td>
      </tr>`;
    });

    if (!q && !secFilter) {
      rows.push(`<tr class="cash-row">
        <td class="ticker-cell">CASH</td>
        <td><span class="sector-pill">Reserve</span></td>
        <td class="num">${esc(fmtPct(v2.cash_pct))}</td>
        <td class="num">${esc(fmtPct(v2.quant_only_cash_pct))}</td>
        <td class="num ${toneClass(v2.cash_pct - v2.quant_only_cash_pct)}">${esc(fmtPct(v2.cash_pct - v2.quant_only_cash_pct, true))}</td>
        <td></td>
      </tr>`);
    }

    document.querySelector("#v2-holdings-table tbody").innerHTML = rows.join("") || `<tr><td colspan="6">No matching tickers.</td></tr>`;
    document.getElementById("v2-holdings-sub").textContent =
      `Invested: AI+Quant ${fmtPct(v2.invested_pct)} · Cash ${fmtPct(v2.cash_pct)} · ${v2.holdings.length} active tickers (of ${v2.universe_size})`;
  }

  function renderV2Tab() {
    const v2 = state.data.strategies.v2;
    document.getElementById("v2-kpis").innerHTML = [
      kpiCard("AI+Quant Return", fmtPct(v2.metrics.ai_quant.cum_ret_pct, true), `Sharpe ${fmtNum(v2.metrics.ai_quant.sharpe)} · Max DD ${fmtPct(v2.metrics.ai_quant.max_dd_pct)}`, toneClass(v2.metrics.ai_quant.cum_ret_pct)),
      kpiCard("vs. Quant-Only Twin", fmtPct(v2.metrics.spread_vs_quant_only_pct, true), `Isolated AI news overlay effect`, toneClass(v2.metrics.spread_vs_quant_only_pct)),
      kpiCard("Invested / Cash", `${v2.invested_pct.toFixed(1)}%`, `Cash reserve ${v2.cash_pct.toFixed(1)}% · ${v2.holdings.length} tickers`, "neu"),
      kpiCard("Orders Executed", String(v2.execution.order_counts.ai_quant || 0), `Twin ${v2.execution.order_counts.quant_only || 0} · EW ${v2.execution.order_counts.equal_weight || 0}`, "neu"),
    ].join("");

    const ai = v2.ai_sleeve;
    const flagEntries = Object.entries(ai.thesis_flag_counts || {}).sort((a, b) => b[1] - a[1]);
    document.getElementById("v2-ai-sleeve").innerHTML = `
      <div class="progress-row">
        <div class="progress-meta"><span>Cleared Materiality Deadzone (&ge; 0.35)</span><strong>${ai.above_deadzone_count}/${ai.total_ticker_day_obs} (${ai.above_deadzone_pct.toFixed(1)}%)</strong></div>
        <div class="progress-bar"><div style="width:${Math.min(100, ai.above_deadzone_pct).toFixed(1)}%"></div></div>
      </div>
      <div class="progress-meta"><span>Daily Event Interventions</span><strong>${ai.daily_event_interventions}</strong></div>
      <div class="card-sub">Thesis Flag Breakdown:</div>
      <div class="flag-grid">
        ${flagEntries.map(([flag, count]) => `<span class="badge">${esc(flag)}: ${esc(count)}</span>`).join("") || `<span class="card-sub">None recorded.</span>`}
      </div>`;

    const icRows = ["1d", "5d", "20d"]
      .map((h) => {
        const r = v2.realized_ic[h];
        return `<tr>
          <td><strong>${h}</strong></td>
          <td class="num ${toneClass(r.quant.mean)}">${esc(fmtNum(r.quant.mean, 4, true))} (n=${r.quant.n})</td>
          <td class="num ${toneClass(r.ai.mean)}">${esc(fmtNum(r.ai.mean, 4, true))} (n=${r.ai.n})</td>
          <td class="num ${toneClass(r.combined.mean)}">${esc(fmtNum(r.combined.mean, 4, true))} (n=${r.combined.n})</td>
        </tr>`;
      })
      .join("");
    const ex = v2.execution;
    document.getElementById("v2-ic-exec").innerHTML = `
      <div class="table-scroll">
        <table class="data-table">
          <thead><tr><th>Horizon</th><th class="num">Quant</th><th class="num">AI</th><th class="num">Combined</th></tr></thead>
          <tbody>${icRows}</tbody>
        </table>
      </div>
      <div class="slip-box">
        <span>Fill vs. Prior Close (n=${ex.fill_vs_close_count})</span>
        <strong>Mean ${esc(fmtBps(ex.fill_vs_close_mean_bps))}</strong>
        <span>Range ${esc(fmtBps(ex.fill_vs_close_min_bps))} to ${esc(fmtBps(ex.fill_vs_close_max_bps))}</span>
      </div>`;

    const secSelect = document.getElementById("v2-sector-filter");
    const uniqueSecs = [...new Set(v2.holdings.map((h) => h.sector))].sort();
    secSelect.innerHTML = `<option value="">All sectors</option>` + uniqueSecs.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("");

    renderV2HoldingsTable();

    const maxSec = Math.max(10, ...v2.sectors.map((s) => Math.max(s.ai_quant_weight_pct, s.quant_only_weight_pct)));
    document.getElementById("v2-sectors").innerHTML = v2.sectors
      .map(
        (s) => `<div class="sector-row">
          <div class="sector-row-top">
            <span>${esc(s.sector)}</span>
            <span>AQ ${esc(fmtPct(s.ai_quant_weight_pct))} · QO ${esc(fmtPct(s.quant_only_weight_pct))}</span>
          </div>
          <div class="dual-bar">
            <div class="bar-track" style="width:100%"><div class="bar-fill bar-fill-emerald" style="width:${((s.ai_quant_weight_pct / maxSec) * 100).toFixed(1)}%"></div></div>
            <div class="bar-track" style="width:100%"><div class="bar-fill bar-fill-violet" style="width:${((s.quant_only_weight_pct / maxSec) * 100).toFixed(1)}%"></div></div>
          </div>
        </div>`
      )
      .join("");
  }

  function renderV1HoldingsTable() {
    const v1 = state.data.strategies.v1;
    const q = state.v1Search.trim().toUpperCase();
    const secFilter = state.v1Sector;
    const { key, dir } = state.v1Sort;
    const mult = dir === "asc" ? 1 : -1;

    const filtered = v1.holdings
      .filter((h) => (!q || h.symbol.includes(q)) && (!secFilter || h.sector === secFilter))
      .slice()
      .sort((a, b) => {
        const av = a[key];
        const bv = b[key];
        if (typeof av === "string") return av.localeCompare(bv) * mult;
        return (Number(av) - Number(bv)) * mult;
      });

    const maxW = Math.max(15, ...v1.holdings.map((h) => h.weight_pct));
    const rows = filtered.map(
      (h) => `<tr>
        <td class="ticker-cell">${esc(h.symbol)}</td>
        <td><span class="sector-pill">${esc(h.sector)}</span></td>
        <td class="num">${esc(fmtPct(h.weight_pct))}</td>
        <td><div class="bar-track"><div class="bar-fill" style="width:${((h.weight_pct / maxW) * 100).toFixed(1)}%"></div></div></td>
      </tr>`
    );

    if (!q && !secFilter) {
      rows.push(`<tr class="cash-row">
        <td class="ticker-cell">CASH</td>
        <td><span class="sector-pill">Reserve</span></td>
        <td class="num">${esc(fmtPct(v1.cash_pct))}</td>
        <td></td>
      </tr>`);
    }

    document.querySelector("#v1-holdings-table tbody").innerHTML = rows.join("") || `<tr><td colspan="4">No matching tickers.</td></tr>`;
    document.getElementById("v1-holdings-sub").textContent =
      `Invested: ${fmtPct(v1.invested_pct)} · Cash: ${fmtPct(v1.cash_pct)} · ${v1.holdings.length} active tickers (of ${v1.universe_size})`;
  }

  function renderV1Tab() {
    const v1 = state.data.strategies.v1;
    const retiredNote = v1.retired_date ? ` · retired ${v1.retired_date}` : "";
    document.getElementById("v1-kpis").innerHTML = [
      kpiCard(v1.status === "archived" ? "V1 AI Return (Archived)" : "V1 AI Return", fmtPct(v1.metrics.ai.cum_ret_pct, true), `Ann Vol ${fmtPct(v1.metrics.ai.ann_vol_pct)} · Sharpe ${fmtNum(v1.metrics.ai.sharpe)}${retiredNote}`, toneClass(v1.metrics.ai.cum_ret_pct)),
      kpiCard("Active Alpha vs EW", fmtPct(v1.metrics.active_alpha_pct, true), `Benchmark ${fmtPct(v1.metrics.benchmark.cum_ret_pct, true)}`, toneClass(v1.metrics.active_alpha_pct)),
      kpiCard("Invested / Cash", `${v1.invested_pct.toFixed(1)}%`, `Cash reserve ${v1.cash_pct.toFixed(1)}% · ${v1.holdings.length} tickers`, "neu"),
      kpiCard("Total Orders", String(v1.activity.total_orders || 0), `Final day uptime ${fmtPct(v1.activity.day_uptime_pct, false, 1)}`, "neu"),
    ].join("");

    const secSelect = document.getElementById("v1-sector-filter");
    const uniqueSecs = [...new Set(v1.holdings.map((h) => h.sector))].sort();
    secSelect.innerHTML = `<option value="">All sectors</option>` + uniqueSecs.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("");

    renderV1HoldingsTable();

    const maxSec = Math.max(15, ...v1.sectors.map((s) => s.weight_pct));
    document.getElementById("v1-sectors").innerHTML = v1.sectors
      .map(
        (s) => `<div class="sector-row">
          <div class="sector-row-top"><span>${esc(s.sector)}</span><span>${esc(fmtPct(s.weight_pct))}</span></div>
          <div class="bar-track" style="width:100%"><div class="bar-fill" style="width:${((s.weight_pct / maxSec) * 100).toFixed(1)}%"></div></div>
        </div>`
      )
      .join("");
  }

  function renderHealthTab() {
    const d = state.data;
    const v1 = d.strategies.v1;
    const v1a = v1.activity;
    const v2a = d.strategies.v2.activity;

    document.getElementById("health-kpis").innerHTML = [
      kpiCard("V2 Day Uptime", fmtPct(v2a.day_uptime_pct, false, 1), `${v2a.live_success_days} ok · ${v2a.recovered_outage_days} recovered · ${v2a.unrecovered_outage_days} outage`, v2a.day_uptime_pct >= 90 ? "pos" : "amber"),
      kpiCard(v1.status === "archived" ? "V1 Final Uptime (Archived)" : "V1 Day Uptime", fmtPct(v1a.day_uptime_pct, false, 1), `${v1a.live_success_days} ok · ${v1a.recovered_outage_days} recovered · ${v1a.unrecovered_outage_days} outage`, v1.status === "archived" ? "neu" : (v1a.day_uptime_pct >= 90 ? "pos" : "amber")),
      kpiCard("Latest Market Date", d.health.latest_market_date || "n/a", `Updated ${d.generated_at_utc}`, "neu"),
      kpiCard("Missing Weekdays", String(new Set([...v1a.missing_trading_days, ...v2a.missing_trading_days]).size), "Excluding NYSE holidays", "neu"),
    ].join("");

    const matrix = d.health.daily_matrix || [];
    const headerRow = `<div class="matrix-label">Date</div>` + matrix.map((m) => `<div class="matrix-date">${esc(m.date.slice(5))}</div>`).join("");
    const cellText = { ok: "OK", recovered: "REC", outage: "ERR", missing: "GAP", archived: "ARC", not_started: "·" };
    const v2Row = `<div class="matrix-label">V2</div>` + matrix.map((m) => `<div class="matrix-cell cell-${esc(m.v2)}" title="${esc(m.date)}: ${esc(m.v2)}">${cellText[m.v2] || "·"}</div>`).join("");
    const v1Row = `<div class="matrix-label">V1</div>` + matrix.map((m) => `<div class="matrix-cell cell-${esc(m.v1)}" title="${esc(m.date)}: ${esc(m.v1)}">${cellText[m.v1] || "·"}</div>`).join("");
    document.getElementById("health-matrix").innerHTML = `<div class="matrix-scroll"><div class="matrix-grid" style="--cols:${Math.max(1, matrix.length)}">${headerRow}${v2Row}${v1Row}</div></div>`;

    document.getElementById("health-notes").innerHTML = (d.health.notes || []).map((n) => `<li>${esc(n)}</li>`).join("") || `<li>All monitored runs healthy.</li>`;

    document.querySelector("#v2-runs-table tbody").innerHTML = v2a.recent_runs
      .map(
        (r) => `<tr>
          <td>${esc(r.date)}</td>
          <td>${statusBadge(r.status)}</td>
          <td>${esc(r.cadence)}</td>
          <td class="num">${esc(r.orders_count)}</td>
          <td class="num">${esc(fmtPct(r.exposure_pct, false, 1))}</td>
          <td class="num">${esc(fmtPct(r.est_port_vol_pct))}</td>
        </tr>`
      )
      .join("");

    document.querySelector("#v1-runs-table tbody").innerHTML = v1a.recent_runs
      .map(
        (r) => `<tr>
          <td>${esc(r.date)}</td>
          <td>${statusBadge(r.status)}</td>
          <td class="num">${esc(r.orders_count)}</td>
          <td class="num">${esc(fmtPct(r.invested_pct, false, 1))}</td>
          <td class="num">${esc(fmtPct(r.cash_pct, false, 1))}</td>
        </tr>`
      )
      .join("");
  }

  function wireControls() {
    document.querySelectorAll(".tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.tab;
        document.querySelectorAll(".tab").forEach((b) => {
          const active = b.dataset.tab === target;
          b.classList.toggle("active", active);
          b.setAttribute("aria-selected", String(active));
        });
        document.querySelectorAll(".tab-panel").forEach((p) => {
          p.classList.toggle("active", p.dataset.panel === target);
        });
      });
    });

    document.querySelectorAll("[data-chart-toggle]").forEach((group) => {
      const which = group.dataset.chartToggle;
      group.querySelectorAll(".seg-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          group.querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          state.chartMode[which] = btn.dataset.mode;
          if (!state.data) return;
          if (which === "v2") renderV2Chart();
          if (which === "v1") renderV1Chart();
        });
      });
    });

    document.getElementById("v2-search").addEventListener("input", (e) => {
      state.v2Search = e.target.value;
      if (state.data) renderV2HoldingsTable();
    });
    document.getElementById("v2-sector-filter").addEventListener("change", (e) => {
      state.v2Sector = e.target.value;
      if (state.data) renderV2HoldingsTable();
    });
    document.getElementById("v1-search").addEventListener("input", (e) => {
      state.v1Search = e.target.value;
      if (state.data) renderV1HoldingsTable();
    });
    document.getElementById("v1-sector-filter").addEventListener("change", (e) => {
      state.v1Sector = e.target.value;
      if (state.data) renderV1HoldingsTable();
    });

    document.querySelectorAll("#v2-holdings-table th[data-sort]").forEach((th) => {
      th.addEventListener("click", () => {
        const key = th.dataset.sort;
        state.v2Sort.dir = state.v2Sort.key === key && state.v2Sort.dir === "desc" ? "asc" : "desc";
        state.v2Sort.key = key;
        if (state.data) renderV2HoldingsTable();
      });
    });

    document.querySelectorAll("#v1-holdings-table th[data-sort]").forEach((th) => {
      th.addEventListener("click", () => {
        const key = th.dataset.sort;
        state.v1Sort.dir = state.v1Sort.key === key && state.v1Sort.dir === "desc" ? "asc" : "desc";
        state.v1Sort.key = key;
        if (state.data) renderV1HoldingsTable();
      });
    });
  }

  async function init() {
    wireControls();
    const banner = document.getElementById("error-banner");
    try {
      const resp = await fetch(`./data/dashboard.json?t=${Date.now()}`, { cache: "no-store" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      state.data = await resp.json();
      document.getElementById("meta-updated").textContent = `Data: ${state.data.health.latest_market_date || "n/a"} · ${state.data.generated_at_utc.replace("T", " ").slice(0, 16)} UTC`;
      document.getElementById("footer-disclaimer").textContent = state.data.disclaimer || "Simulated paper trading experiment.";
      renderOverview();
      renderV2Tab();
      renderV1Tab();
      renderHealthTab();
    } catch (err) {
      banner.textContent = `Failed to load dashboard data (${err.message}).`;
      banner.classList.remove("hidden");
    }
  }

  init();
})();
