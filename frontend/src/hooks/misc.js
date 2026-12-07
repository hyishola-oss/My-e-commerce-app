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

// When someone leaves for another site (Paystack) and then presses the browser's Back button,
// the browser may restore this page EXACTLY as they left it, with a button still showing
// "loading". The browser announces that restore with a "pageshow" event, so we undo it here.
export function useResetOnPageShow(reset) {
  useEffect(() => {
    const onShow = (event) => { if (event.persisted) reset(); };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, [reset]);
}

// Safety net for the same problem: if we are still on this page a while after "leaving", unstick the button.
export const unstickAfter = (reset, ms = 15000) => setTimeout(reset, ms);
