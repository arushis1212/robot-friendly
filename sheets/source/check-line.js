// Draws the 100 mm check line at the foot of every page.
// One SVG unit is one millimetre, so the line is exactly 100 mm long when printed at actual size.
const CHECK_LINE_MM = 100;
document.querySelectorAll('.check').forEach((box) => {
  const ticks = Array.from({ length: 11 }, (_, i) => {
    const height = i % 5 === 0 ? 3 : 1.6;
    return `<line x1="${1 + i * 10}" y1="${4 - height}" x2="${1 + i * 10}" y2="4"/>`;
  }).join('');
  const note = box.dataset.note ? ` ${box.dataset.note}` : '';
  box.innerHTML = `
    <svg width="${CHECK_LINE_MM + 2}mm" height="6mm" viewBox="0 0 ${CHECK_LINE_MM + 2} 5" preserveAspectRatio="xMinYMin"
      stroke="#000" stroke-width="0.3"><line x1="1" y1="4" x2="${CHECK_LINE_MM + 1}" y2="4"/>${ticks}</svg>
    <p><b>Print at actual size, 100 percent.</b> This line must measure 100 mm (3&nbsp;15/16&nbsp;in).${note}</p>`;
});
