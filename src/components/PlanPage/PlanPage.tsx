import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './PlanPage.css';
import defPic from '../../assets/logo.png';
import {
  fetchApprovedEvents,
  getDateInputValue,
  knownTypeLabels,
  type DisplayCard,
} from '../../lib/events';
import { buildPlanUrl, decodePlan, encodePlan, type PlanState } from '../../lib/plan';

interface PlanPageProps {
  rawPlan: string;
  onPlanChange: (encodedPlan: string) => void;
  onClose: () => void;
}

const getTodayStart = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
};

const formatDayLabel = (dateKey: string) =>
  new Date(`${dateKey}T00:00:00`).toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });

const formatPrice = (price: number) =>
  price === 0 ? 'Бесплатно' : price < 0 ? 'Свободный взнос' : `${price.toLocaleString('ru-RU')} ₽`;

const toggleItem = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter(value => value !== item) : [...list, item];

const EventRow = ({
  card,
  isPicked,
  badge,
  onToggle,
}: {
  card: DisplayCard;
  isPicked: boolean;
  badge?: string;
  onToggle: (id: string) => void;
}) => {
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <li className={`plan-row ${isPicked ? 'picked' : ''}`}>
      <img
        className="plan-row-image"
        src={imageFailed ? defPic : card.img}
        alt=""
        loading="lazy"
        onError={() => setImageFailed(true)}
      />
      <div className="plan-row-body">
        <span className="plan-row-title">{card.name}</span>
        <span className="plan-row-meta">{card.date} · {formatPrice(card.price)}</span>
        {badge && <span className="plan-row-badge">{badge}</span>}
      </div>
      <button
        className="plan-row-toggle"
        type="button"
        aria-pressed={isPicked}
        aria-label={`${isPicked ? 'Убрать из подборки' : 'Добавить в подборку'}: ${card.name}`}
        onClick={() => onToggle(card.id)}
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          {isPicked ? <path d="m5 12.5 4.5 4.5L19 7.5" /> : <path d="M12 5v14M5 12h14" />}
        </svg>
      </button>
    </li>
  );
};

