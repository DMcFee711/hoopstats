import { escapeHtml } from './html';

/** Open a printable blank game sheet in a new window. */
export function printGameSheet() {
  const w = window.open('', '_blank');
  if (!w) return false; // pop-up blocked
  const html = `
    <html>
    <head>
      <title>HoopStats Game Sheet</title>
      <script src="https://cdn.tailwindcss.com"></script>
      <style>
         @media print {
            body { -webkit-print-color-adjust: exact; }
            .page-break { page-break-after: always; }
         }
         .circle { width: 14px; height: 14px; border: 1px solid #999; border-radius: 50%; display: inline-block; margin-right: 4px; }
      </style>
    </head>
    <body class="bg-white text-black p-8 font-sans">

      ${[1, 2]
        .map(
          () => `
        <div class="border-2 border-black p-4 mb-8">
           <div class="flex justify-between items-end border-b-2 border-black pb-2 mb-4">
              <div>
                  <h1 class="text-2xl font-black uppercase tracking-tighter">HoopStats Log</h1>
              </div>
              <div class="flex gap-8 text-sm font-bold">
                 <div class="w-32 border-b border-black">Date:</div>
                 <div class="w-48 border-b border-black">Opponent:</div>
                 <div class="w-24 border-b border-black">Score:</div>
                 <div class="w-16 border-b border-black">W / L</div>
              </div>
           </div>

           <div class="mb-4">
              <div class="flex text-xs font-bold uppercase border-b border-gray-300 mb-1">
                  <div class="w-24">Shot Type</div>
                  <div class="flex-1 text-center">Makes (Tally)</div>
                  <div class="flex-1 text-center">Misses (Tally)</div>
              </div>
              ${
                [
                  { l: 'Free Throw', s: '1pt' },
                  { l: '2-Point FG', s: '2pt' },
                  { l: '3-Point FG', s: '3pt' },
                ]
                  .map(
                    (r) => `
                  <div class="flex items-center py-2 border-b border-dotted border-gray-300">
                      <div class="w-24 font-bold text-sm">${escapeHtml(r.l)}</div>
                      <div class="flex-1 px-2 leading-loose text-green-700">
                         ${Array(15).fill('<div class="circle border-green-600"></div>').join('')}
                      </div>
                      <div class="flex-1 px-2 leading-loose text-red-400">
                         ${Array(15).fill('<div class="circle border-red-300"></div>').join('')}
                      </div>
                  </div>
              `
                  )
                  .join('')
              }
           </div>

           <div class="grid grid-cols-6 gap-2 mb-4">
              ${
                ['OFF REB', 'DEF REB', 'ASSIST', 'STEAL', 'BLOCK', 'TURNOVER']
                  .map(
                    (stat) => `
                 <div class="border border-black h-24 p-1">
                    <div class="text-[10px] font-bold text-center uppercase bg-gray-100 mb-1">${escapeHtml(stat)}</div>
                 </div>
              `
                  )
                  .join('')
              }
           </div>

           <div class="grid grid-cols-4 gap-4">
               <div class="col-span-1 border border-black h-16 p-1">
                   <div class="text-[10px] font-bold text-center uppercase bg-gray-100">FOULS</div>
                   <div class="flex justify-center gap-1 mt-2">
                      ${[1, 2, 3, 4, 5, 6]
                        .map(
                          (n) =>
                            `<div class="w-4 h-4 border border-black text-[9px] text-center leading-3">${escapeHtml(n)}</div>`
                        )
                        .join('')}
                   </div>
               </div>
               <div class="col-span-3 border border-black h-16 p-1">
                   <div class="text-[10px] font-bold uppercase text-gray-400">Game Notes</div>
               </div>
           </div>
        </div>
      `
        )
        .join('')}

      <div class="text-center text-xs text-gray-400 mt-4">Print this sheet to track stats manually during the game.</div>

      <script>
        window.onload = function() { window.print(); }
      </script>
    </body>
    </html>
  `;
  w.document.write(html);
  w.document.close();
  return true;
}
