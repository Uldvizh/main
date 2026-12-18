import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import './ChooseHelper.css';
import defPic from '../../assets/logo.png';
import { cardTypeLabels, getDateInputValue, knownTypeLabels, type DisplayCard } from '../../lib/events';
import { buildPlanUrl } from '../../lib/plan';
import { canNativeShare, copyText } from '../../lib/share';

type Step = 'categories' | 'days' | 'swipe' | 'results';
type Choice = 'like' | 'skip';

const DECK_LIMIT = 40;
const SWIPE_THRESHOLD = 90;
const FLY_MS = 260;

interface ChooseHelperProps {
  events: DisplayCard[];
  onClose: () => void;
  onOpenEvent: (card: DisplayCard) => void;
}

const getTodayStart = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
};

const formatDayLabel = (dateKey: string) =>
  new Date(`${dateKey}T00:00:00`).toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });

const formatPrice = (price: number) =>
  price === 0 ? 'Бесплатно' : price < 0 ? 'Свободный взнос' : `${price.toLocaleString('ru-RU')} ₽`;

const toggleItem = (list: string[], item: string) =>
  list.includes(item) ? list.filter(value => value !== item) : [...list, item];

const SwipeCard = ({
  card,
  style,
  likeOpacity,
  skipOpacity,
  isTop,
  handlers,
}: {
  card: DisplayCard;
  style: CSSProperties;
  likeOpacity: number;
  skipOpacity: number;
  isTop: boolean;
  handlers?: {
    onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
    onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void;
    onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => void;
    onPointerCancel: (event: ReactPointerEvent<HTMLDivElement>) => void;
  };
}) => {
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <div
      className={`choose-card ${isTop ? 'top' : 'behind'}`}
      style={style}
      aria-hidden={!isTop}
      {...(isTop ? handlers : {})}
    >
      <img
        className="choose-card-image"
        src={imageFailed ? defPic : card.img}
        alt=""
        draggable={false}
        onError={() => setImageFailed(true)}
      />
      <div className="choose-card-shade" />
      {isTop && (
        <>
          <span className="choose-stamp like" style={{ opacity: likeOpacity }}>Хочу</span>
          <span className="choose-stamp skip" style={{ opacity: skipOpacity }}>Пропустить</span>
        </>
      )}
      <div className="choose-card-info">
        <div className="choose-card-badges">
          <span>{cardTypeLabels[card.typeKey] || card.typeName}</span>
          <span>{card.minAge}+</span>
          <span>{formatPrice(card.price)}</span>
        </div>
        <h3>{card.name}</h3>
        <p className="choose-card-meta">{card.date} · {card.address}</p>
        <p className="choose-card-description">{card.description}</p>
      </div>
    </div>
  );
};

