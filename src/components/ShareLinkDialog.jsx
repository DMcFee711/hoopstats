import { useEffect, useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { copyText } from '../lib/clipboard';
import { trackEvent } from '../lib/analytics';

/**
 * Shows the read-only profile URL. Copy is always available.
 * On phones, Share opens the system share sheet when the browser provides one.
 */
const ShareLinkDialog = ({ link, note, showNativeShare, onNativeShare, onClose }) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const copy = async () => {
    const ok = await copyText(link);
    if (ok) trackEvent('share_link_copied');
    setCopied(ok);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-link-title"
      onClick={onClose}
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl" onClick={(event) => event.stopPropagation()}>
        <h3 id="share-link-title" className="text-lg font-bold text-slate-900">Share this profile</h3>
        <p className="mt-1 text-sm text-slate-600">Anyone with this link can view these stats. Only you can edit them.</p>
        {note ? <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-950">{note}</p> : null}
        <p id="share-link-label" className="mb-1 mt-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">Link</p>
        <p id="share-link-url" className="break-all rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-snug text-slate-800" aria-labelledby="share-link-label">{link}</p>
        <button
          type="button"
          onClick={copy}
          className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2.5 text-sm font-bold text-white"
        >
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
        {showNativeShare ? (
          <button
            type="button"
            onClick={onNativeShare}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-800"
          >
            <Share2 size={16} /> Share
          </button>
        ) : null}
        <button type="button" onClick={onClose} className="mt-3 w-full py-2 text-sm font-semibold text-slate-500">Close</button>
      </div>
    </div>
  );
};

export default ShareLinkDialog;
