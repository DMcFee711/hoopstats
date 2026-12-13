import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import { ONE_PLAYER_PER_GAME } from '../lib/players';

/**
 * Top-bar control for choosing which player the seasons and games belong to.
 * The add button is always visible for the owner; the parent decides whether
 * that opens the paywall, the limit message, or the add-player form.
 */
const PlayerSwitcher = ({ players, activePlayerId, readOnly, onSelect, onAdd }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const active = players.find((p) => p.id === activePlayerId) || players[0];

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="relative min-w-0" ref={rootRef}>
      <div id="player-switcher-label" className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none">
        Players
      </div>
      <div className="flex items-center bg-slate-100 rounded-xl p-1 gap-0.5">
        <button
          type="button"
          id="player-switcher"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-labelledby="player-switcher-label player-switcher"
          onClick={() => setOpen((value) => !value)}
          className="flex items-center gap-1 bg-transparent text-sm font-bold text-slate-700 outline-none px-2 py-1.5 max-w-[9.5rem] sm:max-w-[11rem]"
        >
          <span className="truncate">{active?.name || 'Player'}</span>
          <ChevronDown size={14} className="shrink-0 text-slate-400" />
        </button>
        {!readOnly && (
          <button
            type="button"
            onClick={onAdd}
            className="p-1.5 hover:bg-white rounded-lg shadow-sm text-slate-500"
            title="Add player"
            aria-label="Add player"
          >
            <Plus size={14} />
          </button>
        )}
      </div>
      {open && (
        <div className="absolute left-0 top-full z-30 mt-1 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <ul role="listbox" aria-labelledby="player-switcher-label" className="py-1">
            {players.map((player) => {
              const selected = player.id === active?.id;
              return (
                <li key={player.id} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(player.id);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center px-3 py-2 text-left text-sm font-bold ${selected ? 'bg-orange-50 text-orange-700' : 'text-slate-700 hover:bg-slate-50'}`}
                  >
                    <span className="truncate">{player.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="border-t border-amber-100 bg-amber-50 px-3 py-2 text-[11px] font-medium leading-snug text-amber-950">
            {ONE_PLAYER_PER_GAME}
          </p>
        </div>
      )}
    </div>
  );
};

export default PlayerSwitcher;
