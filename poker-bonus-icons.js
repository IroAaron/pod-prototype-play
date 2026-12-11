// Small prop illustrations in the same warm, outlined style as the game's relics.
const props = {
  cramp:'<path fill="#e7bc8f" d="M20 8h18l-2 20 10 10-7 11-18-15z"/><path fill="#bd638b" d="m22 29 14-5 6 10-14 7z"/><path fill="#eee1c4" d="m27 41 13-5 12 13-6 8-22-1z"/><path stroke="#ffe37e" d="m8 17 8 6-9 7m41-17-5 7 10 3"/>',
  alibi:'<path fill="#e5d1a3" d="M13 8h34v48H13z"/><circle fill="#bd8863" cx="30" cy="25" r="8"/><path fill="#718ca6" d="M20 43v-5q10-13 20 0v5z"/><path stroke="#70daae" stroke-width="5" d="m35 48 7 5 13-16"/>',
  interrogation:'<path fill="#465271" d="m23 10 20 4-4 9-20-4zM12 46h41v9H12z"/><path stroke="#d1b17c" stroke-width="5" d="m26 22-9 24m13-34-11-7"/><path fill="#ffe29a" d="m25 24 13 2 16 18H14z"/><path stroke="#a85778" d="M35 37v3m0 6v1"/>',
  bounty:'<path fill="#e8c98a" d="m11 7 10 3 10-3 10 3 11-3-3 48-9-2-9 3-10-3-11 2z"/><path fill="#bd6d43" d="m31 17 5 8 9 1-7 6 2 9-9-5-8 5 1-9-7-6 10-1z"/><path stroke="#8e693f" d="M20 48h22"/>',
  ambush:'<path fill="#927054" d="M10 28h44v24H10z"/><path fill="#6a4439" d="m14 18 40 18-6 11-40-17z"/><path fill="#eee3b9" d="m20 14 3-7 5 2-2 7zm19 3 3-8 5 3-3 7z"/><path stroke="#e98171" stroke-width="4" d="m20 39 22 9m-19 1 16-12"/>',
  retake:'<path fill="#7f81ad" d="M10 25h44v28H10z"/><path fill="#ead7ab" d="m8 18 43-9 3 11-44 9z"/><path stroke="#50475e" stroke-width="5" d="m16 16 7 10m7-13 7 10m7-13 7 10"/><path stroke="#ffe086" stroke-width="4" d="M24 42q14-15 21 1m-8-1h9v-9"/>',
  secondwind:'<path fill="#bd7651" d="M18 10h28v16c0 18-28 18-28 0zM28 41h8v9h-8zM19 51h26v6H19z"/><path stroke="#e6bd69" stroke-width="5" d="M18 15H9v10q0 9 13 9m24-19h9v10q0 9-13 9"/><path fill="#ffe99a" d="m31 16 4 6 7 1-6 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
  hero:'<path fill="#6d8bd2" d="m10 14 22-7 22 7-2 24-20 18L12 38z"/><path fill="#ffe189" d="m32 15 4 10 12 1-9 7 3 11-10-6-10 6 3-11-9-7 12-1z"/>',
  dawn:'<circle fill="#ffd877" cx="32" cy="32" r="15"/><path fill="#9b7ba7" d="M7 43h50v13H7z"/><path stroke="#f2c879" d="M32 7v6M12 17l5 4m30-4-5 4M6 32h6m40 0h6"/>',
  fear:'<path fill="#b994ce" d="M13 31C8 0 54 0 51 31l-1 23-9-6-9 7-9-7-10 6z"/><ellipse fill="#4c365e" cx="25" cy="25" rx="4" ry="6"/><ellipse fill="#4c365e" cx="41" cy="25" rx="4" ry="6"/><ellipse fill="#603d68" cx="33" cy="41" rx="5" ry="7"/>',
  blessing:'<path fill="#d4b987" d="M12 16h40v36H12z"/><path fill="#8d7aa6" d="m32 12 20 4v36l-20-5-20 5V16z"/><path stroke="#ffe69b" stroke-width="5" d="M33 20v20m-7-14h14"/>',
  curse:'<path fill="#88569a" d="m32 7 22 16-9 30H19L10 23z"/><path stroke="#f2c5dc" stroke-width="4" d="m19 23 25 17m0-17L20 40M32 17v29"/><circle fill="#f6ca7b" cx="32" cy="31" r="6"/>',
  radiation:'<circle fill="#e9c45b" cx="32" cy="32" r="25"/><path fill="#66507f" d="m30 29-9-16q-12 6-12 18h19zm6 3h19q0-14-12-20l-9 17zm-6 5-10 16q12 7 24 0L34 36z"/><circle fill="#6a4b77" cx="32" cy="32" r="5"/>',
  stage:'<path fill="#aa426e" d="M9 10h46v37H9z"/><path fill="#f1749c" d="M9 10h17l-6 28-11 9zm46 0H38l6 28 11 9z"/><path fill="#ffdc72" d="m32 19 4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z"/><path fill="#bc7a32" d="M6 48h52v7H6z"/>',
  cash:'<path fill="#985a2e" d="M10 25h44v29H10z"/><path fill="#db8d3f" d="m10 25 7-13h30l7 13z"/><path fill="#ffe08a" d="M10 29h44v6H10zM28 24h8v30h-8z"/><path fill="#ffd166" d="M24 20c-18-2-13-18-3-13 7 3 11 15 11 15S37 4 45 7c10 5 1 15-13 15z"/><path fill="#fff0b5" d="M27 29h10v12H27z"/>',
  tickets:'<path fill="#f0ab6f" d="m7 16 23-5 4 20c2 12-8 19-15 16C7 42 9 31 7 16z"/><path fill="#b39aee" d="m31 20 23-6 3 20c1 12-7 19-15 17-10-3-10-18-11-31z"/><path stroke="#51324f" fill="none" d="m14 24 4-1m7-1 3-1m-11 13q5 5 10-2m10-4 4-1m7-1 3-1m-11 14q5-5 10-1"/>',
  cheer:'<path fill="#df5667" d="m20 30-9 6-2 13 16-6m12-5 5 15 11-9-1-14"/><path fill="#efe0c8" d="M19 32C24 15 35 9 53 8c0 18-6 29-23 34z"/><circle fill="#63c5eb" cx="39" cy="22" r="7"/><path fill="#ffcc60" d="m21 40 5 5-15 10z"/><path stroke="#fff2b5" d="m9 20 5-2m-1-9 3 4M42 56l-1-5"/>',
  tax:'<path fill="#f6e7bf" d="m14 8 6 4 6-4 6 4 6-4 6 4 6-4v47l-6-4-6 4-6-4-6 4-6-4-6 4z"/><path stroke="#bd9d6c" d="M23 20h18m-18 7h12m-12 7h18"/><circle fill="#c64b5d" cx="39" cy="43" r="12"/><path stroke="#ffe2ba" stroke-width="4" d="M33 43h12"/>',
  pickpocket:'<path fill="#f17a4c" d="m31 9 18 40H14z"/><path fill="#fff0ce" d="m25 22 5-11 5 11zm-5 11h20l4 9H16z"/><path fill="#9677c1" d="M8 48h48v8H8z"/><path stroke="#ffd39c" d="m12 17 5 3m30-3 5-3"/>',
  jinx:'<path fill="#7f79b0" d="M12 25c-5-15 14-21 21-11 13-8 27 7 18 17H15c-8 0-9-5-3-6z"/><path fill="#f1bc61" d="M14 38h9v17h-9zm13 6h9v11h-9zm13 5h9v6h-9z"/><path fill="none" stroke="#f17a8c" stroke-width="4" d="m16 32 11 6 9-2 12 9m-1-8 2 9-9-1"/>',
};
export function pokerBonusIcon(kind) {
  return `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#392237" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><g>${props[kind]||props.stage}</g></svg>`;
}
