# ar70n.github.io

Personal website of Antonio Moroño Moreno. Plain HTML, CSS and JavaScript with no build step.

Run it locally:

```bash
python -m http.server 4173
```

GitHub Pages serves the `main` branch directly: pushing a change updates the site.

`mcp-fixes/` replays the fixed bugs. To add one: an article in its `index.html` with the final state, and a scene in `scenes.js` that draws every moment up to it.

`strategy-desk/` is generated every day. Do not edit it by hand: the next update overwrites it. The portfolio is public; the other tabs are encrypted and open with a password.
