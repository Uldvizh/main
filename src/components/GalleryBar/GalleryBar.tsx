import { useState, useEffect, useMemo, useRef, useCallback, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import './GalleryBar.css';
import defPic from './../../assets/logo.png';
import EventDetailsModal from '../EventDetailsModal/EventDetailsModal';
import LoadMoreSheet from '../LoadMoreSheet/LoadMoreSheet';

interface BackendEvent {
  id?: number | string | null;
  title?: string | null;
  type?: string | null;
  age?: number | null;
  start_date?: string | null;
  address?: string | null;
  price?: number | null;
  warning?: string | null;
  image_url?: string | null;
  description?: string | null;
  source?: string | null;
  source_url?: string | null;
  source2?: string | null;
  source2_url?: string | null;
  broadcaster_url?: string | null;
  mood?: string | string[] | null;
}

interface DisplayCard {
  id: string;
  name: string;
  typeKey: string;
  typeName: string;
  minAge: number;
  date: string;
  startDate: number;
  address: string;
  price: number;
  warning: string;
  img: string;
  description: string;
  source: string;
  sourceUrl: string;
  broadcasterUrl: string;
  moods: string[];
}

type SortOption = 'date-asc' | 'date-desc' | 'age-asc' | 'age-desc' | 'price-asc' | 'price-desc';

const CARD_PAGE_SIZE = 10;
const knownTypeLabels: Record<string, string> = {
  стендап: 'стендапы',
  фестиваль: 'фестивали',
  концерт: 'концерты',
};

const cardTypeLabels: Record<string, string> = {
  стендап: 'Стендап',
  фестиваль: 'Фестиваль',
  концерт: 'Концерт',
};

const inferTypeFromTitle = (title: string) => {
  const match = title.match(/^(спектакль|лекция|концерт|вечеринка|фестиваль|стендап)(?=$|[\s«"'-])/i);
  return match?.[1] ?? '';
};

const isBackendEvent = (value: unknown): value is BackendEvent =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const getColumnCount = () => {
  if (typeof window === 'undefined') return 3;
  if (window.innerWidth <= 640) return 1;
  if (window.innerWidth <= 1024) return 2;
  return 3;
};

const getDateInputValue = (timestamp: number) => {
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

type MoodId = 'fun' | 'calm' | 'energy' | 'date' | 'kids' | 'learn';

const moodOptions: { id: MoodId; label: string }[] = [
  { id: 'fun', label: 'Весело' },
  { id: 'calm', label: 'Спокойно' },
  { id: 'energy', label: 'Энергично' },
  { id: 'date', label: 'Для двоих' },
  { id: 'kids', label: 'С детьми' },
  { id: 'learn', label: 'Узнать новое' },
];

// Настроение определяется по типу, названию и описанию. Если в базе есть поле mood — берём его.
const moodRules: { id: MoodId; pattern: RegExp; includeDescription?: boolean }[] = [
  { id: 'fun', pattern: /стендап|стенд-ап|юмор|комеди|квн|вечерин|шоу|импров|квиз|капустник/ },
  { id: 'calm', pattern: /лекци|выставк|экскурс|музе|мастер-класс|поэз|литератур|камерн|органн|джаз|галере|кино|арт-/ },
  { id: 'energy', pattern: /концерт|фестивал|вечерин|танц|рок|рэп|клуб|дискотек|забег|турнир|спорт/ },
  { id: 'date', pattern: /романт|свидан|джаз|камерн|балет|опер[аы]|спектакл|кино|дегуст|ужин/ },
  { id: 'kids', pattern: /детск|детям|для детей|малыш|семейн|сказк|кукол|утренник|мульт|динозавр|зоопарк|цирк/, includeDescription: true },
  { id: 'learn', pattern: /лекци|мастер-класс|воркшоп|семинар|форум|экскурс|выставк|музе|лекторий|курс/ },
];

const moodAliases = new Map<string, MoodId>(
  moodOptions.flatMap(({ id, label }) => [[id, id], [label.toLocaleLowerCase('ru-RU'), id]] as [string, MoodId][]),
);

const getEventMoods = (event: BackendEvent, title: string, type: string, description: string): string[] => {
  const raw = Array.isArray(event.mood) ? event.mood : typeof event.mood === 'string' ? event.mood.split(/[,;]/) : [];
  const fromDatabase = raw
    .map(value => moodAliases.get(String(value).trim().toLocaleLowerCase('ru-RU')))
    .filter((id): id is MoodId => Boolean(id));
  if (fromDatabase.length > 0) return [...new Set(fromDatabase)];

  const base = `${type} ${title}`.toLocaleLowerCase('ru-RU');
  const full = `${base} ${description}`.toLocaleLowerCase('ru-RU');
  return moodRules
    .filter(rule => rule.pattern.test(rule.includeDescription ? full : base))
    .map(rule => rule.id);
};

type QuickDate = 'today' | 'tomorrow' | 'next-week';

const quickDateOptions: { id: QuickDate; label: string }[] = [
  { id: 'today', label: 'Сегодня' },
  { id: 'tomorrow', label: 'Завтра' },
  { id: 'next-week', label: 'На следующей неделе' },
];

const quickDateEmptyLabels: Record<QuickDate, string> = {
  today: 'сегодня',
  tomorrow: 'завтра',
  'next-week': 'на следующей неделе',
};

// Диапазон [from, to) в миллисекундах по местному времени. Неделя — с понедельника по воскресенье.
const getQuickDateRange = (id: QuickDate): [number, number] => {
  const now = new Date();
  const dayStart = (offsetDays: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays).getTime();

  if (id === 'today') return [dayStart(0), dayStart(1)];
  if (id === 'tomorrow') return [dayStart(1), dayStart(2)];

  const daysSinceMonday = (now.getDay() + 6) % 7;
  const nextMonday = 7 - daysSinceMonday;
  return [dayStart(nextMonday), dayStart(nextMonday + 7)];
};

const getSafeSourceUrl = (value: string | null | undefined) => {
  if (!value) return '';

  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
};

const mapBackendEvents = (data: unknown[]): DisplayCard[] =>
  data.filter(isBackendEvent).map((event, index) => {
    const title = typeof event.title === 'string' ? event.title.trim() || 'Мероприятие' : 'Мероприятие';
    const rawType = typeof event.type === 'string' ? event.type.trim() : '';
    const eventType = rawType || inferTypeFromTitle(title) || 'Другое';
    const typeKey = eventType.toLocaleLowerCase('ru-RU');
    const dateObj = typeof event.start_date === 'string' ? new Date(event.start_date) : null;
    const startDate = dateObj && !Number.isNaN(dateObj.getTime()) ? dateObj.getTime() : Number.POSITIVE_INFINITY;
    const formattedDate = Number.isFinite(startDate) ? new Date(startDate).toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit'
    }) : 'Дата уточняется';
    const address = typeof event.address === 'string' ? event.address.trim() : '';
    const warning = typeof event.warning === 'string' ? event.warning.trim() : '';
    const imageUrl = typeof event.image_url === 'string' ? event.image_url.trim() : '';
    const description = typeof event.description === 'string' ? event.description.trim() : '';
    const sourceOption = [
      { label: event.source, url: event.source_url },
      { label: event.source2, url: event.source2_url },
    ].map((option) => ({
      label: typeof option.label === 'string' ? option.label.trim() : '',
      url: getSafeSourceUrl(option.url),
    })).find((option) => option.label || option.url);

    return {
      id: String(event.id ?? `event-${index}`),
      name: title,
      typeKey,
      typeName: eventType,
      minAge: typeof event.age === 'number' && Number.isFinite(event.age) ? event.age : 0,
      date: formattedDate,
      startDate,
      address: address || 'Адрес уточняется',
      price: typeof event.price === 'number' && Number.isFinite(event.price) ? event.price : 0,
      warning,
      img: imageUrl || defPic,
      description: description || 'Описание не указано',
      source: sourceOption?.label || (sourceOption?.url ? 'Источник' : ''),
      sourceUrl: sourceOption?.url ?? '',
      broadcasterUrl: getSafeSourceUrl(event.broadcaster_url),
      moods: getEventMoods(event, title, eventType, description),
    };
  });

const Card = ({ card, onSelect }: { card: DisplayCard; onSelect: (card: DisplayCard) => void }) => {
  const [imgError, setImgError] = useState(false);
  const [imageLoading, setImageLoading] = useState(true);
  const typeCard = cardTypeLabels[card.typeKey] || card.typeName;

  return (
    <div
      className={`card ${imageLoading ? 'image-loading' : ''}`}
      data-card-id={card.id}
      role="button"
      tabIndex={0}
      aria-label={`Подробнее о мероприятии: ${card.name}`}
      onClick={(event) => {
        event.currentTarget.focus();
        onSelect(card);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(card);
        }
      }}
    >
      <div className="card-media">
        <img
          className="card-image"
          src={imgError ? defPic : card.img}
          alt={card.name}
          loading="lazy"
          decoding="async"
          onLoad={() => setImageLoading(false)}
          onError={() => {
            setImgError(true);
            setImageLoading(false);
          }}
        />
        <div className="card-overlay" />
        <div className="card-badges-container">
          <div className="badges-leftside">
            {typeCard && (
              <div className="card-badge card-badge-type">
                {typeCard}
              </div>
            )}
            <div className={`card-badge ${card.minAge === 18 ? 'redlabel' : ''}`}>
              {card.minAge}+
            </div>
          </div>
        </div>
      </div>
      {imageLoading && (
        <span className="card-image-loading" aria-hidden="true">
          <span className="card-image-spinner" />
        </span>
      )}
      <div className="card-content">

        <h3 className="card-title">{card.name}</h3>
        <div className="card-meta">
          <span className="card-meta-item">{card.date}</span>
          <span className="card-meta-item card-address">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" />
              <circle cx="12" cy="10" r="2.3" />
            </svg>
            <span>{card.address}</span>
          </span>
          <span className="card-price-button">
            {card.price === 0 ? 'Бесплатно' : card.price === -1 ? 'Свободный взнос' : `${card.price}₽`}
          </span>
        </div>
      </div>
    </div>
  );
};

const GalleryBar = ({ searchQuery, loadMoreContainer = null }: { searchQuery: string; loadMoreContainer?: HTMLElement | null }) => {
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [selectedAges, setSelectedAges] = useState<number[]>([]);
  const [events, setEvents] = useState<DisplayCard[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<DisplayCard | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [sortOption, setSortOption] = useState<SortOption>('date-asc');
  const [priceFrom, setPriceFrom] = useState('');
  const [priceTo, setPriceTo] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedQuickDates, setSelectedQuickDates] = useState<QuickDate[]>([]);
  const [selectedMoods, setSelectedMoods] = useState<MoodId[]>([]);
  const [scrollTargetId, setScrollTargetId] = useState<string | null>(null);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [columnCount, setColumnCount] = useState(getColumnCount);
  const [pagination, setPagination] = useState({ searchQuery, visibleCardCount: CARD_PAGE_SIZE });
  const sortMenuRef = useRef<HTMLDivElement>(null);
  const sortMenuButtonRef = useRef<HTMLButtonElement>(null);
  if (pagination.searchQuery !== searchQuery) {
    setPagination({ searchQuery, visibleCardCount: CARD_PAGE_SIZE });
  }
  const openEventDetails = useCallback((card: DisplayCard) => {
    const previousHistoryState = window.history.state;
    const modalHistoryState = typeof previousHistoryState === 'object' && previousHistoryState !== null
      ? { ...previousHistoryState, eventDetailsModal: true }
      : { eventDetailsModal: true };
    window.history.pushState(modalHistoryState, '', window.location.href);
    setSelectedEvent(card);
  }, []);
  const closeEventDetails = useCallback(() => {
    if (window.history.state?.eventDetailsModal) window.history.back();
    setSelectedEvent(null);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadEvents = async () => {
      try {
        const response = await fetch('https://astonishing-pastelito-e6e568.netlify.app/api/events/approved');
        if (!response.ok) throw new Error(`Ошибка HTTP: ${response.status}`);

        const data: unknown = await response.json();
        if (!Array.isArray(data)) throw new Error('Сервер вернул некорректный список мероприятий');

        if (!cancelled) setEvents(mapBackendEvents(data));
      } catch (err) {
        console.error('Ошибка загрузки мероприятий:', err);
        if (!cancelled) setError('Не удалось загрузить мероприятия. Проверьте подключение и попробуйте ещё раз.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void loadEvents();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    const updateColumnCount = () => setColumnCount(getColumnCount());
    window.addEventListener('resize', updateColumnCount, { passive: true });
    return () => window.removeEventListener('resize', updateColumnCount);
  }, []);

  useEffect(() => {
    if (!sortMenuOpen) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !sortMenuRef.current?.contains(event.target)) {
        setSortMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [sortMenuOpen]);

  const resetVisibleCards = () => {
    setPagination(current => ({ ...current, visibleCardCount: CARD_PAGE_SIZE }));
  };

  const handleTypeClick = (typeId: string) => {
    resetVisibleCards();
    setSelectedTypes(prev =>
      prev.includes(typeId)
        ? prev.filter(t => t !== typeId)
        : [...prev, typeId]
    );
  };

  const handleMoodClick = (id: MoodId) => {
    resetVisibleCards();
    setSelectedMoods(prev =>
      prev.includes(id)
        ? prev.filter(item => item !== id)
        : [...prev, id]
    );
  };

  const handleQuickDateClick = (id: QuickDate) => {
    resetVisibleCards();
    setSelectedQuickDates(prev =>
      prev.includes(id)
        ? prev.filter(item => item !== id)
        : [...prev, id]
    );
  };

  const handleAgeClick = (age: number) => {
    resetVisibleCards();
    setSelectedAges(prev =>
      prev.includes(age)
        ? prev.filter(selectedAge => selectedAge !== age)
        : [...prev, age]
    );
  };

  const categoryOptions = useMemo(() => {
    const categories = new Map<string, string>();
    events.forEach(({ typeKey, typeName }) => {
      if (!categories.has(typeKey)) categories.set(typeKey, typeName);
    });
    return Array.from(categories.entries()).map(([id, name]) => ({
      id,
      name: knownTypeLabels[id] || name,
    }));
  }, [events]);

  const availableMoods = useMemo(
    () => moodOptions.filter(({ id }) => events.some(card => card.moods.includes(id))),
    [events],
  );

  const ageOptions = useMemo(
    () => [...new Set(events.map(({ minAge }) => minAge))].sort((a, b) => a - b),
    [events],
  );

  const filteredCards = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase('ru-RU');
    const minimumPrice = priceFrom === '' ? null : Number(priceFrom);
    const maximumPrice = priceTo === '' ? null : Number(priceTo);
    const quickDateRanges = selectedQuickDates.map(getQuickDateRange);
    const matchingEvents = events.filter(card => {
      const matchesCategory = selectedTypes.length === 0 || selectedTypes.includes(card.typeKey);
      const matchesAge = selectedAges.length === 0 || selectedAges.includes(card.minAge);
      const searchableText = [card.name, card.typeName, card.date, card.address]
        .join(' ')
        .toLocaleLowerCase('ru-RU');
      const matchesPrice = (minimumPrice === null && maximumPrice === null)
        || (card.price >= 0
          && (minimumPrice === null || card.price >= minimumPrice)
          && (maximumPrice === null || card.price <= maximumPrice));
      const matchesDate = !selectedDate
        || (Number.isFinite(card.startDate) && getDateInputValue(card.startDate) === selectedDate);
      const matchesMood = selectedMoods.length === 0
        || selectedMoods.some(mood => card.moods.includes(mood));
      const matchesQuickDate = quickDateRanges.length === 0
        || (Number.isFinite(card.startDate)
          && quickDateRanges.some(([from, to]) => card.startDate >= from && card.startDate < to));
      return matchesCategory
        && matchesAge
        && matchesMood
        && matchesQuickDate
        && (!query || searchableText.includes(query))
        && matchesPrice
        && matchesDate;
    });
    const sortBy = sortOption.startsWith('date-')
      ? 'startDate'
      : sortOption.startsWith('age-')
        ? 'minAge'
        : 'price';
    const direction = sortOption.endsWith('-asc') ? 1 : -1;

    return [...matchingEvents].sort((a, b) => {
      const aValue = sortBy === 'price' && a.price < 0 ? Number.POSITIVE_INFINITY : a[sortBy];
      const bValue = sortBy === 'price' && b.price < 0 ? Number.POSITIVE_INFINITY : b[sortBy];
      if (aValue === bValue) return 0;
      return (aValue < bValue ? -1 : 1) * direction;
    });
  }, [events, searchQuery, selectedTypes, selectedAges, sortOption, priceFrom, priceTo, selectedDate, selectedQuickDates, selectedMoods]);

  const hasMoreCards = pagination.visibleCardCount < filteredCards.length;

  const loadMoreCards = () => {
    const firstNewCard = filteredCards[pagination.visibleCardCount];
    if (firstNewCard) setScrollTargetId(firstNewCard.id);
    setPagination(current => ({
      ...current,
      visibleCardCount: Math.min(current.visibleCardCount + CARD_PAGE_SIZE, filteredCards.length),
    }));
  };

  // После подгрузки плавно показываем первую новую карточку, иначе экран остаётся на футере
  useEffect(() => {
    if (!scrollTargetId) return;
    const target = document.querySelector(`[data-card-id="${CSS.escape(scrollTargetId)}"]`);
    if (target) {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
    setScrollTargetId(null);
  }, [scrollTargetId, pagination.visibleCardCount]);

  const visibleCards = useMemo(
    () => filteredCards.slice(0, pagination.visibleCardCount),
    [filteredCards, pagination.visibleCardCount],
  );

  const cardColumns = useMemo(() => {
    const columns: DisplayCard[][] = Array.from({ length: columnCount }, () => []);
    visibleCards.forEach((card, index) => {
      columns[index % columnCount].push(card);
    });
    return columns;
  }, [visibleCards, columnCount]);

  const clearFilters = () => {
    resetVisibleCards();
    setSelectedTypes([]);
    setSelectedAges([]);
    setPriceFrom('');
    setPriceTo('');
    setSelectedDate('');
    setSelectedMoods([]);
  };
  const hasQuickDates = selectedQuickDates.length > 0;
  const quickDatesLabel = selectedQuickDates
    .map(id => quickDateEmptyLabels[id])
    .join(', ');
  const hasActiveFilters = selectedTypes.length > 0 || selectedAges.length > 0 || priceFrom !== '' || priceTo !== '' || selectedDate !== '' || selectedMoods.length > 0;
  const activeFilterCount = selectedTypes.length + selectedAges.length
    + Number(priceFrom !== '') + Number(priceTo !== '') + Number(selectedDate !== '') + selectedMoods.length;
  const retryLoadEvents = () => {
    setError(null);
    setIsLoading(true);
    setReloadKey(key => key + 1);
  };

  const loadMoreSheet: ReactNode = hasMoreCards ? (
    <LoadMoreSheet key={pagination.visibleCardCount} onLoadMore={loadMoreCards} />
  ) : null;

  if (isLoading) {
    return (
      <div className="gallery-cards-canvas">
        <div className="gallery-loading-state" role="status" aria-live="polite">
          <div className="loading-state-heading">
            <span className="loading-spinner" aria-hidden="true" />
            <span>Загружаем мероприятия</span>
          </div>
          <div className="card-skeleton-grid" aria-hidden="true">
            {Array.from({ length: 6 }, (_, index) => (
              <div className="event-card-skeleton" key={index}>
                <span />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="gallery-cards-canvas">
        <div className="events-error-state" role="alert">
          <div className="events-error-icon" aria-hidden="true">!</div>
          <p>{error}</p>
          <button className="events-retry-button" type="button" onClick={retryLoadEvents}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M20 7v5h-5M4.9 9a7.5 7.5 0 0 1 12.4-2L20 12M4 17v-5h5m10.1 3a7.5 7.5 0 0 1-12.4 2L4 12" />
            </svg>
            <span>Обновить</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="gallery-cards-canvas">
      <div className="gallery-toolbar">
        <div className="quick-date-filters" role="group" aria-label="Быстрый выбор даты">
          {quickDateOptions.map(option => {
            const isActive = selectedQuickDates.includes(option.id);
            return (
              <button
                key={option.id}
                className={`category-chip quick-date-chip ${isActive ? 'active' : ''}`}
                onClick={() => handleQuickDateClick(option.id)}
                type="button"
                aria-pressed={isActive}
              >
                {isActive && <span className="chip-glow" />}
                <span className="chip-text">{option.label}</span>
              </button>
            );
          })}
        </div>
        <div
          ref={sortMenuRef}
          className="sort-dropdown"
          onKeyDown={event => {
            if (event.key === 'Escape' && sortMenuOpen) {
              event.stopPropagation();
              setSortMenuOpen(false);
              sortMenuButtonRef.current?.focus();
            }
          }}
        >
          <button
            ref={sortMenuButtonRef}
            id="event-sort-toggle"
            className="sort-dropdown-toggle"
            type="button"
            aria-expanded={sortMenuOpen}
            aria-controls="event-sort-menu"
            onClick={() => setSortMenuOpen(open => !open)}
          >
            <span>Фильтры</span>
            {activeFilterCount > 0 && <span className="filter-count">{activeFilterCount}</span>}
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="m7 10 5 5 5-5" />
            </svg>
          </button>
          <div
            id="event-sort-menu"
            className="sort-dropdown-panel"
            aria-labelledby="event-sort-toggle"
            hidden={!sortMenuOpen}
          >
            <label className="sort-control">
              <span>Порядок</span>
              <select
                value={sortOption}
                onChange={event => {
                  resetVisibleCards();
                  setSortOption(event.target.value as SortOption);
                }}
              >
                <option value="date-asc">Сначала ближайшие</option>
                <option value="date-desc">Сначала дальние</option>
                <option value="age-asc">По возрасту: младше</option>
                <option value="age-desc">По возрасту: старше</option>
                <option value="price-asc">По цене: дешевле</option>
                <option value="price-desc">По цене: дороже</option>
              </select>
            </label>
            {availableMoods.length > 0 && (
              <section className="sort-filter-section" aria-labelledby="event-mood-heading">
                <h3 className="sort-filter-heading" id="event-mood-heading">Настроение</h3>
                <div className="category-filter-list">
                  {availableMoods.map(mood => {
                    const isActive = selectedMoods.includes(mood.id);
                    return (
                      <button
                        key={mood.id}
                        className={`category-chip ${isActive ? 'active' : ''}`}
                        onClick={() => handleMoodClick(mood.id)}
                        type="button"
                        aria-pressed={isActive}
                      >
                        {isActive && <span className="chip-glow" />}
                        <span className="chip-text">{mood.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
            <section className="sort-filter-section" aria-labelledby="event-category-heading">
              <h3 className="sort-filter-heading" id="event-category-heading">Категории</h3>
              <div className="category-filter-list">
                {categoryOptions.map((type) => {
                  const isActive = selectedTypes.includes(type.id);
                  return (
                    <button
                      key={type.id}
                      className={`category-chip ${isActive ? 'active' : ''}`}
                      onClick={() => handleTypeClick(type.id)}
                      type="button"
                      aria-pressed={isActive}
                    >
                      {isActive && <span className="chip-glow" />}
                      <span className="chip-text">{type.name}</span>
                      <svg
                        className="chip-arrow"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M5 12h14M12 5l7 7-7 7"/>
                      </svg>
                    </button>
                  );
                })}
              </div>
            </section>
            {ageOptions.length > 0 && (
              <section className="sort-filter-section" aria-labelledby="age-filter-heading">
                <h3 className="sort-filter-heading" id="age-filter-heading">Возраст</h3>
                <div className="age-filter-options">
                  {ageOptions.map(age => {
                    const isActive = selectedAges.includes(age);
                    return (
                      <button
                        key={age}
                        className={`category-chip age-category-chip ${isActive ? 'active' : ''}`}
                        onClick={() => handleAgeClick(age)}
                        type="button"
                        aria-pressed={isActive}
                      >
                        {isActive && <span className="chip-glow" />}
                        <span className="chip-text">{age}+</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
            <fieldset className="price-range-control">
              <legend className="price-range-legend">Цена, ₽</legend>
              <div className="price-range-inputs">
                <input
                  type="number"
                  min="0"
                  max={priceTo || undefined}
                  step="any"
                  value={priceFrom}
                  onChange={event => {
                    resetVisibleCards();
                    setPriceFrom(event.target.value);
                  }}
                  placeholder="от"
                  aria-label="Цена от"
                />
                <span aria-hidden="true">–</span>
                <input
                  type="number"
                  min={priceFrom || '0'}
                  step="any"
                  value={priceTo}
                  onChange={event => {
                    resetVisibleCards();
                    setPriceTo(event.target.value);
                  }}
                  placeholder="до"
                  aria-label="Цена до"
                />
              </div>
            </fieldset>
            <label className="date-filter-control">
              <span>Дата</span>
              <input
                type="date"
                lang="ru"
                value={selectedDate}
                onChange={event => {
                  resetVisibleCards();
                  setSelectedDate(event.target.value);
                }}
                aria-label="Фильтр по дате"
              />
            </label>
            {hasActiveFilters && (
              <button className="clear-filters-button" type="button" onClick={clearFilters}>
                Сбросить фильтры
              </button>
            )}
          </div>
        </div>
      </div>

      {filteredCards.length === 0 ? (
        <div className="no-events-message">
          <p>
            {hasQuickDates
              ? `Мероприятия отсутствуют (${quickDatesLabel})`
              : searchQuery.trim()
              ? hasActiveFilters
                ? `По запросу «${searchQuery.trim()}» не найдено мероприятий с выбранными фильтрами`
                : `По запросу «${searchQuery.trim()}» ничего не найдено`
              : hasActiveFilters
                ? 'Нет мероприятий, подходящих под выбранные фильтры'
                : 'Нет мероприятий в выбранных категориях'}
          </p>
        </div>
      ) : (
        <div
          className="gallery-card-columns"
          style={{ gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))` }}
        >
          {cardColumns.map((column, columnIndex) => (
            <div className="gallery-card-column" key={columnIndex}>
              {column.map(card => (
                <Card key={card.id} card={card} onSelect={openEventDetails} />
              ))}
            </div>
          ))}
        </div>
      )}
      {selectedEvent && (
        <EventDetailsModal event={selectedEvent} onClose={closeEventDetails} />
      )}
      {loadMoreContainer ? createPortal(loadMoreSheet, loadMoreContainer) : loadMoreSheet}
    </div>
  );
};

export default GalleryBar;