// Charts for the trading strategies, drawn as SVG from data/strategies.json.
// Each point is [date, % change since the start].
(() => {
  const section = document.getElementById("strategies");
  if (!section || !window.fetch) return;

  const NS = "http://www.w3.org/2000/svg";
  const DAY = 864e5;
  const RACE_START = Date.parse("2026-12-28");
  const RACE_FINISH = Date.parse("2027-03-28");
  const entries = [...section.querySelectorAll(".entry")];
  const ids = entries.map((entry) => entry.dataset.id);
  const names = Object.fromEntries(entries.map((entry) => [entry.dataset.id, entry.querySelector(".entry-name").textContent]));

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
    const size = Math.abs(value).toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
    return (Number(value.toFixed(digits)) === 0 ? "" : value < 0 ? "−" : "+") + size + "%";
  };
  const formatDate = (time, options) => new Date(time).toLocaleDateString("en-GB", { timeZone: "UTC", ...options });
  const longDate = (time) => formatDate(time, { day: "numeric", month: "short", year: "numeric" });
  const shortDate = (time) => formatDate(time, { day: "numeric", month: "short" });
  const parse = (points) => points.map(([date, value]) => [Date.parse(date), value]);
  const path = (points, x, y) => "M" + points.map(([t, v]) => `${x(t).toFixed(1)} ${y(v).toFixed(1)}`).join("L");
  const colour = (node, id) => node.style.setProperty("--series", `var(--${id})`);

  // Round ticks that cover the values
  function niceTicks(values, most = 5) {
    const low = Math.min(0, ...values), high = Math.max(0, ...values);
    const step = [0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500].find((s) => Math.ceil(high / s) - Math.floor(low / s) <= most) || 1000;
    const ticks = [];
    for (let i = Math.floor(low / step); i <= Math.ceil(high / step); i++) ticks.push(i * step);
    return ticks;
  }

  // Axes shared by the race and the backtest charts
  function frame(box, start, end, allTicks, right) {
    const ticks = allTicks.filter((tick) => tick >= -100); // nothing can lose more than everything
    const width = box.clientWidth, height = box.clientHeight;
    const pad = { top: 14, right, bottom: 26, left: 56 };
    const low = Math.max(-100, allTicks[0]), high = ticks[ticks.length - 1];
    const x = (t) => pad.left + ((t - start) / (end - start)) * (width - pad.left - pad.right);
    const y = (v) => pad.top + ((high - v) / (high - low)) * (height - pad.top - pad.bottom);
    box.replaceChildren();
    const svg = el("svg", { width, height, viewBox: `0 0 ${width} ${height}`, "aria-hidden": "true" }, box);
    const digits = ticks.some((t) => t % 1) ? 1 : 0;
    for (const tick of ticks) {
      el("line", { x1: pad.left, x2: width - pad.right, y1: y(tick), y2: y(tick), class: tick === 0 ? "axis" : "grid" }, svg);
      el("text", { x: pad.left - 8, y: y(tick) + 4, "text-anchor": "end" }, svg).textContent = percent(tick, digits);
    }
    return { svg, x, y, pad, width, height };
  }

  // Calls onMove with the nearest of `times` on hover, touch or arrow keys, and onLeave afterwards
  function follow(box, times, x, onMove, onLeave) {
    let index = times.length - 1;
    const show = (i) => {
      index = Math.max(0, Math.min(times.length - 1, i));
      onMove(times[index], index);
    };
    box.tabIndex = 0;
    box.onpointermove = box.onpointerdown = (event) => {
      const at = event.clientX - box.getBoundingClientRect().left;
      let best = 0;
      times.forEach((t, i) => { if (Math.abs(x(t) - at) < Math.abs(x(times[best]) - at)) best = i; });
      show(best);
    };
    box.onpointerleave = box.onblur = onLeave;
    box.onfocus = () => { if (box.matches(":focus-visible")) show(times.length - 1); };
    box.onkeydown = (event) => {
      const jump = Math.max(1, Math.round(times.length / 40));
      const move = { ArrowLeft: -jump, ArrowRight: jump, Home: -times.length, End: times.length }[event.key];
      if (event.key === "Escape") onLeave();
      if (!move) return;
      event.preventDefault();
      show(index + move);
    };
  }

  function drawBacktest(box, id, data, recent) {
    if (!box.clientWidth) return;
    const points = parse(data.backtest);
    const start = points[0][0], end = points[points.length - 1][0];
    const { svg, x, y, pad, width, height } = frame(box, start, end, niceTicks(points.map((p) => p[1])), 12);
    colour(box, id);
    const from = Math.max(start, Date.parse(recent));
    svg.prepend(el("rect", { x: x(from), y: pad.top, width: x(end) - x(from), height: height - pad.top - pad.bottom, class: "recent" }));
    const first = new Date(start).getUTCFullYear() + (new Date(start).getUTCMonth() ? 1 : 0), last = new Date(end).getUTCFullYear();
    const every = Math.ceil((last - first + 1) / Math.floor((width - pad.left) / 52));
    for (let year = last; year >= first; year -= every) {
      const at = x(Date.UTC(year, 0, 1));
      el("text", { x: at, y: height - 6, "text-anchor": at > width - 30 ? "end" : "middle" }, svg).textContent = year;
    }
    el("path", { d: path(points, x, y), class: "line" }, svg);
    if (data.markers) points.forEach(([t, v]) => el("circle", { cx: x(t), cy: y(v), r: 4, class: "point" }, svg));

    const hair = el("line", { y1: pad.top, y2: height - pad.bottom, class: "hair", visibility: "hidden" }, svg);
    const dot = el("circle", { r: 5, class: "point", visibility: "hidden" }, svg);
    const tip = html("div", undefined, box);
    tip.className = "chart-tip";
    tip.hidden = true;
    const tipValue = html("strong", "", tip), tipDate = html("span", "", tip);
    follow(box, points.map((p) => p[0]), x, (t, i) => {
      for (const [key, value] of [["x1", x(t)], ["x2", x(t)], ["visibility", "visible"]]) hair.setAttribute(key, value);
      for (const [key, value] of [["cx", x(t)], ["cy", y(points[i][1])], ["visibility", "visible"]]) dot.setAttribute(key, value);
      tipValue.textContent = percent(points[i][1], 1);
      tipDate.textContent = longDate(t);
      tip.hidden = false;
      const half = tip.offsetWidth / 2;
      tip.style.left = Math.max(half, Math.min(width - half, x(t))) + "px";
    }, () => {
      tip.hidden = true;
      hair.setAttribute("visibility", "hidden");
      dot.setAttribute("visibility", "hidden");
    });
  }

  function drawSpark(box, id, data, recent) {
    const width = box.clientWidth, height = box.clientHeight;
    if (!width) return;
    const points = parse(data.backtest), values = points.map((p) => p[1]);
    const start = points[0][0], end = points[points.length - 1][0];
    const low = Math.min(...values), high = Math.max(...values);
    const x = (t) => 2 + ((t - start) / (end - start)) * (width - 4);
    const y = (v) => 3 + ((high - v) / (high - low)) * (height - 6);
    colour(box, id);
    box.replaceChildren();
    const svg = el("svg", { width, height }, box);
    const from = Math.max(start, Date.parse(recent));
    el("rect", { x: x(from), y: 0, width: x(end) - x(from), height, class: "recent" }, svg);
    el("path", { d: path(points, x, y), class: "line" }, svg);
  }

  // Demo results from the start of the race, with every strategy back at 0%
  function racePoints(demo) {
    const points = parse(demo);
    const before = points.filter(([t]) => t < RACE_START).pop();
    const base = 1 + (before ? before[1] : 0) / 100;
    const since = points.filter(([t]) => t >= RACE_START).map(([t, v]) => [t, ((1 + v / 100) / base - 1) * 100]);
    return since.length ? [[RACE_START - DAY, 0], ...since] : [];
  }
  const valueAt = (points, time) => {
    const past = points.filter(([t]) => t <= time);
    return past.length ? past[past.length - 1][1] : undefined;
  };

  function drawRace(box, board, runners) {
    if (!box.clientWidth) return;
    const active = runners.filter((r) => r.points.length);
    const times = [...new Set(active.flatMap((r) => r.points.map((p) => p[0])))].sort((a, b) => a - b);
    const start = RACE_START - DAY, now = times[times.length - 1];
    const end = Math.max(RACE_FINISH, now || 0);
    const values = active.flatMap((r) => r.points.map((p) => p[1]));
    const { svg, x, y, pad, width, height } = frame(box, start, end, niceTicks([-2, 2, ...values]), 26);

    // Chequered finish line
    const finish = x(RACE_FINISH), size = 6;
    for (let row = 0; pad.top + row * size < height - pad.bottom; row++) {
      for (const column of [0, 1]) {
        const top = pad.top + row * size;
        el("rect", { x: finish + column * size, y: top, width: size, height: Math.min(size, height - pad.bottom - top), class: (row + column) % 2 ? "flag-light" : "flag-dark" }, svg);
      }
    }
    el("text", { x: x(start), y: height - 6 }, svg).textContent = "Start, " + shortDate(RACE_START);
    el("text", { x: finish + 2 * size, y: height - 6, "text-anchor": "end" }, svg).textContent = "First verdict, " + shortDate(RACE_FINISH);

    const list = board.querySelector("ol"), date = board.querySelector(".board-date");
    const order = [...runners].sort((a, b) => (valueAt(b.points, now) ?? -Infinity) - (valueAt(a.points, now) ?? -Infinity));
    list.replaceChildren();
    const cells = order.map((runner) => {
      const row = html("li", undefined, list);
      const swatch = html("i", undefined, row);
      swatch.className = "swatch";
      colour(swatch, runner.id);
      html("span", names[runner.id], row);
      return html("b", "", row);
    });
    const fill = (time) => order.forEach((runner, i) => {
      const value = time === undefined ? undefined : valueAt(runner.points, time);
      cells[i].textContent = value === undefined ? "–" : percent(value, 1);
    });

    if (!active.length) {
      date.textContent = "At the starting line";
      fill();
      box.removeAttribute("tabindex");
      // Runners lined up one above the other, because they are all still at 0%
      const gap = Math.min(40, (height - pad.top - pad.bottom) / (runners.length + 1));
      runners.forEach((runner, i) => {
        const at = y(0) + (i - (runners.length - 1) / 2) * gap;
        const dot = el("circle", { cx: x(start) + 14, cy: at, r: 7, class: "point" }, svg);
        colour(dot, runner.id);
      });
      const text = el("text", { x: x(start) + (finish - x(start)) / 2, y: y(0) - 14, "text-anchor": "middle", class: "strong" }, svg);
      text.textContent = `The race starts on ${shortDate(RACE_START)}`;
      return;
    }

    date.textContent = "Change since the start, by " + longDate(now);
    fill(now);
    const dots = active.map((runner) => {
      const line = el("path", { d: path(runner.points, x, y), class: "line" }, svg);
      colour(line, runner.id);
      return runner;
    }).map((runner) => {
      const [t, v] = runner.points[runner.points.length - 1];
      const dot = el("circle", { cx: x(t), cy: y(v), r: 5, class: "point" }, svg);
      colour(dot, runner.id);
      return dot;
    });
    const hair = el("line", { y1: pad.top, y2: height - pad.bottom, class: "hair", visibility: "hidden" }, svg);
    const place = (time) => active.forEach((runner, i) => {
      const point = runner.points.filter(([t]) => t <= time).pop();
      dots[i].setAttribute("cx", x(point[0]));
      dots[i].setAttribute("cy", y(point[1]));
    });
    follow(box, times, x, (time) => {
      for (const [key, value] of [["x1", x(time)], ["x2", x(time)], ["visibility", "visible"]]) hair.setAttribute(key, value);
      place(time);
      date.textContent = "Change since the start, by " + longDate(time);
      fill(time);
    }, () => {
      hair.setAttribute("visibility", "hidden");
      place(now);
      date.textContent = "Change since the start, by " + longDate(now);
      fill(now);
    });
  }

  function fillTable(table, strategies) {
    const head = html("tr", undefined, html("thead", undefined, table));
    for (const label of ["Year", ...ids.map((id) => names[id])]) html("th", label, head).scope = "col";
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

  fetch("data/strategies.json", { cache: "no-cache" }) // the data changes daily
    .then((response) => {
      if (!response.ok) throw new Error("strategies.json: " + response.status);
      return response.json();
    })
    .then(({ updated, strategies }) => {
      const today = Date.parse(updated);
      for (const entry of entries) {
        const { id, start } = entry.dataset, { demo } = strategies[id];
        const days = Math.floor((today - Date.parse(start)) / DAY) + 1;
        entry.querySelector(".demo-day").textContent = days < 1 ? "Demo starts " + shortDate(Date.parse(start)) : "Demo day " + days;
        colour(entry.querySelector(".swatch"), id);
        if (demo.length > 1) {
          const [first, last] = [demo[0], demo[demo.length - 1]].map(([date, value]) => [Date.parse(date), value]);
          const note = entry.querySelector(".demo-note");
          note.textContent = `Demo account: ${percent(last[1], 1)} from ${longDate(first[0])} to ${longDate(last[0])}.`;
          if (first[0] < Date.parse(start) - DAY) note.textContent += ` Until ${shortDate(Date.parse(start))} it ran earlier versions of the rules.`;
          note.hidden = false;
        }
      }
      fillTable(section.querySelector(".year-table table"), strategies);
      section.classList.add("ready");

      const runners = ids.map((id) => ({ id, points: racePoints(strategies[id].demo) }));
      const drawEntry = (entry) => drawBacktest(entry.querySelector(".backtest-chart"), entry.dataset.id, strategies[entry.dataset.id], entry.dataset.recent);
      const drawAll = () => {
        drawRace(section.querySelector(".race-chart"), section.querySelector(".board"), runners);
        for (const entry of entries) {
          drawSpark(entry.querySelector(".spark"), entry.dataset.id, strategies[entry.dataset.id], entry.dataset.recent);
          if (entry.open) drawEntry(entry);
        }
      };
      entries.forEach((entry) => entry.addEventListener("toggle", () => { if (entry.open) drawEntry(entry); }));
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