const ChooseHelper = ({ events, onClose, onOpenEvent }: ChooseHelperProps) => {
  const [step, setStep] = useState<Step>('categories');
  const [categories, setCategories] = useState<string[]>([]);
  const [days, setDays] = useState<string[]>([]);
  const [deck, setDeck] = useState<DisplayCard[]>([]);
  const [decisions, setDecisions] = useState<Choice[]>([]);
  const [leaving, setLeaving] = useState<Choice | null>(null);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [winnerId, setWinnerId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const timerRef = useRef<number | undefined>(undefined);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const decideRef = useRef<(choice: Choice) => void>(() => undefined);
  const stepRef = useRef<Step>(step);

  useEffect(() => {
    onCloseRef.current = onClose;
    stepRef.current = step;
  });

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeys = (event: KeyboardEvent) => {
      // если поверх открыта карточка мероприятия, Escape закрывает только её
      if (document.querySelector('.event-modal-backdrop')) return;
      if (event.key === 'Escape') onCloseRef.current();
      if (stepRef.current !== 'swipe') return;
      if (event.key === 'ArrowRight') decideRef.current('like');
      if (event.key === 'ArrowLeft') decideRef.current('skip');
    };
    window.addEventListener('keydown', handleKeys);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeys);
      window.clearTimeout(timerRef.current);
    };
  }, []);

  const upcoming = useMemo(() => {
    const todayStart = getTodayStart();
    return events.filter(card => !Number.isFinite(card.startDate) || card.startDate >= todayStart);
  }, [events]);

  const categoryOptions = useMemo(() => {
    const result = new Map<string, string>();
    upcoming.forEach(({ typeKey, typeName }) => {
      if (!result.has(typeKey)) result.set(typeKey, knownTypeLabels[typeKey] || typeName);
    });
    return Array.from(result, ([id, name]) => ({ id, name }));
  }, [upcoming]);

  const matchingCategory = useMemo(
    () => upcoming.filter(card => categories.length === 0 || categories.includes(card.typeKey)),
    [upcoming, categories],
  );

  const dayOptions = useMemo(() => {
    const counts = new Map<string, number>();
    matchingCategory.forEach(card => {
      if (!Number.isFinite(card.startDate)) return;
      const key = getDateInputValue(card.startDate);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return Array.from(counts, ([key, count]) => ({ key, count })).sort((a, b) => a.key.localeCompare(b.key));
  }, [matchingCategory]);

  const candidates = useMemo(
    () => matchingCategory
      .filter(card => days.length === 0
        || (Number.isFinite(card.startDate) && days.includes(getDateInputValue(card.startDate))))
      .sort((a, b) => a.startDate - b.startDate),
    [matchingCategory, days],
  );

  const index = decisions.length;
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const goToResults = (finalDecisions: Choice[]) => {
    setLikedIds(deck.filter((_, i) => finalDecisions[i] === 'like').map(card => card.id));
    setWinnerId(null);
    setStep('results');
  };

  const decide = (choice: Choice) => {
    if (leaving || index >= deck.length) return;
    const finish = () => {
      const next = [...decisions, choice];
      setDecisions(next);
      setLeaving(null);
      setDrag(null);
      if (next.length >= deck.length) goToResults(next);
    };
    if (reduceMotion) {
      finish();
    } else {
      setLeaving(choice);
      timerRef.current = window.setTimeout(finish, FLY_MS);
    }
  };

  useEffect(() => {
    decideRef.current = decide;
  });

  const undo = () => {
    if (leaving || decisions.length === 0) return;
    setDecisions(current => current.slice(0, -1));
  };

  const startSwipe = () => {
    setDeck(candidates.slice(0, DECK_LIMIT));
    setDecisions([]);
    setDrag(null);
    setLeaving(null);
    setStep('swipe');
  };

  const restart = () => {
    window.clearTimeout(timerRef.current);
    setCategories([]);
    setDays([]);
    setDeck([]);
    setDecisions([]);
    setLikedIds([]);
    setWinnerId(null);
    setLeaving(null);
    setDrag(null);
    setStep('categories');
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (leaving) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = { x: event.clientX, y: event.clientY };
    setDrag({ x: 0, y: 0 });
  };
  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return;
    setDrag({ x: event.clientX - dragStart.current.x, y: event.clientY - dragStart.current.y });
  };
  const handlePointerEnd = () => {
    if (!dragStart.current) return;
    const offset = drag?.x ?? 0;
    dragStart.current = null;
    if (offset > SWIPE_THRESHOLD) decide('like');
    else if (offset < -SWIPE_THRESHOLD) decide('skip');
    else setDrag(null);
  };

  const likedEvents = likedIds
    .map(id => deck.find(card => card.id === id))
    .filter((card): card is DisplayCard => Boolean(card));

  const sharePlan = async () => {
    const url = buildPlanUrl({ picked: likedIds, categories, priceFrom: '', priceTo: '', dates: days });
    if (canNativeShare()) {
      try {
        await navigator.share({
          title: 'Подборка мероприятий — УлДвиж',
          text: 'Вот что мне понравилось. Посмотри и отметь своё:',
          url,
        });
      } catch {
        // окно «Поделиться» закрыли — ничего не делаем
      }
      return;
    }
    await copyText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const pickRandom = () => {
    if (likedEvents.length === 0) return;
    setWinnerId(likedEvents[Math.floor(Math.random() * likedEvents.length)].id);
  };

  const topCard = deck[index];
  const nextCard = deck[index + 1];
  const dx = leaving ? (leaving === 'like' ? 1 : -1) * 500 : drag?.x ?? 0;
  const topStyle: CSSProperties = leaving
    ? {
        transform: `translateX(${leaving === 'like' ? '130vw' : '-130vw'}) rotate(${leaving === 'like' ? 25 : -25}deg)`,
        transition: `transform ${FLY_MS}ms ease-in`,
      }
    : drag
      ? { transform: `translate(${drag.x}px, ${drag.y * 0.15}px) rotate(${drag.x / 18}deg)`, transition: 'none' }
      : { transition: 'transform 0.25s ease' };
  const likeOpacity = leaving ? (leaving === 'like' ? 1 : 0) : Math.min(Math.max(dx, 0) / SWIPE_THRESHOLD, 1);
  const skipOpacity = leaving ? (leaving === 'skip' ? 1 : 0) : Math.min(Math.max(-dx, 0) / SWIPE_THRESHOLD, 1);

  const stepNumber = step === 'categories' ? 1 : step === 'days' ? 2 : 3;

  return (
    <div className="choose-page" role="dialog" aria-modal="true" aria-labelledby="choose-title">
      <div className="choose-inner">
        <div className="choose-topbar">
          <div>
            <h1 id="choose-title">Помочь с выбором</h1>
            {step !== 'results' && <p className="choose-step">Шаг {stepNumber} из 3</p>}
          </div>
          <button ref={closeButtonRef} className="choose-close" type="button" aria-label="Закрыть" onClick={onClose}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        {step === 'categories' && (
          <section className="choose-section">
            <h2>Что вам интересно?</h2>
            <p className="choose-hint">Можно выбрать несколько. Если ничего не выбрать, подойдёт всё.</p>
            <div className="choose-chips">
              {categoryOptions.map(option => {
                const isActive = categories.includes(option.id);
                return (
                  <button
                    key={option.id}
                    className={`choose-chip ${isActive ? 'active' : ''}`}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setCategories(current => toggleItem(current, option.id))}
                  >
                    {option.name}
                  </button>
                );
              })}
            </div>
            <div className="choose-footer">
              <button className="choose-primary" type="button" onClick={() => setStep('days')}>Далее</button>
            </div>
          </section>
        )}

        {step === 'days' && (
          <section className="choose-section">
            <h2>Когда удобно?</h2>
            <p className="choose-hint">Выберите дни. Если ничего не выбрать, подойдёт любой.</p>
            <div className="choose-chips">
              {dayOptions.map(day => {
                const isActive = days.includes(day.key);
                return (
                  <button
                    key={day.key}
                    className={`choose-chip ${isActive ? 'active' : ''}`}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setDays(current => toggleItem(current, day.key))}
                  >
                    {formatDayLabel(day.key)} <span className="choose-chip-count">{day.count}</span>
                  </button>
                );
              })}
            </div>
            {candidates.length === 0 && <p className="choose-hint">Мероприятия отсутствуют. Измените дни или категории.</p>}
            <div className="choose-footer">
              <button className="choose-secondary" type="button" onClick={() => setStep('categories')}>Назад</button>
              <button className="choose-primary" type="button" disabled={candidates.length === 0} onClick={startSwipe}>
                Показать ({Math.min(candidates.length, DECK_LIMIT)})
              </button>
            </div>
          </section>
        )}

        {step === 'swipe' && topCard && (
          <section className="choose-section choose-swipe" aria-label="Выбор мероприятий свайпом">
            <p className="choose-progress" role="status">
              Мероприятие {index + 1} из {deck.length}
            </p>
            <div className="choose-progress-bar" aria-hidden="true">
              <span style={{ width: `${(index / deck.length) * 100}%` }} />
            </div>
            <div className="choose-stage">
              {nextCard && (
                <SwipeCard
                  key={nextCard.id}
                  card={nextCard}
                  style={{}}
                  likeOpacity={0}
                  skipOpacity={0}
                  isTop={false}
                />
              )}
              <SwipeCard
                key={topCard.id}
                card={topCard}
                style={topStyle}
                likeOpacity={likeOpacity}
                skipOpacity={skipOpacity}
                isTop
                handlers={{
                  onPointerDown: handlePointerDown,
                  onPointerMove: handlePointerMove,
                  onPointerUp: handlePointerEnd,
                  onPointerCancel: handlePointerEnd,
                }}
              />
            </div>
            <div className="choose-swipe-actions">
              <button className="choose-round skip" type="button" aria-label="Пропустить" onClick={() => decide('skip')}>
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
              </button>
              <button className="choose-round undo" type="button" aria-label="Вернуть предыдущую" disabled={decisions.length === 0} onClick={undo}>
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
              </button>
              <button className="choose-round like" type="button" aria-label="Хочу" onClick={() => decide('like')}>
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></svg>
              </button>
            </div>
            <p className="choose-hint choose-swipe-hint">Свайп вправо — хочу, влево — пропустить</p>
            <button className="choose-link" type="button" onClick={() => goToResults(decisions)}>
              Закончить и показать выбранное
            </button>
          </section>
        )}

        {step === 'results' && (
          <section className="choose-section">
            <h2>Вам понравилось: {likedEvents.length}</h2>
            {likedEvents.length === 0 ? (
              <p className="choose-hint">Пока ничего не выбрано. Попробуйте ещё раз с другими категориями или днями.</p>
            ) : (
              <>
                {winnerId && (
                  <p className="choose-winner" role="status">
                    Жребий выбрал: {likedEvents.find(card => card.id === winnerId)?.name}
                  </p>
                )}
                <ul className="choose-list">
                  {likedEvents.map(card => (
                    <li key={card.id} className={`choose-row ${winnerId === card.id ? 'winner' : ''}`}>
                      <button className="choose-row-main" type="button" onClick={() => onOpenEvent(card)}>
                        <img className="choose-row-image" src={card.img} alt="" loading="lazy" onError={event => { event.currentTarget.src = defPic; }} />
                        <span className="choose-row-text">
                          <span className="choose-row-title">{card.name}</span>
                          <span className="choose-row-meta">{card.date} · {formatPrice(card.price)}</span>
                        </span>
                      </button>
                      <button
                        className="choose-row-remove"
                        type="button"
                        aria-label={`Убрать: ${card.name}`}
                        onClick={() => setLikedIds(current => current.filter(id => id !== card.id))}
                      >
                        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="choose-footer column">
                  {likedEvents.length > 1 && (
                    <button className="choose-secondary" type="button" onClick={pickRandom}>
                      Не могу решить — выбрать за меня
                    </button>
                  )}
                  <button className="choose-primary" type="button" onClick={sharePlan}>
                    {canNativeShare() ? 'Отправить другу' : copied ? 'Ссылка скопирована ✓' : 'Скопировать ссылку для друга'}
                  </button>
                </div>
              </>
            )}
            <div className="choose-footer">
              <button className="choose-secondary" type="button" onClick={restart}>Начать заново</button>
              <button className="choose-secondary" type="button" onClick={onClose}>Закрыть</button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

export default ChooseHelper;
