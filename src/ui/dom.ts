import { playSfx, type SfxId } from '../audio/sfx';

type Child = Node | string | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, unknown> = {},
  ...children: (Child | Child[])[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    else if (k === 'html') el.innerHTML = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return el;
}

/** Button that plays a UI sound and never lets the press fall through to the game canvas. */
export function btn(label: Child | Child[], onClick: () => void, opts: { class?: string; sfx?: SfxId; disabled?: boolean; title?: string; testid?: string } = {}): HTMLButtonElement {
  const b = h('button', { class: `btn ${opts.class ?? ''}`.trim(), type: 'button', disabled: opts.disabled, title: opts.title, 'data-testid': opts.testid }, ...(Array.isArray(label) ? label : [label]));
  b.addEventListener('pointerdown', (e) => e.stopPropagation());
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    if (b.disabled) return;
    playSfx(opts.sfx ?? 'uiTap');
    onClick();
  });
  return b;
}

export function icon(name: 'back' | 'gear' | 'chart' | 'blade' | 'calendar' | 'shelf' | 'medal' | 'grid' | 'share' | 'play' | 'coin'): SVGSVGElement {
  const paths: Record<string, string> = {
    back: 'M15 5 L8 12 L15 19',
    gear: 'M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M4.9 4.9l2.1 2.1 M17 17l2.1 2.1 M4.9 19.1L7 17 M17 7l2.1-2.1',
    chart: 'M4 20V10 M10 20V4 M16 20v-7 M22 20H2',
    blade: 'M5 19 L16 8 L19 5 L18 9 L7 20 Z M5 19 l-2 2',
    calendar: 'M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5',
    shelf: 'M3 20h18 M5 20V9 M10 20V5 M15 20V11 M19 20V7',
    medal: 'M8 3l4 7 4-7 M12 21a5 5 0 1 0 0-10a5 5 0 1 0 0 10',
    grid: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
    share: 'M12 3v12 M7 8l5-5 5 5 M5 14v6h14v-6',
    play: 'M8 5l11 7-11 7z',
    coin: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M12 7l2 5-2 5-2-5z',
  };
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('ico');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', paths[name]);
  svg.append(p);
  return svg;
}

export function toast(text: string, ms = 2400): void {
  const host = document.getElementById('toasts');
  if (!host) return;
  const el = h('div', { class: 'toast', role: 'status' }, text);
  host.append(el);
  requestAnimationFrame(() => el.classList.add('in'));
  window.setTimeout(() => {
    el.classList.remove('in');
    window.setTimeout(() => el.remove(), 300);
  }, ms);
}
