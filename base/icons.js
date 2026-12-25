const ico = d => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="var(--ico,2.2)" aria-hidden="true">${d}</svg>`;
export const I = {
  phone: ico('<path d="M5 3h4l2 5.5-2.6 1.7a12 12 0 0 0 5.4 5.4l1.7-2.6L21 15v4a2 2 0 0 1-2.2 2A17 17 0 0 1 3 5.2a2 2 0 0 1 2-2.2z"/>'),
  heart: ico('<path d="M12 20.5 3.8 12.3a5 5 0 0 1 7.1-7.1L12 6.3l1.1-1.1a5 5 0 0 1 7.1 7.1z"/>'),
  bag: ico('<path d="M4 8h16v13H4zM8 8V7a4 4 0 0 1 8 0v1"/>'), close: ico('<path d="m5 5 14 14M19 5 5 19"/>'),
  search: ico('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5.5 5.5"/>'), filter: ico('<path d="M3 7h18M6 12h12M10 17h4"/>'),
  left: ico('<path d="M20 12H5m7-7-7 7 7 7"/>'), right: ico('<path d="M4 12h15m-7-7 7 7-7 7"/>'), minus: ico('<path d="M5 12h14"/>'), plus: ico('<path d="M5 12h14M12 5v14"/>'),
  drag: ico('<path d="m8 6-6 6 6 6M16 6l6 6-6 6"/>'), copy: ico('<path d="M8 8h12v12H8zM16 8V4H4v12h4"/>'), scale: ico('<path d="M5 20V9M12 20V4M19 20v-7"/>'), check: ico('<path d="m4 12 6 6L20 6"/>')
};
