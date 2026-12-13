import React from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';

/**
 * Shared top-bar picker. Players and Seasons both use this so the dropdown,
 * add button, rename prompt, and delete confirm stay the same.
 */
const LabeledSelect = ({
  id,
  label,
  value,
  onChange,
  options,
  readOnly = false,
  onAdd,
  addLabel,
  onRename,
  renameLabel = 'Rename',
  showRename = false,
  onDelete,
  deleteLabel = 'Delete',
  showDelete = false,
}) => (
  <div className="min-w-0 w-full sm:w-auto">
    <label htmlFor={id} className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none">{label}</label>
    <div className="flex items-center bg-slate-100 rounded-xl p-1 gap-0.5 min-w-0">
      <select
        id={id}
        value={value}
        onChange={onChange}
        title={options.find((option) => option.value === value)?.label || label}
        className="min-w-0 w-full flex-1 bg-transparent text-base font-bold text-slate-700 outline-none px-2 py-1.5 sm:w-auto sm:max-w-[16rem] sm:flex-none sm:text-sm"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} className={option.bold ? 'font-bold' : undefined}>{option.label}</option>
        ))}
      </select>
      {!readOnly && (
        <>
          <button type="button" onClick={onAdd} className="shrink-0 p-1.5 hover:bg-white rounded-lg shadow-sm text-slate-500" title={addLabel} aria-label={addLabel}><Plus size={14} /></button>
          {showRename && (
            <button type="button" onClick={onRename} className="shrink-0 p-1.5 hover:bg-blue-100 text-slate-400 hover:text-blue-500 rounded-lg" title="Rename" aria-label={renameLabel}><Pencil size={14} /></button>
          )}
          {showDelete && (
            <>
              <span className="mx-1.5 h-5 w-px shrink-0 bg-slate-300" aria-hidden="true" />
              <button type="button" onClick={onDelete} className="shrink-0 p-1.5 hover:bg-red-100 text-slate-400 hover:text-red-500 rounded-lg" title="Delete" aria-label={deleteLabel}><Trash2 size={14} /></button>
            </>
          )}
        </>
      )}
    </div>
  </div>
);

/** Same create dialog Seasons already used: title, field, Cancel, Create. */
export function CreateNameModal({ title, placeholder, value, onChange, onClose, onSubmit, note }) {
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="create-name-title">
      <div className="bg-white p-6 rounded-2xl shadow-xl max-w-sm w-full">
        <h3 id="create-name-title" className="font-bold text-lg mb-4">{title}</h3>
        {note ? (
          <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm font-medium text-amber-950">{note}</p>
        ) : null}
        <input autoFocus type="text" placeholder={placeholder} className="w-full border rounded-xl p-3 mb-4" value={value} onChange={onChange} />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2.5 text-gray-600">Cancel</button>
          <button type="button" onClick={onSubmit} className="px-5 py-2.5 bg-orange-600 text-white rounded-xl font-bold">Create</button>
        </div>
      </div>
    </div>
  );
}

export default LabeledSelect;
