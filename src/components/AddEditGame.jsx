import React, { useState } from 'react';
import { Undo2, ArrowLeft, Lock } from 'lucide-react';
import GamedayPassModal from './GamedayPassModal';
import { ONE_PLAYER_PER_GAME } from '../lib/players';

/**
 * Full-screen Add / Edit Game view.
 * Supports Manual Entry and Quick Tap modes.
 */
const AddEditGame = ({
  editingGame,
  videoUrlError,
  formData,
  entryMode,
  historyStack,
  onBack,
  onSave,
  onInput,
  onSetEntryMode,
  onIncrementStat,
  onUndo,
  hasGamedayAccess = false,
  user = null,
  trackedPlayerName = '',
}) => {
  const [isPassModalOpen, setIsPassModalOpen] = useState(false);
  // Quick Tap is a Gameday Pass feature; without access always fall back to Manual Entry.
  const mode = entryMode === 'live' && !hasGamedayAccess ? 'manual' : entryMode;

  return (
    <div className="min-h-screen bg-slate-50 text-gray-800 font-sans flex flex-col">
      {/* Sticky Header */}
      <div className="bg-white border-b sticky top-0 z-20 safe-top">
        <div className="flex items-center justify-between px-3 py-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 text-slate-600 font-medium px-2 py-2 -ml-1 rounded-lg active:bg-slate-100"
          >
            <ArrowLeft size={20} />
            <span className="text-sm">Back</span>
          </button>
          <h1 className="font-bold text-lg">{editingGame ? 'Edit Game' : 'Add Game'}</h1>
          <button
            type="button"
            onClick={onSave}
            className="bg-orange-600 text-white font-bold px-4 py-2 rounded-lg text-sm active:bg-orange-700"
          >
            Save
          </button>
        </div>
      </div>

      <form onSubmit={onSave} className="flex-1 overflow-y-auto p-4 space-y-5 pb-10">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950">
          {trackedPlayerName ? (
            <>Logging this game for <span className="font-bold">{trackedPlayerName}</span>. </>
          ) : null}
          {ONE_PLAYER_PER_GAME}
        </div>

        {/* Basic Info */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Date</label>
            <input required type="date" name="date" value={formData.date} onChange={onInput} className="w-full border border-slate-200 rounded-xl p-3 mt-1 text-base bg-white" />
          </div>
          <div>
            <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Opponent</label>
            <input required type="text" name="opponent" value={formData.opponent} onChange={onInput} className="w-full border border-slate-200 rounded-xl p-3 mt-1 text-base bg-white" />
          </div>
          <div>
            <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Result</label>
            <select name="result" value={formData.result} onChange={onInput} className="w-full border border-slate-200 rounded-xl p-3 mt-1 text-base bg-white">
              <option value="W">Win</option>
              <option value="L">Loss</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Score</label>
            <input type="text" name="score" value={formData.score} onChange={onInput} placeholder="50-48" className="w-full border border-slate-200 rounded-xl p-3 mt-1 text-base bg-white" />
          </div>
        </div>

        {/* Mode Toggle */}
        <div className="flex bg-slate-200/70 rounded-2xl p-1.5">
          <button
            type="button"
            onClick={() => onSetEntryMode('manual')}
            className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all ${
              mode === 'manual' ? 'bg-white text-slate-800 shadow' : 'text-slate-500'
            }`}
          >
            Manual Entry
          </button>
          <button
            type="button"
            onClick={() => (hasGamedayAccess ? onSetEntryMode('live') : setIsPassModalOpen(true))}
            className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-1.5 ${
              mode === 'live' ? 'bg-orange-600 text-white shadow' : 'text-slate-500'
            }`}
          >
            Quick Tap
            {!hasGamedayAccess && (
              <span className="inline-flex items-center gap-0.5 text-[9px] font-black bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded-full"><Lock size={9} /> PRO</span>
            )}
          </button>
        </div>

        {/* Quick Tap Mode */}
        {mode === 'live' && (
          <div className="space-y-5">
            <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 flex items-center justify-between">
              <div className="text-sm font-bold text-orange-800">Live Points</div>
              <div className="text-4xl font-black text-orange-600">{formData.pts}</div>
            </div>

            <div>
              <div className="text-[11px] font-bold uppercase text-gray-400 mb-2 tracking-wide">Shooting</div>
              <div className="grid grid-cols-2 gap-3">
                <button type="button" onClick={() => onIncrementStat('fg3m')} className="bg-green-50 border-2 border-green-200 active:scale-95 active:bg-green-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                  <span className="text-xs font-bold text-green-700">3PT Made</span>
                  <span className="text-3xl font-black text-green-600">{formData.fg3m}</span>
                </button>
                <button type="button" onClick={() => onIncrementStat('fg3miss')} className="bg-red-50 border-2 border-red-200 active:scale-95 active:bg-red-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                  <span className="text-xs font-bold text-red-600">3PT Miss</span>
                  <span className="text-3xl font-black text-red-500">{formData.fg3miss}</span>
                </button>
                <button type="button" onClick={() => onIncrementStat('fg2m')} className="bg-green-50 border-2 border-green-200 active:scale-95 active:bg-green-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                  <span className="text-xs font-bold text-green-700">2PT Made</span>
                  <span className="text-3xl font-black text-green-600">{formData.fg2m}</span>
                </button>
                <button type="button" onClick={() => onIncrementStat('fg2miss')} className="bg-red-50 border-2 border-red-200 active:scale-95 active:bg-red-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                  <span className="text-xs font-bold text-red-600">2PT Miss</span>
                  <span className="text-3xl font-black text-red-500">{formData.fg2miss}</span>
                </button>
                <button type="button" onClick={() => onIncrementStat('ftm')} className="bg-green-50 border-2 border-green-200 active:scale-95 active:bg-green-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                  <span className="text-xs font-bold text-green-700">FT Made</span>
                  <span className="text-3xl font-black text-green-600">{formData.ftm}</span>
                </button>
                <button type="button" onClick={() => onIncrementStat('ftmiss')} className="bg-red-50 border-2 border-red-200 active:scale-95 active:bg-red-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                  <span className="text-xs font-bold text-red-600">FT Miss</span>
                  <span className="text-3xl font-black text-red-500">{formData.ftmiss}</span>
                </button>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold uppercase text-gray-400 mb-2 tracking-wide">Rebounds</div>
              <div className="grid grid-cols-2 gap-3">
                <button type="button" onClick={() => onIncrementStat('oreb')} className="bg-blue-50 border-2 border-blue-200 active:scale-95 active:bg-blue-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                  <span className="text-xs font-bold text-blue-700">Off Reb</span>
                  <span className="text-3xl font-black text-blue-600">{formData.oreb}</span>
                </button>
                <button type="button" onClick={() => onIncrementStat('dreb')} className="bg-blue-50 border-2 border-blue-200 active:scale-95 active:bg-blue-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                  <span className="text-xs font-bold text-blue-700">Def Reb</span>
                  <span className="text-3xl font-black text-blue-600">{formData.dreb}</span>
                </button>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold uppercase text-gray-400 mb-2 tracking-wide">Other</div>
              <div className="grid grid-cols-3 gap-3">
                <button type="button" onClick={() => onIncrementStat('ast')} className="bg-slate-50 border-2 border-slate-200 active:scale-95 active:bg-slate-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                  <span className="text-xs font-bold text-slate-600">Assist</span>
                  <span className="text-2xl font-black text-slate-800">{formData.ast}</span>
                </button>
                <button type="button" onClick={() => onIncrementStat('stl')} className="bg-slate-50 border-2 border-slate-200 active:scale-95 active:bg-slate-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                  <span className="text-xs font-bold text-slate-600">Steal</span>
                  <span className="text-2xl font-black text-slate-800">{formData.stl}</span>
                </button>
                <button type="button" onClick={() => onIncrementStat('blk')} className="bg-slate-50 border-2 border-slate-200 active:scale-95 active:bg-slate-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                  <span className="text-xs font-bold text-slate-600">Block</span>
                  <span className="text-2xl font-black text-slate-800">{formData.blk}</span>
                </button>
                <button type="button" onClick={() => onIncrementStat('to')} className="bg-slate-50 border-2 border-slate-200 active:scale-95 active:bg-slate-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                  <span className="text-xs font-bold text-slate-600">Turnover</span>
                  <span className="text-2xl font-black text-slate-800">{formData.to}</span>
                </button>
                <button type="button" onClick={() => onIncrementStat('pf')} className="bg-slate-50 border-2 border-slate-200 active:scale-95 active:bg-slate-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform col-span-2">
                  <span className="text-xs font-bold text-slate-600">Foul</span>
                  <span className="text-2xl font-black text-slate-800">{formData.pf}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onUndo}
              disabled={historyStack.length === 0}
              className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl border-2 border-slate-200 text-slate-600 font-bold disabled:opacity-40 active:bg-slate-50"
            >
              <Undo2 size={18} /> Undo Last Tap
            </button>
          </div>
        )}

        {/* Manual Mode */}
        {mode === 'manual' && (
          <div className="space-y-4">
            <div className="bg-slate-50 p-4 rounded-2xl space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-bold uppercase text-gray-500 tracking-wide">Shot Tracking</span>
                <span className="text-xs bg-orange-100 text-orange-700 px-2.5 py-1 rounded-full font-bold">{formData.pts} PTS</span>
              </div>
              {[{ l: 'Free Throw', m: 'ftm', x: 'ftmiss', a: 'fta' }, { l: '2-Point FG', m: 'fg2m', x: 'fg2miss', a: 'fg2a' }, { l: '3-Point FG', m: 'fg3m', x: 'fg3miss', a: 'fg3a' }].map((row) => (
                <div key={row.m} className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-100">
                  <div className="w-20 font-bold text-gray-600 text-xs">{row.l}</div>
                  <div className="flex-1">
                    <span className="text-[10px] text-green-600 block uppercase font-bold">Made</span>
                    <input type="number" min="0" name={row.m} value={formData[row.m]} onChange={onInput} className="w-full border-b-2 border-green-100 focus:border-green-500 outline-none py-1.5 font-bold text-xl text-center" />
                  </div>
                  <div className="flex-1">
                    <span className="text-[10px] text-red-400 block uppercase font-bold">Missed</span>
                    <input type="number" min="0" name={row.x} value={formData[row.x]} onChange={onInput} className="w-full border-b-2 border-red-100 focus:border-red-500 outline-none py-1.5 font-bold text-xl text-center text-red-500" />
                  </div>
                  <div className="w-10 text-center">
                    <span className="text-[10px] text-gray-400 block uppercase">Att</span>
                    <div className="font-mono text-gray-500 mt-1.5 font-bold">{formData[row.a]}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Off. Reb</label>
                <input type="number" min="0" name="oreb" value={formData.oreb} onChange={onInput} className="w-full border border-slate-200 rounded-xl p-3 mt-1 text-center text-lg font-bold bg-white" />
              </div>
              <div>
                <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Def. Reb</label>
                <input type="number" min="0" name="dreb" value={formData.dreb} onChange={onInput} className="w-full border border-slate-200 rounded-xl p-3 mt-1 text-center text-lg font-bold bg-white" />
              </div>
              <div>
                <label className="text-[11px] font-bold text-blue-500 uppercase tracking-wide">Total Reb</label>
                <div className="w-full bg-blue-50 border border-blue-100 rounded-xl p-3 mt-1 text-center font-bold text-blue-700 text-lg">{formData.reb}</div>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {[{ l: 'AST', n: 'ast' }, { l: 'STL', n: 'stl' }, { l: 'BLK', n: 'blk' }, { l: 'TO', n: 'to' }, { l: 'PF', n: 'pf' }].map((s) => (
                <div key={s.n}>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block text-center">{s.l}</label>
                  <input type="number" min="0" name={s.n} value={formData[s.n]} onChange={onInput} className="w-full border border-slate-200 rounded-xl p-2.5 mt-1 text-center font-bold text-lg bg-white" />
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Game Video URL</label>
          <input type="url" name="videoUrl" value={formData.videoUrl} onChange={onInput} placeholder="https://drive.google.com/..." aria-invalid={videoUrlError ? 'true' : undefined} aria-describedby={videoUrlError ? 'videoUrl-error' : undefined} className={`w-full border rounded-xl p-3 mt-1 text-sm text-blue-600 bg-white ${videoUrlError ? 'border-red-400' : 'border-slate-200'}`} />
          {videoUrlError && <p id="videoUrl-error" role="alert" className="text-xs font-bold text-red-600 mt-1">{videoUrlError}</p>}
        </div>

        <div>
          <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Notes</label>
          <textarea rows="3" name="notes" value={formData.notes} onChange={onInput} className="w-full border border-slate-200 rounded-xl p-3 mt-1 text-sm bg-white" />
        </div>

        <button type="submit" className="w-full py-4 bg-orange-600 text-white font-bold rounded-2xl text-base shadow-lg active:bg-orange-700">
          Save Game
        </button>
      </form>

      {isPassModalOpen && <GamedayPassModal user={user} onClose={() => setIsPassModalOpen(false)} />}
    </div>
  );
};

export default AddEditGame;
