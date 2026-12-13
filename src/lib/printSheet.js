import { escapeHtml } from './html';

const SHOTS = ['Free Throw', '2-Point FG', '3-Point FG'];
const BOX_STATS = ['OFF REB', 'DEF REB', 'ASSIST', 'STEAL', 'BLOCK', 'TURNOVER'];
const TALLY_COUNT = 15;
const FOUL_MARKS = [1, 2, 3, 4, 5, 6];

/**
 * Blank three-game sheet for pen-and-paper tracking.
 * Sized to print on one US Letter page inside standard (about 0.5–0.75in) margins.
 * The app prints this markup in the same tab. autoprint is only for a standalone document.
 */
function sheetInnerHtml() {
  const cards = [0, 1, 2].map(() => renderCard()).join('');
  return `<main class="sheet">
    ${cards}
    <p class="footer">Print this sheet to track stats manually during the game.</p>
  </main>`;
}

function sheetCss() {
  return `
    /* One US Letter page with three logs. The sheet is about 8.6in tall, so it
       still fits when the print dialog uses roughly 0.5in to 0.75in margins. */
    @page {
      size: letter portrait;
      margin: 0.5in;
    }

    * { box-sizing: border-box; }

    html {
      color-scheme: only light;
      -webkit-text-size-adjust: 100%;
      text-size-adjust: 100%;
    }

    html, body {
      margin: 0;
      padding: 0;
      background: #fff;
      color: #111;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .sheet {
      display: flex;
      flex-direction: column;
      gap: 0.08in;
      width: 100%;
    }

    .card {
      border: 2px solid #000;
      padding: 0.06in 0.10in 0.05in;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .head-wrap {
      border-bottom: 2px solid #000;
      padding-bottom: 0.03in;
      margin-bottom: 0.045in;
    }

    table { border-collapse: collapse; }

    .head {
      width: 100%;
      table-layout: fixed;
    }

    /* Brand stays on one line; the fill-in fields share the rest and cannot
       grow past the card (table-layout: fixed + overflow: hidden). */
    .col-brand { width: 27%; }
    .col-date { width: 17%; }
    .col-opp { width: 28%; }
    .col-score { width: 16%; }
    .col-wl { width: 12%; }

    .brand, .field {
      vertical-align: bottom;
      line-height: 1;
      padding: 0 0.05in 0.03in 0;
      white-space: nowrap;
      overflow: hidden;
    }

    .brand {
      font-size: 12pt;
      font-weight: 800;
      letter-spacing: -0.045em;
      text-transform: uppercase;
      text-align: left;
    }

    .field {
      font-size: 8pt;
      font-weight: 700;
      text-align: left;
      border-bottom: 1.25px solid #000;
    }

    .shots {
      width: 100%;
      table-layout: fixed;
      margin-bottom: 0.05in;
    }

    .col-shot { width: 0.98in; }

    .shots > thead > tr > th {
      font-size: 7.5pt;
      font-weight: 700;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      text-align: center;
      padding: 0 0.04in 0.025in;
      border-bottom: 1px solid #d1d5db;
      color: #111;
    }

    .shots > thead > tr > th:first-child { text-align: left; padding-left: 0; }

    .shots > tbody > tr > th,
    .shots > tbody > tr > td {
      height: 0.26in;
      vertical-align: middle;
      border-bottom: 1px dotted #d4d4d8;
      padding: 0;
    }

    .shots > tbody > tr > th {
      font-size: 9pt;
      font-weight: 700;
      text-align: left;
      white-space: nowrap;
      padding-right: 0.06in;
    }

    .shots > tbody > tr > td { padding: 0 0.04in; }

    /* 15 equal cells, one row. Circles scale down inside the cell so the last
       dot cannot wrap under the first, and the three shot rows share columns. */
    .dots {
      width: 100%;
      table-layout: fixed;
      border-collapse: separate;
      border-spacing: 0.02in 0;
    }

    .dots td {
      height: auto;
      border: 0;
      padding: 0;
      text-align: center;
      vertical-align: middle;
    }

    .dot {
      display: block;
      width: 82%;
      max-width: 0.15in;
      margin: 0 auto;
      aspect-ratio: 1 / 1;
      border: 1.5px solid;
      border-radius: 50%;
    }

    .dots-make .dot { color: #15803d; border-color: #15803d; }
    .dots-miss .dot { color: #f87171; border-color: #f87171; }

    .stats {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 0.05in;
      margin-bottom: 0.05in;
    }

    .stat, .fouls, .notes {
      border: 1.5px solid #000;
      min-width: 0;
    }

    .stat { height: 0.64in; }

    .stat-label, .box-label {
      font-size: 7pt;
      font-weight: 700;
      text-align: center;
      text-transform: uppercase;
      letter-spacing: 0.02em;
      background: #f3f4f6;
      color: #111;
      line-height: 1.3;
      padding: 0.015in 0.02in;
    }

    .bottom {
      display: grid;
      grid-template-columns: minmax(0, 1.35in) minmax(0, 1fr);
      gap: 0.06in;
    }

    .fouls, .notes { height: 0.58in; }

    .pips {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 0.03in;
      padding: 0.04in 0.05in 0;
    }

    .pip {
      display: flex;
      align-items: center;
      justify-content: center;
      aspect-ratio: 1 / 1;
      max-height: 0.17in;
      width: 100%;
      max-width: 0.17in;
      margin: 0 auto;
      border: 1px solid #000;
      font-size: 7pt;
      font-weight: 700;
      line-height: 1;
    }

    .notes-label {
      font-size: 7.5pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      color: #9ca3af;
      padding: 0.03in 0.06in 0;
    }

    .footer {
      margin: 0;
      padding: 0;
      text-align: center;
      font-size: 8pt;
      line-height: 1.2;
      color: #9ca3af;
    }

    /* On a phone, lay the sheet out at letter width and scale it to the screen.
       Print resets that so the paper still gets the letter layout. */
    @media screen and (max-width: 639px) {
      #hoop-game-sheet {
        width: 8.5in;
        zoom: 0.44;
      }
    }

    @media print {
      html, body, .stat-label, .box-label, .dot {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .sheet-toolbar { display: none !important; }
      #hoop-game-sheet {
        position: absolute;
        left: 0;
        top: 0;
        width: 100%;
        zoom: 1;
      }
    }
  `;
}

