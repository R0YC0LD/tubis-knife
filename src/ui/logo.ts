const NS = 'http://www.w3.org/2000/svg';

/** Wordmark: painted-sign lettering with a hard ink shadow, and a knife driven through the I. */
export function logo(): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 600 260');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Tubis Knife');
  svg.classList.add('logo');
  svg.innerHTML = `
    <g font-family="Ultra, Georgia, serif" font-size="132" text-anchor="middle">
      <text x="306" y="158" fill="#101923">TUBIS</text>
      <text x="300" y="150" fill="#F4E6C9" stroke="#101923" stroke-width="5" paint-order="stroke">TUBIS</text>
    </g>
    <g transform="translate(372 18) rotate(24)">
      <path d="M0 0 L13 30 L14 110 L-14 110 L-13 30 Z" fill="#D9DCD6" stroke="#101923" stroke-width="4" stroke-linejoin="round"/>
      <path d="M0 0 L0 110 L-14 110 L-13 30 Z" fill="#FFFFFF" opacity="0.55"/>
      <rect x="-24" y="108" width="48" height="12" rx="4" fill="#E9B949" stroke="#101923" stroke-width="4"/>
      <rect x="-11" y="120" width="22" height="70" rx="6" fill="#8E2F22" stroke="#101923" stroke-width="4"/>
      <path d="M-11 132 L11 140 M-11 146 L11 154 M-11 160 L11 168 M-11 174 L11 182" stroke="#E9B949" stroke-width="4"/>
    </g>
    <g transform="translate(300 214)">
      <path d="M-170 -30 L170 -30 L190 0 L170 30 L-170 30 L-190 0 Z" fill="#102D38" stroke="#101923" stroke-width="5"/>
      <path d="M-160 -21 L160 -21 L176 0 L160 21 L-160 21 L-176 0 Z" fill="none" stroke="#E9B949" stroke-width="2" opacity="0.7"/>
      <text y="13" fill="#E87339" font-family="Chivo, sans-serif" font-weight="900" font-size="38" letter-spacing="18" text-anchor="middle">KNIFE</text>
    </g>`;
  return svg;
}
