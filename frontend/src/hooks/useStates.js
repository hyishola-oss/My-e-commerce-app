import { useEffect, useState } from 'react';
import { deliveryService } from '../services';

// The list of Nigerian states (with delivery fees) never changes while the app is open,
// so it is fetched once and shared by every form that needs it.
let cache = null;

export function useStates() {
  const [states, setStates] = useState(cache ?? []);
  useEffect(() => {
    if (cache) return;
    deliveryService.states().then((d) => { cache = d.states; setStates(cache); }).catch(() => {});
  }, []);
  return states;
}
