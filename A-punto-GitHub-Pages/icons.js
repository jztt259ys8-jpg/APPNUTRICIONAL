// Lucide-style interface glyphs. See LICENSE-LUCIDE.md.
const paths = {
  calendar: '<path d="M8 2v4m8-4v4M3 10h18"/><rect x="3" y="4" width="18" height="18" rx="2"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/><path d="M8 7h8m-8 4h5"/>',
  basket: '<path d="m4 11 4-7m12 7-4-7M2 11h20m-18 0 1.8 8.1A2 2 0 0 0 7.75 21h8.5a2 2 0 0 0 1.95-1.9L20 11m-10 4v2m4-2v2"/>',
  chart: '<path d="M3 3v18h18M8 16v-4m5 4V7m5 9v-7"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
  moon: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.017.617.46.402.803a6.5 6.5 0 0 0 8.268 8.268c.344-.215.82-.003.803.401Z"/>',
  sparkles: '<path d="M9.94 14.34 9 17l-.94-2.66a2 2 0 0 0-1.21-1.21L4 12l2.85-1.13a2 2 0 0 0 1.21-1.21L9 7l.94 2.66a2 2 0 0 0 1.21 1.21L14 12l-2.85 1.13a2 2 0 0 0-1.21 1.21ZM18 3v6m-3-3h6m-3 9v4m-2-2h4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  coffee: '<path d="M10 2v2m4-2v2M3 22h18M4 7h15a1 1 0 0 1 0 6h-2"/><path d="M4 7h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Z"/>',
  utensils: '<path d="M3 2v7a4 4 0 0 0 8 0V2M7 2v20m14 0V2c-3 0-5 3.4-5 7v4h5"/>',
  night: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.017.617.46.402.803a6.5 6.5 0 0 0 8.268 8.268c.344-.215.82-.003.803.401Z"/><path d="M18 3v4m-2-2h4"/>',
  check: '<path d="m20 6-11 11-5-5"/>',
  pencil: '<path d="m14.5 5.5 4 4M4 20l4-.8L20 7a2.8 2.8 0 0 0-4-4L4 15l-1 5Z"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  wallet: '<rect width="20" height="14" x="2" y="6" rx="2"/><path d="M2 8a2 2 0 0 1 2-2l14-3m4 8h-4a2 2 0 1 0 0 4h4m-4-2h.01"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  store: '<path d="M3 11h18l-2-6H5l-2 6Zm0 0v2a2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0v-2M5 15v6h14v-6m-9 6v-4h4v4"/>',
  trash: '<path d="M3 6h18m-2 0-1 14H6L5 6m4 0V3h6v3m-5 4v6m4-6v6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4m4 5v5H4v-5"/>',
  upload: '<path d="M12 16V4M8 8l4-4 4 4m4 9v4H4v-4"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  share: '<path d="M12 14V3m-4 4 4-4 4 4M7 11H4v10h16V11h-3"/>',
};

export function icon(name, extra = '') {
  return '<svg class="icon ' + extra + '" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + paths[name] + '</svg>';
}
