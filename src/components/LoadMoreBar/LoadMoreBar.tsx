import { useEffect, useRef, useState } from 'react';
import './LoadMoreBar.css';

interface LoadMoreBarProps {
  onLoadMore: () => void;
}

// Кнопка стоит сразу над футером и плавно появляется, когда человек долистал до конца списка
const LoadMoreBar = ({ onLoadMore }: LoadMoreBarProps) => {
  const barRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.35 });
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={barRef} className={`load-more-bar ${isVisible ? 'is-visible' : ''}`}>
      <button className="load-more-button" type="button" onClick={onLoadMore}>
        Показать ещё
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
    </div>
  );
};

export default LoadMoreBar;
