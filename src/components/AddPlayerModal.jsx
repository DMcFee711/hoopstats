import React, { useState } from 'react';
import { X } from 'lucide-react';
import { ONE_PLAYER_PER_GAME } from '../lib/players';

/**
 * Names a player beyond the first. The parent has already confirmed the
 * account may add one (Gameday Pass, under the 3-player cap).
 */
const AddPlayerModal = ({ existingNames, onClose, onCreate }) => {
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const submit = (event) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a player name.');
      return;
    }
    if (trimmed.length > 40) {
      setError('Use 40 characters or fewer.');
      return;
    }
    if (existingNames.some((existing) => existing.trim().toLowerCase() === trimmed.toLowerCase())) {
      setError('That name is already on this account.');
      return;
    }
    onCreate(trimmed);
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="add-player-title">
      <form onSubmit={submit} className="bg-white w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl shadow-xl p-6">
        <div className="flex items-start justify-between gap-3 mb-3">
          <h3 id="add-player-title" className="font-bold text-lg">Add a player</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>
        <p className="text-sm text-slate-600 mb-3">
          This player gets their own seasons and games. Stats below switch with the player you pick in the top bar.
        </p>
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm font-medium text-amber-950">
          {ONE_PLAYER_PER_GAME}
        </div>
        <label htmlFor="new-player-name" className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Player name</label>
        <input
          id="new-player-name"
          autoFocus
          type="text"
          maxLength={40}
          placeholder="e.g. Sam Lee"
          className="w-full border rounded-xl p-3 mt-1 mb-2"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError('');
          }}
        />
        {error && <p role="alert" className="text-sm font-medium text-red-600 mb-3">{error}</p>}
        <div className="flex justify-end gap-2 mt-2">
          <button type="button" onClick={onClose} className="px-4 py-2.5 text-gray-600">Cancel</button>
          <button type="submit" className="px-5 py-2.5 bg-orange-600 text-white rounded-xl font-bold">Add player</button>
        </div>
      </form>
    </div>
  );
};

export default AddPlayerModal;
