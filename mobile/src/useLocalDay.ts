import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { localDateKey } from './date';

export function useLocalDay(): string {
  const [day, setDay] = useState(() => localDateKey());
  useEffect(() => {
    const check = () => setDay((current) => {
      const next = localDateKey();
      return next === current ? current : next;
    });
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    const timer = setInterval(check, 60_000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, []);
  return day;
}
