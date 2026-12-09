import { useEffect, useState } from 'react';
import { taskCalendarDay } from 'src/features/kanban/constants';

export function useVietnamDay() {
  const [day, setDay] = useState(() => taskCalendarDay());

  useEffect(() => {
    const sync = () => setDay(taskCalendarDay());
    const midnight = Date.parse(`${day}T00:00:00+07:00`) + 86_400_000;
    const timer = setTimeout(sync, Math.max(0, midnight - Date.now()));
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('focus', sync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('focus', sync);
    };
  }, [day]);

  return day;
}
