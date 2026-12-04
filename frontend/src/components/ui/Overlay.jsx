import { useEffect } from 'react';
import { createPortal } from 'react-dom';

// Full-screen layers (the mobile menu, the filters drawer).
//
// They are rendered straight into <body>, not where they are used. Inside the sticky header
// they get trapped: the header's blur effect makes "fixed" mean "fixed to the header bar"
// instead of "fixed to the screen", and its stacking order lets page content paint over them.
export default function Overlay({ children, onClose, label, side = 'left' }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; // the page behind must not scroll
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = before;
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={label}>
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className={`absolute inset-y-0 flex w-[85%] max-w-sm flex-col bg-white shadow-2xl ${side === 'left' ? 'left-0 animate-slide-in' : 'right-0'}`}>
        {children}
      </div>
    </div>,
    document.body
  );
}
