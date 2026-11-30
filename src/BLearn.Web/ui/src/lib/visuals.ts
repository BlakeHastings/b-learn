// Visuals: agent-written SVG explanations, played in a sandbox.
// Each visual runs in an iframe with an opaque origin (sandbox="allow-scripts", no allow-same-origin) and a CSP that
// blocks all network access, so agent-written content can neither read this page nor reach the API. The frame gets
// only the SVG, theme colours and a small trusted player; it reports its height, step and errors by postMessage.

const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; worker-src 'none'; frame-src 'none'; media-src 'none'";

const CSS = `html,body{margin:0;overflow:hidden;background:transparent;color:var(--bl-fg);font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif}
body>svg{display:block;width:100%;max-width:640px;height:auto;margin:0 auto}
[data-caption]{display:none}
:where(svg[data-steps] [data-step]){opacity:0;transition:opacity .45s ease}
:where(svg[data-steps] [data-step].bl-on){opacity:1}
.bl-bar{display:flex;align-items:center;gap:8px;padding:8px 2px 2px;font-size:13px;color:var(--bl-muted)}
.bl-bar button{border:1px solid var(--bl-line);background:var(--bl-bg);color:var(--bl-fg);border-radius:6px;padding:2px 10px;font:inherit;cursor:pointer}
.bl-bar button:hover:not(:disabled){border-color:var(--bl-accent)}
.bl-bar button:disabled{opacity:.4;cursor:default}
.bl-cap{flex:1;color:var(--bl-fg)}
.bl-count{font-variant-numeric:tabular-nums;min-width:3.2em;text-align:center}
.bl-reduced *{animation-duration:.001s!important;animation-iteration-count:1!important;transition-duration:.001s!important}`;

const PLAYER = `(() => {
  const post = m => parent.postMessage(m, "*");
  window.addEventListener("error", e => post({ type: "bl-error", message: String(e.message || "error") }));
  const svg = document.querySelector("body > svg"), bar = document.querySelector(".bl-bar");
  if (!svg) return;
  const steps = Math.max(0, ...[...svg.querySelectorAll("[data-step]")].map(e => +e.getAttribute("data-step") || 0));
  const caption = n => (svg.querySelector('[data-caption="' + n + '"]') || {}).textContent || "";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) document.documentElement.classList.add("bl-reduced");
  let cur = 0;
  function show(n) {
    cur = n;
    svg.setAttribute("data-current-step", n);
    svg.querySelectorAll("[data-step]").forEach(e => { const s = +e.getAttribute("data-step"); e.classList.toggle("bl-on", s <= n); e.classList.toggle("bl-now", s === n); });
    if (steps) {
      bar.querySelector(".bl-cap").textContent = caption(n).trim();
      bar.querySelector(".bl-count").textContent = n + " / " + steps;
      bar.querySelector("[data-prev]").disabled = n <= 1;
      bar.querySelector("[data-next]").disabled = n >= steps;
      post({ type: "bl-step", n });
    }
  }
  function replay() {
    (svg.getAnimations ? svg.getAnimations({ subtree: true }) : []).forEach(a => { a.cancel(); a.play(); });
    if (svg.setCurrentTime) svg.setCurrentTime(0);
    if (steps) show(1);
  }
  if (steps) {
    svg.setAttribute("data-steps", steps);
    bar.innerHTML = '<button data-prev aria-label="Previous step">&lsaquo;</button><span class="bl-count"></span><button data-next aria-label="Next step">&rsaquo;</button><span class="bl-cap"></span><button data-replay>Replay</button>';
  } else bar.innerHTML = '<span class="bl-cap"></span><button data-replay>Replay</button>';
  bar.addEventListener("click", e => {
    if (e.target.closest("[data-prev]")) show(Math.max(1, cur - 1));
    if (e.target.closest("[data-next]")) show(Math.min(steps, cur + 1));
    if (e.target.closest("[data-replay]")) replay();
  });
  document.addEventListener("keydown", e => {
    if (!steps) return;
    if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); show(Math.min(steps, cur + 1)); }
    if (e.key === "ArrowLeft") { e.preventDefault(); show(Math.max(1, cur - 1)); }
  });
  show(steps ? Math.min(steps, Math.max(1, +document.body.getAttribute("data-start") || 1)) : 0);
  const report = () => post({ type: "bl-height", h: Math.ceil(document.documentElement.scrollHeight) });
  new ResizeObserver(report).observe(document.body);
  report();
})();`;

/** The page's theme colours, passed into each frame so visuals match light and dark mode. */
export function themeVars(): string {
  const cs = getComputedStyle(document.documentElement), v = (n: string) => cs.getPropertyValue(n).trim();
  const map: Record<string, string> = {
    "--bl-fg": "--ink", "--bl-bg": "--panel", "--bl-muted": "--muted", "--bl-line": "--line", "--bl-soft": "--soft", "--bl-accent": "--accent",
    "--bl-c1": "--down", "--bl-c2": "--lateral", "--bl-c3": "--up", "--bl-c4": "--warn", "--bl-c5": "--bad",
  };
  return Object.entries(map).map(([k, from]) => `${k}:${v(from)}`).join(";");
}

/** The sandboxed document for one visual: CSP first, theme colours, the agent's SVG, then the trusted player. */
export function visualDoc(svg: string, startStep: number | undefined, theme: string): string {
  return `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="${CSP}"><meta charset="utf-8">`
    + `<style>:root{${theme}}${CSS}</style></head><body data-start="${startStep || 1}">${svg}<div class="bl-bar"></div>`
    + `<script>${PLAYER}<\/script></body></html>`;
}

// Re-renders rebuild the note (and reload frames), so remember each visual's step.
export const visualSteps = new Map<string, number>();
