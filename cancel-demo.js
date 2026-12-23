// Plays the mcp-remote cancellation bug, before and after the fix, on one shared clock.
// Without this script the page shows both lanes at their final state.
(() => {
  const demo = document.getElementById("cancel-demo");
  const replay = document.getElementById("cancel-replay");
  if (!demo || !replay) return;

  // Seconds
  const REQUEST = 0.4;   // the request leaves the client
  const HOP = 0.8;       // one hop between two boxes
  const START = REQUEST + 2 * HOP;
  const CANCEL = 3.4;    // the client cancels
  const BRIDGE = CANCEL + HOP;
  const ARRIVE = BRIDGE + HOP;
  const JOB = 6;         // how long the whole job takes
  const END = START + JOB + 0.4;

  const lanes = [...demo.querySelectorAll(".lane")].map((el) => ({
    fixed: el.dataset.lane === "after",
    wires: [...el.querySelectorAll(".wire")],
    packets: [...el.querySelectorAll(".packet")],
    bar: el.querySelector(".work-bar i"),
    status: el.querySelector(".lane-status"),
    final: el.querySelector(".lane-status").textContent,
  }));

  function movePacket(packet, t, requestAt, cancelAt) {
    const cancel = t >= cancelAt;
    const progress = (t - (cancel ? cancelAt : requestAt)) / HOP;
    packet.classList.toggle("cancel", cancel);
    packet.style.left = `${Math.min(Math.max(progress, 0), 1) * 100}%`;
    packet.style.opacity = progress > 0 && progress < 1 ? 1 : 0;
  }

  function statusAt(lane, t) {
    if (t < START) return "The client sends a request.";
    if (t < CANCEL) return "The server starts working on it.";
    if (t < BRIDGE) return "The client cancels.";
    if (lane.fixed) return t < ARRIVE ? "The bridge closes the response stream." : lane.final;
    if (t < ARRIVE) return "The bridge posts a cancellation note.";
    return t < START + JOB ? "The server ignores the note and carries on." : lane.final;
  }

  function draw(t) {
    for (const lane of lanes) {
      movePacket(lane.packets[0], t, REQUEST, CANCEL);
      movePacket(lane.packets[1], t, REQUEST + HOP, BRIDGE);
      const until = lane.fixed ? Math.min(t, ARRIVE) : t;
      lane.bar.style.transform = `scaleX(${Math.min(Math.max((until - START) / JOB, 0), 1)})`;
      lane.wires[1].classList.toggle("closed", lane.fixed && t >= ARRIVE);
      const text = statusAt(lane, t);
      if (lane.status.textContent !== text) lane.status.textContent = text;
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
  draw(END);

  // Plays once by itself when it comes into view, unless the visitor prefers less motion
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm || !("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    play();
  }, { threshold: 0.5 });
  observer.observe(demo.querySelector(".lanes"));
})();
