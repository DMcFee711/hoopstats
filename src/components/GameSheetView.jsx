import { gameSheetParts } from '../lib/printSheet';

/**
 * Same-tab game sheet. Printing uses window.print() on this page so browsers
 * do not treat it as a popup.
 */
const GameSheetView = ({ onClose, onPrint }) => {
  const { css, body } = gameSheetParts();
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <div className="sheet-toolbar sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 py-2.5 print:hidden">
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-bold text-slate-600">Back</button>
        <p className="text-sm font-bold text-slate-800">Game Sheet</p>
        <button type="button" onClick={onPrint} className="rounded-xl bg-orange-600 px-3.5 py-2 text-sm font-bold text-white">Print</button>
      </div>
      <style>{css}</style>
      <div id="hoop-game-sheet" dangerouslySetInnerHTML={{ __html: body }} />
    </div>
  );
};

export default GameSheetView;
