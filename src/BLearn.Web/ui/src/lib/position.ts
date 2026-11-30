// Placing popovers next to what opened them, kept inside the window.

/** Below the anchor when it fits, otherwise above. `align` picks which edge of the anchor the popover lines up with. */
export function placeNear(el: HTMLElement, r: DOMRect, align: "left" | "right" = "left", gap = 6) {
  const w = el.offsetWidth, h = el.offsetHeight, pad = 8;
  const left = align === "left" ? r.left : r.right - w;
  el.style.left = Math.max(pad, Math.min(left, innerWidth - w - pad)) + "px";
  el.style.top = (r.bottom + gap + h > innerHeight - pad ? Math.max(pad, r.top - h - gap) : r.bottom + gap) + "px";
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
