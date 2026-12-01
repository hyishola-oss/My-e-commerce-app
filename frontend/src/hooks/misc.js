import { useEffect, useRef } from 'react';
import { SITE } from '../config/site';

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE.name}` : SITE.name;
  }, [title]);
}

// Calls `handler` when the user clicks anywhere outside the referenced element (for dropdowns).
export function useClickOutside(handler) {
  const ref = useRef(null);
  useEffect(() => {
    const listener = (e) => { if (ref.current && !ref.current.contains(e.target)) handler(); };
    document.addEventListener('mousedown', listener);
    return () => document.removeEventListener('mousedown', listener);
  }, [handler]);
  return ref;
}
