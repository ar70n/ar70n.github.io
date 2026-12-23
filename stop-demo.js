// Plays the "Stop didn't stop" scene: one press of Stop, and what the server does before and after the fix.
// Without this script the page shows the final state, which is already in the HTML.
(() => {
  const demo = document.getElementById("stop-demo");
  const replay = document.getElementById("stop-replay");
  if (!demo || !replay) return;

  const TOTAL = 60;      // files to search
  const AT_STOP = 24;    // files read when Stop is pressed
  // Seconds
  const START = 1;
  const PER_FILE = 0.11;
  const STOP = START + AT_STOP * PER_FILE;
  const PAUSE = 0.9;     // both servers hold here, so the press is noticed
  const END = STOP + PAUSE + (TOTAL - AT_STOP) * PER_FILE;

  const reply = demo.querySelector("[data-reply]");
  const stop = demo.querySelector("[data-stop]");
  const stopLabel = stop.querySelector("b");
  const servers = [...demo.querySelectorAll("[data-server]")].map((el) => ({
    fixed: el.dataset.server === "after",
    files: [...el.querySelectorAll(".files i")],
    count: el.querySelector(".count"),
    verdict: el.querySelector(".verdict"),
  }));

  const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };

  function filesRead(t, fixed) {
    if (t < STOP) return Math.max(0, Math.floor((t - START) / PER_FILE));
    if (fixed) return AT_STOP;
    const late = Math.floor((t - STOP - PAUSE) / PER_FILE + 1e-6);
    return Math.min(TOTAL, AT_STOP + Math.max(0, late));
  }

  function draw(t) {
    const stopped = t >= STOP;
    setText(reply, stopped ? "Search stopped." : t < START ? "…" : "Searching…");
    setText(stopLabel, stopped ? "You pressed Stop" : "Stop");
    stop.classList.toggle("pressed", stopped);
    stop.classList.toggle("press", stopped && t < STOP + 0.2);

    for (const server of servers) {
      const read = filesRead(t, server.fixed);
      server.files.forEach((file, i) => {
        file.className = i >= read ? "" : i < AT_STOP ? "read" : "late";
      });
      setText(server.count, `${read} of ${TOTAL} files read`);
      const late = read - AT_STOP;
      setText(server.verdict, !stopped ? "" : server.fixed ? "It stopped when you did"
        : late > 0 ? `${late} of them after you pressed Stop` : "");
    }
  }

  let frame = 0;
  function play() {
    cancelAnimationFrame(frame);
    const startedAt = performance.now();
    const step = (now) => {
      const t = Math.max(0, (now - startedAt) / 1000);
      draw(Math.min(t, END));
      if (t < END) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  replay.hidden = false;
  replay.addEventListener("click", play);

  // Plays once by itself when it comes into view, unless the visitor prefers less motion
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm || !("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    play();
  }, { threshold: 0.6 });
  observer.observe(demo.querySelector(".panel.before"));
})();