/** CSS and body markup for the in-app print view. */
export function gameSheetParts() {
  return { css: sheetCss(), body: sheetInnerHtml() };
}

export function buildGameSheetHtml({ autoprint = true } = {}) {
  const { css, body } = gameSheetParts();
  const printScript = autoprint
    ? '<script>window.onload=function(){window.print();}</script>'
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>HoopStats Game Sheet</title>
  <style>${css}</style>
</head>
<body>
  ${body}
  ${printScript}
</body>
</html>`;
}

function tallyDots(kind) {
  const cells = Array.from({ length: TALLY_COUNT }, () => '<td><span class="dot"></span></td>').join('');
  return `<table class="dots dots-${kind}"><tbody><tr>${cells}</tr></tbody></table>`;
}

function renderCard() {
  const shotRows = SHOTS.map(
    (label) => `
      <tr>
        <th scope="row">${escapeHtml(label)}</th>
        <td class="makes">${tallyDots('make')}</td>
        <td class="misses">${tallyDots('miss')}</td>
      </tr>`
  ).join('');

  const statCells = BOX_STATS.map(
    (stat) => `
      <div class="stat">
        <div class="stat-label">${escapeHtml(stat)}</div>
      </div>`
  ).join('');

  const fouls = FOUL_MARKS.map((n) => `<span class="pip">${escapeHtml(n)}</span>`).join('');

  return `
    <section class="card">
      <div class="head-wrap">
        <table class="head">
          <colgroup>
            <col class="col-brand">
            <col class="col-date">
            <col class="col-opp">
            <col class="col-score">
            <col class="col-wl">
          </colgroup>
          <tbody>
            <tr>
              <th class="brand" scope="row">HoopStats Log</th>
              <td class="field">Date:</td>
              <td class="field">Opponent:</td>
              <td class="field">Score:</td>
              <td class="field">W / L</td>
            </tr>
          </tbody>
        </table>
      </div>
      <table class="shots">
        <colgroup>
          <col class="col-shot">
          <col>
          <col>
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Shot Type</th>
            <th scope="col">Makes (Tally)</th>
            <th scope="col">Misses (Tally)</th>
          </tr>
        </thead>
        <tbody>
          ${shotRows}
        </tbody>
      </table>
      <div class="stats">
        ${statCells}
      </div>
      <div class="bottom">
        <div class="fouls">
          <div class="box-label">Fouls</div>
          <div class="pips">${fouls}</div>
        </div>
        <div class="notes">
          <div class="notes-label">Game Notes</div>
        </div>
      </div>
    </section>`;
}

