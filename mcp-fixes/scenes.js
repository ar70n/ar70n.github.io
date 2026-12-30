// Replays each bug before and after its fix. A scene is a length in seconds and a function that
// draws any moment of it. The HTML already holds every final state, so the page works without this script.
(() => {
  const clamp = (x, min = 0, max = 1) => Math.min(Math.max(x, min), max);
  const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const hide = (el, hidden) => el.classList.toggle("hide", hidden);

  // The three panels of a scene, with a shortcut to find things inside them
  const panels = (root) => ["you", "before", "after"].map((name) => {
    const panel = root.querySelector(`.${name}`);
    return { one: (s) => panel.querySelector(s), all: (s) => [...panel.querySelectorAll(s)] };
  });

  // Text that only shows from a given moment
  const reveal = (el) => {
    const final = el.textContent;
    return (shown) => setText(el, shown ? final : "");
  };

  const scenes = {
    // Files turn orange when they are read after Stop
    stop(root) {
      const [you, before, after] = panels(root);
      const total = 60, atStop = 24, perFile = 0.11, start = 1, pause = 0.9;
      const stopAt = start + atStop * perFile;
      const button = you.one(".stop");
      const servers = [before, after].map((p) => ({ files: p.all(".files i"), count: p.one(".count"), verdict: p.one(".verdict") }));
      return {
        end: stopAt + pause + (total - atStop) * perFile,
        draw(t) {
          const stopped = t >= stopAt;
          setText(you.one(".reply"), stopped ? "Search stopped." : t < start ? "…" : "Searching…");
          setText(button.querySelector("b"), stopped ? "You pressed Stop" : "Stop");
          button.classList.toggle("pressed", stopped);
          button.classList.toggle("press", stopped && t < stopAt + 0.2);
          servers.forEach((server, fixed) => {
            const late = stopped && !fixed ? clamp(Math.floor((t - stopAt - pause) / perFile + 1e-6), 0, total - atStop) : 0;
            const read = stopped ? atStop + late : Math.max(0, Math.floor((t - start) / perFile));
            server.files.forEach((file, i) => { file.className = i >= read ? "" : i < atStop ? "read" : "late"; });
            setText(server.count, `${read} of ${total} files read`);
            setText(server.verdict, !stopped ? "" : fixed ? "It stopped when you did" : late ? `${late} of them after you pressed Stop` : "");
          });
        },
      };
    },

    // The same cancellation, addressed to a name the server doesn't know and to one it does
    names(root) {
      const [you, before, after] = panels(root);
      const start = 1, cancel = 3, arrive = 3.8, job = 7;
      const stopAt = arrive + 0.3;
      const servers = [before, after].map((p) => ({ ticket: p.one(".ticket"), bar: p.one(".bar i"), note: p.one(".note"), verdict: reveal(p.one(".verdict")) }));
      return {
        end: start + job + 0.3,
        draw(t) {
          hide(you.one(".second"), t < cancel);
          servers.forEach((server, fixed) => {
            const until = fixed ? Math.min(t, stopAt) : t;
            // The fixed server stops at 0.4 of the job, the fraction written in the HTML
            const done = fixed ? clamp((until - start) / (stopAt - start)) * 0.4 : clamp(t < stopAt ? (t - start) / (stopAt - start) * 0.4 : 0.4 + (t - stopAt) / (start + job - stopAt) * 0.6);
            hide(server.ticket, t < start);
            server.bar.style.transform = `scaleX(${done})`;
            hide(server.note, t < arrive);
            server.verdict(fixed ? t >= stopAt : t >= start + job);
          });
        },
      };
    },

    // The number travels digit by digit and the last one changes
    digits(root) {
      const all = panels(root);
      const starts = [0.5, 2.6, 2.6], perDigit = 0.1;
      const verdicts = all.slice(1).map((p) => reveal(p.one(".verdict")));
      const digits = all.map((p) => p.all(".digits span"));
      return {
        end: 5,
        draw(t) {
          digits.forEach((row, n) => row.forEach((digit, i) => {
            // The last digit waits a moment, so that the change is noticed
            const at = starts[n] + i * perDigit + (n && i === row.length - 1 ? 0.5 : 0);
            hide(digit, t < at);
          }));
          verdicts.forEach((show) => show(t >= 4.8));
        },
      };
    },

    ping(root) {
      const [you, before, after] = panels(root);
      const asks = you.all("li"), servers = [before, after].map((p) => p.all("li"));
      const verdicts = [before, after].map((p) => reveal(p.one(".verdict")));
      return {
        end: 5.6,
        draw(t) {
          asks.forEach((ask, i) => hide(ask, t < 0.5 + i * 1.6));
          servers.forEach((replies) => replies.forEach((reply, i) => hide(reply, t < 1.2 + i * 1.6)));
          verdicts.forEach((show) => show(t >= 5.2));
        },
      };
    },

    // The second message switches the server off
    early(root) {
      const [you, before, after] = panels(root);
      const asks = you.all("li"), servers = [before, after].map((p) => p.all("li"));
      const lamp = before.one(".lamp");
      return {
        end: 6,
        draw(t) {
          asks.forEach((ask, i) => hide(ask, t < 0.5 + i * 1.8));
          servers.forEach((replies, fixed) => replies.forEach((reply, i) => {
            const patience = !fixed && i === 2 ? 1.5 : 0.7;
            hide(reply, t < 0.5 + i * 1.8 + patience);
          }));
          const off = t >= 3;
          lamp.classList.toggle("off", off);
          lamp.classList.toggle("on", !off);
          setText(lamp.querySelector("b"), off ? "Shut down" : "Running");
        },
      };
    },

    tools(root) {
      const [you, before, after] = panels(root);
      const lamp = you.one(".lamp"), tools = after.all("li");
      const verdicts = [before, after].map((p) => reveal(p.one(".verdict")));
      return {
        end: 5,
        draw(t) {
          hide(you.one(".bubble"), t < 1.4);
          const down = t >= 0.7;
          lamp.classList.toggle("off", down);
          lamp.classList.toggle("on", !down);
          setText(lamp.querySelector("b"), `Documentation service: ${down ? "down" : "up"}`);
          tools.forEach((tool, i) => { tool.className = t >= 2.2 + i * 0.18 ? "in" : "out"; });
          verdicts.forEach((show) => show(t >= 4));
        },
      };
    },

    // Five times faster than real life up to 12.5 s, and then much faster
    wait(root) {
      const [you, before, after] = panels(root);
      const start = 1, limit = 12.5, slow = limit / 5, long = 600, rush = 4.5;
      const servers = [before, after].map((p) => ({ dial: p.one(".dial"), verdict: p.one(".verdict") }));
      const format = (s) => s < 60 ? `${s.toFixed(1)} s` : `${Math.floor(s / 60 + 1e-6)} min`;
      return {
        end: start + slow + rush,
        draw(t) {
          hide(you.one(".bubble"), t < 0.3);
          hide(you.one(".lamp"), t < start);
          const gone = clamp(t - start, 0, slow + rush);
          const quiet = gone <= slow ? gone * 5 : limit + ((gone - slow) / rush) ** 2 * (long - limit);
          servers.forEach((server, fixed) => {
            const s = fixed ? Math.min(quiet, limit) : quiet;
            server.dial.style.setProperty("--turn", String(+Math.min(s / 60, 1).toFixed(3)));
            setText(server.dial.querySelector("b"), format(s));
            const gaveUp = fixed && quiet >= limit;
            setText(server.verdict, t < start ? "" : gaveUp ? "Gave up and answered" : t >= start + slow ? "Still waiting" : "Waiting");
          });
        },
      };
    },

    rooms(root) {
      const [you, before, after] = panels(root);
      const total = 40, start = 0.6, each = 0.12;
      const rooms = before.all(".files i");
      const verdicts = [before, after].map((p) => reveal(p.one(".verdict")));
      return {
        end: start + total * each + 0.6,
        draw(t) {
          const n = clamp(Math.floor((t - start) / each + 1e-6), 0, total);
          setText(you.one(".tally"), String(n));
          rooms.forEach((room, i) => { room.className = i < n ? "late" : ""; });
          setText(before.one(".count"), `${n} sessions left open`);
          verdicts.forEach((show) => show(t >= start + total * each + 0.4));
        },
      };
    },

    letter(root) {
      const [you, before, after] = panels(root);
      const servers = [before, after].map((p) => ({ letter: p.one(".letter"), verdict: reveal(p.one(".verdict")) }));
      return {
        end: 3.6,
        draw(t) {
          hide(you.one(".bubble"), t < 0.5);
          servers.forEach((server) => {
            hide(server.letter, t < 1.8);
            server.verdict(t >= 2.9);
          });
        },
      };
    },
  };

  // Each scene plays once by itself when it comes into view, unless the visitor prefers less motion
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const players = new Map();
  const observer = calm || !("IntersectionObserver" in window) ? null : new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      players.get(entry.target)();
    }
  }, { threshold: 0.45 });

  document.querySelectorAll("[data-scene]").forEach((root) => {
    const { end, draw } = scenes[root.dataset.scene](root);
    let frame = 0;
    const play = () => {
      cancelAnimationFrame(frame);
      const startedAt = performance.now();
      const step = (now) => {
        const t = clamp((now - startedAt) / 1000, 0, end);
        draw(t);
        if (t < end) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };
    players.set(root, play);
    const replay = root.parentElement.querySelector(".replay");
    replay.hidden = false;
    replay.addEventListener("click", play);
    observer?.observe(root);
  });
})();