const PlanPage = ({ rawPlan, onPlanChange, onClose }: PlanPageProps) => {
  const [plan, setPlan] = useState<PlanState>(() => decodePlan(rawPlan));
  const [events, setEvents] = useState<DisplayCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onPlanChangeRef = useRef(onPlanChange);
  const onCloseRef = useRef(onClose);
  // Что было выбрано в ссылке, с которой человек пришёл: помечаем это как «от друга»
  const [friendPicks] = useState(() => new Set(decodePlan(rawPlan).picked));
  const isFirstRender = useRef(true);

  useEffect(() => {
    onPlanChangeRef.current = onPlanChange;
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    onPlanChangeRef.current(encodePlan(plan));
  }, [plan]);

  useEffect(() => {
    let cancelled = false;
    fetchApprovedEvents()
      .then(data => {
        if (!cancelled) setEvents(data);
      })
      .catch(err => {
        console.error('Ошибка загрузки мероприятий:', err);
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const upcoming = useMemo(() => {
    const todayStart = getTodayStart();
    return events.filter(card => !Number.isFinite(card.startDate) || card.startDate >= todayStart);
  }, [events]);

  const categoryOptions = useMemo(() => {
    const categories = new Map<string, string>();
    upcoming.forEach(({ typeKey, typeName }) => {
      if (!categories.has(typeKey)) categories.set(typeKey, knownTypeLabels[typeKey] || typeName);
    });
    return Array.from(categories, ([id, name]) => ({ id, name }));
  }, [upcoming]);

  const dayOptions = useMemo(() => {
    const days = new Map<string, number>();
    upcoming.forEach(card => {
      if (!Number.isFinite(card.startDate)) return;
      const key = getDateInputValue(card.startDate);
      days.set(key, (days.get(key) ?? 0) + 1);
    });
    return Array.from(days, ([key, count]) => ({ key, count })).sort((a, b) => a.key.localeCompare(b.key));
  }, [upcoming]);

  const matchingEvents = useMemo(() => {
    const from = plan.priceFrom === '' ? null : Number(plan.priceFrom);
    const to = plan.priceTo === '' ? null : Number(plan.priceTo);
    return upcoming
      .filter(card => {
        const matchesCategory = plan.categories.length === 0 || plan.categories.includes(card.typeKey);
        const matchesPrice = (from === null && to === null)
          || (card.price >= 0 && (from === null || card.price >= from) && (to === null || card.price <= to));
        const matchesDay = plan.dates.length === 0
          || (Number.isFinite(card.startDate) && plan.dates.includes(getDateInputValue(card.startDate)));
        return matchesCategory && matchesPrice && matchesDay;
      })
      .sort((a, b) => a.startDate - b.startDate);
  }, [upcoming, plan.categories, plan.priceFrom, plan.priceTo, plan.dates]);

  const pickedEvents = useMemo(
    () => upcoming
      .filter(card => plan.picked.includes(card.id))
      .sort((a, b) => a.startDate - b.startDate),
    [upcoming, plan.picked],
  );
  const unavailableCount = isLoading || error ? 0 : plan.picked.length - pickedEvents.length;

  const togglePick = useCallback((id: string) => {
    setPlan(current => ({ ...current, picked: toggleItem(current.picked, id) }));
  }, []);

  const hasFilters = plan.categories.length > 0 || plan.priceFrom !== '' || plan.priceTo !== '' || plan.dates.length > 0;

  const shareUrl = () => buildPlanUrl(plan);

  const copyLink = async () => {
    const url = shareUrl();
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const field = document.createElement('textarea');
      field.value = url;
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      document.execCommand('copy');
      field.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const shareLink = async () => {
    try {
      await navigator.share({
        title: 'Подборка мероприятий — УлДвиж',
        text: 'Смотри, что я выбрал(а). Отметь своё и скинь ссылку обратно:',
        url: shareUrl(),
      });
    } catch {
      // человек закрыл окно «Поделиться» — ничего делать не нужно
    }
  };

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div className="plan-page" role="dialog" aria-modal="true" aria-labelledby="plan-title">
      <div className="plan-page-inner">
        <div className="plan-topbar">
          <h1 id="plan-title">Планируем вместе</h1>
          <button ref={closeButtonRef} className="plan-close" type="button" aria-label="Закрыть" onClick={onClose}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <p className="plan-intro">
          {friendPicks.size > 0
            ? 'Вам прислали подборку. Уберите лишнее, добавьте своё и отправьте ссылку обратно.'
            : 'Выберите мероприятия, скопируйте ссылку и отправьте другу. Он сможет поменять подборку и прислать свою.'}
        </p>

        {isLoading ? (
          <p className="plan-status" role="status">Загружаем мероприятия…</p>
        ) : error ? (
          <div className="plan-status" role="alert">
            <p>Не удалось загрузить мероприятия.</p>
            <button className="plan-chip" type="button" onClick={() => {
              setError(false);
              setIsLoading(true);
              setReloadKey(key => key + 1);
            }}>Обновить</button>
          </div>
        ) : (
          <>
            <section className="plan-section" aria-labelledby="plan-picked-heading">
              <h2 id="plan-picked-heading">В подборке ({pickedEvents.length})</h2>
              {pickedEvents.length === 0 ? (
                <p className="plan-empty">Пока ничего не выбрано. Нажмите «+» у мероприятия ниже.</p>
              ) : (
                <ul className="plan-list">
                  {pickedEvents.map(card => (
                    <EventRow
                      key={card.id}
                      card={card}
                      isPicked
                      badge={friendPicks.size > 0 ? (friendPicks.has(card.id) ? 'Из присланной подборки' : 'Добавили вы') : undefined}
                      onToggle={togglePick}
                    />
                  ))}
                </ul>
              )}
              {unavailableCount > 0 && (
                <p className="plan-empty">Ещё {unavailableCount} из подборки уже недоступны: прошли или удалены.</p>
              )}
            </section>

            <section className="plan-section" aria-labelledby="plan-filters-heading">
              <h2 id="plan-filters-heading">Что подходит</h2>

              <h3 className="plan-subheading">Категории</h3>
              <div className="plan-chips">
                {categoryOptions.map(option => {
                  const isActive = plan.categories.includes(option.id);
                  return (
                    <button
                      key={option.id}
                      className={`plan-chip ${isActive ? 'active' : ''}`}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setPlan(current => ({ ...current, categories: toggleItem(current.categories, option.id) }))}
                    >
                      {option.name}
                    </button>
                  );
                })}
              </div>

              <h3 className="plan-subheading">Бюджет, ₽</h3>
              <div className="plan-price">
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="от"
                  aria-label="Цена от"
                  value={plan.priceFrom}
                  onChange={event => setPlan(current => ({ ...current, priceFrom: event.target.value }))}
                />
                <span aria-hidden="true">–</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="до"
                  aria-label="Цена до"
                  value={plan.priceTo}
                  onChange={event => setPlan(current => ({ ...current, priceTo: event.target.value }))}
                />
              </div>

              <h3 className="plan-subheading">Дни</h3>
              <div className="plan-chips plan-days">
                {dayOptions.map(day => {
                  const isActive = plan.dates.includes(day.key);
                  return (
                    <button
                      key={day.key}
                      className={`plan-chip ${isActive ? 'active' : ''}`}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setPlan(current => ({ ...current, dates: toggleItem(current.dates, day.key) }))}
                    >
                      {formatDayLabel(day.key)} <span className="plan-chip-count">{day.count}</span>
                    </button>
                  );
                })}
              </div>

              {hasFilters && (
                <button
                  className="plan-clear"
                  type="button"
                  onClick={() => setPlan(current => ({ ...current, categories: [], priceFrom: '', priceTo: '', dates: [] }))}
                >
                  Сбросить фильтры
                </button>
              )}
            </section>

            <section className="plan-section" aria-labelledby="plan-results-heading">
              <h2 id="plan-results-heading">Подходящие мероприятия ({matchingEvents.length})</h2>
              {matchingEvents.length === 0 ? (
                <p className="plan-empty">Мероприятия отсутствуют. Попробуйте изменить фильтры.</p>
              ) : (
                <ul className="plan-list">
                  {matchingEvents.map(card => (
                    <EventRow key={card.id} card={card} isPicked={plan.picked.includes(card.id)} onToggle={togglePick} />
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>

      <div className="plan-actions">
        <div className="plan-actions-inner">
          <span className="plan-actions-count">Выбрано: {plan.picked.length}</span>
          <button
            className="plan-action-primary"
            type="button"
            disabled={plan.picked.length === 0 && !hasFilters}
            onClick={canShare ? shareLink : copyLink}
          >
            {canShare ? 'Отправить другу' : copied ? 'Ссылка скопирована ✓' : 'Скопировать ссылку'}
          </button>
          {canShare && (
            <button
              className="plan-action-secondary"
              type="button"
              disabled={plan.picked.length === 0 && !hasFilters}
              onClick={copyLink}
            >
              {copied ? 'Скопировано ✓' : 'Копировать'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default PlanPage;
