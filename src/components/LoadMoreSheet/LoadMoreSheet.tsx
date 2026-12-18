import { useEffect, useRef, useState } from 'react';
import './LoadMoreSheet.css';

// Какая часть листа должна появиться на экране, чтобы считать, что человек «протянул» ниже футера
const VISIBLE_RATIO = 0.5;
// Небольшая задержка, чтобы случайное касание края не запускало подгрузку
const PULL_DELAY_MS = 450;

interface LoadMoreSheetProps {
  onLoadMore: () => void;
}

const LoadMoreSheet = ({ onLoadMore }: LoadMoreSheetProps) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const onLoadMoreRef = useRef(onLoadMore);
  const [isPulling, setIsPulling] = useState(false);

  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  });

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;

    let armed = false; // был ли жест пользователя (колесо, касание, клавиши, скролл)
    let visible = false;
    let finished = false;
    let timer: number | undefined;

    const cancel = () => {
      window.clearTimeout(timer);
      timer = undefined;
      setIsPulling(false);
    };

    const tryStart = () => {
      if (finished || !armed || !visible || timer !== undefined) return;
      setIsPulling(true);
      timer = window.setTimeout(() => {
        finished = true;
        onLoadMoreRef.current();
      }, PULL_DELAY_MS);
    };

    const arm = () => {
      armed = true;
      tryStart();
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= VISIBLE_RATIO;
      if (visible) tryStart();
      else cancel();
    }, { threshold: [0, 0.25, VISIBLE_RATIO, 0.75, 1] });

    observer.observe(sheet);
    const events = ['wheel', 'touchmove', 'keydown', 'scroll'] as const;
    events.forEach(name => window.addEventListener(name, arm, { passive: true }));

    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      events.forEach(name => window.removeEventListener(name, arm));
    };
  }, []);

  return (
    <div ref={sheetRef} className={`load-more-sheet ${isPulling ? 'is-pulling' : ''}`}>
      <svg className="load-more-arrow" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="m6 5 6 6 6-6M6 12l6 6 6-6" />
      </svg>
      <p className="load-more-caption" role="status">
        {isPulling ? 'Загружаем ещё мероприятия…' : 'Потяните вниз, чтобы показать ещё'}
      </p>
      <button className="load-more-button" type="button" onClick={onLoadMore}>
        Показать ещё
      </button>
    </div>
  );
};

export default LoadMoreSheet;
