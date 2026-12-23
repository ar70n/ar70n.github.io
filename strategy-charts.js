// Backtest and demo charts for the trading strategies, drawn as SVG from data/strategies.json.
// Each point is [date, % change since the start].
(() => {
  const section = document.getElementById("strategies");
  if (!section || !window.fetch) return;

  const NS = "http://www.w3.org/2000/svg";
  const DAY = 864e5;
  const BACKTEST = { cls: "line-backtest", height: 210, ticks: [-100, 0, 100, 200, 300] };
  const NAMES = { stocks: "S&P 500 stocks", bitcoin: "Bitcoin trend", usdjpy: "Dollar–yen breakout" };

  const el = (name, attrs, parent) => {
    const node = document.createElementNS(NS, name);
    for (const key in attrs) node.setAttribute(key, attrs[key]);
    if (parent) parent.append(node);
    return node;
  };
  const html = (name, text, parent) => {
    const node = document.createElement(name);
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
  };
  const percent = (value, digits) => {
    const size = Math.abs(value).toFixed(digits);
    return (Number(size) === 0 ? "" : value < 0 ? "−" : "+") + size + "%";
  };
  const longDate = (time) => new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const shortDate = (time) => new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

  // Round ticks that cover the data, for the demo chart, whose range is small
  function niceTicks(values) {
    const low = Math.min(0, ...values), high = Math.max(0, ...values);
    const step = [0.5, 1, 2, 5, 10, 20, 50, 100].find((s) => Math.ceil(high / s) - Math.floor(low / s) <= 3) || 200;
    const ticks = [];
    for (let i = Math.floor(low / step); i <= Math.ceil(high / step); i++) ticks.push(i * step);
    return ticks;
  }

  function timeTicks(start, end, width) {
    if (end - start < 700 * DAY) return [start, end].map((t) => [t, shortDate(t)]);
    const first = new Date(start).getUTCFullYear() + 1, last = new Date(end).getUTCFullYear();
    const every = Math.ceil((last - first + 1) / Math.max(2, Math.floor(width / 52)));
    const ticks = [];
    for (let y = last; y >= first; y -= every) ticks.push([Date.UTC(y, 0, 1), String(y)]);
    return ticks;
  }

  function draw(box, raw, options) {
    const width = box.clientWidth;
    if (!width) return;
    const { height, cls, markers } = options;
    const points = raw.map(([date, value]) => [Date.parse(date), value]);
    const start = points[0][0], end = points[points.length - 1][0];
    const ticks = options.ticks || niceTicks(points.map((p) => p[1]));
    const digits = ticks.some((t) => t % 1) ? 1 : 0;
    const pad = { top: 10, right: 12, bottom: 24, left: 50 };
    const low = ticks[0], high = ticks[ticks.length - 1];
    const x = (t) => pad.left + ((t - start) / (end - start)) * (width - pad.left - pad.right);
    const y = (v) => pad.top + ((high - v) / (high - low)) * (height - pad.top - pad.bottom);

    box.replaceChildren();
    const svg = el("svg", { width, height, viewBox: `0 0 ${width} ${height}`, "aria-hidden": "true" }, box);
    for (const tick of ticks) {
      el("line", { x1: pad.left, x2: width - pad.right, y1: y(tick), y2: y(tick), class: tick === 0 ? "axis" : "grid" }, svg);
      el("text", { x: pad.left - 8, y: y(tick) + 4, "text-anchor": "end" }, svg).textContent = percent(tick, digits);
    }
    const dates = timeTicks(start, end, width - pad.left - pad.right);
    for (const [time, label] of dates) {
      const anchor = time === start ? "start" : x(time) > width - pad.right - 16 ? "end" : "middle";
      el("text", { x: x(time), y: height - 6, "text-anchor": anchor }, svg).textContent = label;
    }
    el("path", { d: "M" + points.map(([t, v]) => `${x(t).toFixed(1)} ${y(v).toFixed(1)}`).join("L"), class: "line " + cls }, svg);
    if (markers) points.forEach(([t, v]) => el("circle", { cx: x(t), cy: y(v), r: 4, class: "point " + cls }, svg));

    const hair = el("line", { y1: pad.top, y2: height - pad.bottom, class: "hair", visibility: "hidden" }, svg);
    const dot = el("circle", { r: 5, class: "point " + cls, visibility: "hidden" }, svg);
    const tip = html("div", undefined, box);
    tip.className = "chart-tip";
    tip.hidden = true;
    const tipValue = html("strong", "", tip), tipDate = html("span", "", tip);

    let index = points.length - 1;
    const show = (i) => {
      index = Math.max(0, Math.min(points.length - 1, i));
      const [t, v] = points[index];
      hair.setAttribute("x1", x(t));
      hair.setAttribute("x2", x(t));
      dot.setAttribute("cx", x(t));
      dot.setAttribute("cy", y(v));
      hair.removeAttribute("visibility");
      dot.removeAttribute("visibility");
      tipValue.textContent = percent(v, 1);
      tipDate.textContent = longDate(t);
      tip.hidden = false;
      const half = tip.offsetWidth / 2;
      tip.style.left = Math.max(half, Math.min(width - half, x(t))) + "px";
    };
    const hide = () => {
      tip.hidden = true;
      hair.setAttribute("visibility", "hidden");
      dot.setAttribute("visibility", "hidden");
    };
    box.onpointermove = box.onpointerdown = (event) => {
      const at = event.clientX - box.getBoundingClientRect().left;
      let best = 0;
      points.forEach((p, i) => { if (Math.abs(x(p[0]) - at) < Math.abs(x(points[best][0]) - at)) best = i; });
      show(best);
    };
    box.onpointerleave = box.onblur = hide;
    box.onfocus = () => { if (box.matches(":focus-visible")) show(points.length - 1); };
    box.onkeydown = (event) => {
      const jump = Math.max(1, Math.round(points.length / 40));
      const move = { ArrowLeft: -jump, ArrowRight: jump, Home: -points.length, End: points.length }[event.key];
      if (event.key === "Escape") hide();
      if (!move) return;
      event.preventDefault();
      show(index + move);
    };
  }

  function fillTable(table, strategies) {
    const ids = Object.keys(NAMES).filter((id) => strategies[id]);
    const head = html("tr", undefined, html("thead", undefined, table));
    for (const label of ["Year", ...ids.map((id) => NAMES[id])]) html("th", label, head).scope = "col";
    const body = html("tbody", undefined, table);
    const years = [...new Set(ids.flatMap((id) => Object.keys(strategies[id].years)))].sort();
    for (const year of years) {
      const row = html("tr", undefined, body);
      html("th", year, row).scope = "row";
      for (const id of ids) {
        const value = strategies[id].years[year];
        html("td", value === undefined ? "–" : percent(value, 1), row);
      }
    }
  }

  // The data changes daily, so always check for a newer copy
  fetch("data/strategies.json", { cache: "no-cache" })
    .then((response) => {
      if (!response.ok) throw new Error("strategies.json: " + response.status);
      return response.json();
    })
    .then(({ strategies }) => {
      const charts = [];
      for (const box of section.querySelectorAll("[data-chart]")) {
        const data = strategies[box.dataset.chart];
        const isDemo = box.dataset.series === "demo";
        const points = data && (isDemo ? data.demo : data.backtest);
        if (!points || points.length < 2) {
          box.hidden = true;
          continue;
        }
        const options = isDemo ? { cls: "line-demo", height: 110 } : { ...BACKTEST, markers: data.markers };
        box.tabIndex = 0;
        charts.push(() => draw(box, points, options));
      }
      for (const note of section.querySelectorAll("[data-demo-result]")) {
        const points = (strategies[note.dataset.demoResult] || {}).demo || [];
        if (points.length < 2) continue;
        const [date, value] = points[points.length - 1];
        note.replaceChildren();
        html("b", percent(value, 1), note);
        note.append(" by " + longDate(Date.parse(date)));
        note.hidden = false;
      }
      fillTable(section.querySelector("table"), strategies);
      section.classList.add("ready");
      const drawAll = () => charts.forEach((run) => run());
      drawAll();
      let width = section.clientWidth;
      new ResizeObserver(() => {
        if (section.clientWidth === width) return;
        width = section.clientWidth;
        drawAll();
      }).observe(section);
    })
    .catch((error) => console.error(error));
})();
