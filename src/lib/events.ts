import defPic from '../assets/logo.png';

export const EVENTS_URL = 'https://astonishing-pastelito-e6e568.netlify.app/api/events/approved';

export interface BackendEvent {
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

export interface DisplayCard {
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

export const knownTypeLabels: Record<string, string> = {
  стендап: 'стендапы',
  фестиваль: 'фестивали',
  концерт: 'концерты',
};

export const cardTypeLabels: Record<string, string> = {
  стендап: 'Стендап',
  фестиваль: 'Фестиваль',
  концерт: 'Концерт',
};

export const inferTypeFromTitle = (title: string) => {
  const match = title.match(/^(спектакль|лекция|концерт|вечеринка|фестиваль|стендап)(?=$|[\s«"'-])/i);
  return match?.[1] ?? '';
};

export const isBackendEvent = (value: unknown): value is BackendEvent =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const getDateInputValue = (timestamp: number) => {
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

export type MoodId = 'fun' | 'calm' | 'energy' | 'date' | 'kids' | 'learn';

export const moodOptions: { id: MoodId; label: string }[] = [
  { id: 'fun', label: 'Весело' },
  { id: 'calm', label: 'Спокойно' },
  { id: 'energy', label: 'Энергично' },
  { id: 'date', label: 'Для двоих' },
  { id: 'kids', label: 'С детьми' },
  { id: 'learn', label: 'Узнать новое' },
];

// Настроение определяется по типу, названию и описанию. Если в базе есть поле mood — берём его.
export const moodRules: { id: MoodId; pattern: RegExp; includeDescription?: boolean }[] = [
  { id: 'fun', pattern: /стендап|стенд-ап|юмор|комеди|квн|вечерин|шоу|импров|квиз|капустник/ },
  { id: 'calm', pattern: /лекци|выставк|экскурс|музе|мастер-класс|поэз|литератур|камерн|органн|джаз|галере|кино|арт-/ },
  { id: 'energy', pattern: /концерт|фестивал|вечерин|танц|рок|рэп|клуб|дискотек|забег|турнир|спорт/ },
  { id: 'date', pattern: /романт|свидан|джаз|камерн|балет|опер[аы]|спектакл|кино|дегуст|ужин/ },
  { id: 'kids', pattern: /детск|детям|для детей|малыш|семейн|сказк|кукол|утренник|мульт|динозавр|зоопарк|цирк/, includeDescription: true },
  { id: 'learn', pattern: /лекци|мастер-класс|воркшоп|семинар|форум|экскурс|выставк|музе|лекторий|курс/ },
];

export const moodAliases = new Map<string, MoodId>(
  moodOptions.flatMap(({ id, label }) => [[id, id], [label.toLocaleLowerCase('ru-RU'), id]] as [string, MoodId][]),
);

export const getEventMoods = (event: BackendEvent, title: string, type: string, description: string): string[] => {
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

export const getSafeSourceUrl = (value: string | null | undefined) => {
  if (!value) return '';

  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
};

export const mapBackendEvents = (data: unknown[]): DisplayCard[] =>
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


export const fetchApprovedEvents = async (): Promise<DisplayCard[]> => {
  const response = await fetch(EVENTS_URL);
  if (!response.ok) throw new Error(`Ошибка HTTP: ${response.status}`);

  const data: unknown = await response.json();
  if (!Array.isArray(data)) throw new Error('Сервер вернул некорректный список мероприятий');

  return mapBackendEvents(data);
};
