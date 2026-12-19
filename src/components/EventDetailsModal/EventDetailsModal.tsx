import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import fallbackImage from '../../assets/background.png';
import './EventDetailsModal.css';

interface EventDetails {
  name: string;
  typeName: string;
  minAge: number;
  date: string;
  address: string;
  price: number;
  warning: string;
  img: string;
  description: string;
  source: string;
  sourceUrl: string;
  broadcasterUrl: string;
}

interface EventDetailsModalProps {
  event: EventDetails;
  onClose: () => void;
}

const EventDetailsModal = ({ event, onClose }: EventDetailsModalProps) => {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState(event.img);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleEscape = (keyboardEvent: globalThis.KeyboardEvent) => {
      if (keyboardEvent.key === 'Escape' || keyboardEvent.key === 'ArrowLeft' || keyboardEvent.key === 'ArrowRight') {
        onClose();
      }
    };

    const handleBackNavigation = () => onClose();

    window.addEventListener('keydown', handleEscape);
    window.addEventListener('popstate', handleBackNavigation);

    return () => {
      window.removeEventListener('keydown', handleEscape);
      window.removeEventListener('popstate', handleBackNavigation);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [onClose]);

  const containFocus = (keyboardEvent: KeyboardEvent<HTMLDivElement>) => {
    if (keyboardEvent.key !== 'Tab') return;

    const focusableElements = dialogRef.current?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    if (!focusableElements?.length) {
      keyboardEvent.preventDefault();
      dialogRef.current?.focus();
      return;
    }

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    if (keyboardEvent.shiftKey && document.activeElement === firstElement) {
      keyboardEvent.preventDefault();
      lastElement.focus();
    } else if (!keyboardEvent.shiftKey && document.activeElement === lastElement) {
      keyboardEvent.preventDefault();
      firstElement.focus();
    }
  };

  const priceLabel = event.price === 0
    ? 'Бесплатно'
    : event.price < 0
      ? 'Свободный взнос'
      : `${event.price.toLocaleString('ru-RU')} ₽`;

  return (
    <div
      className="event-modal-backdrop"
      onClick={(clickEvent) => {
        if (clickEvent.target === clickEvent.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="event-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-modal-title"
        tabIndex={-1}
        onKeyDown={containFocus}
      >
        <div className="event-modal-artwork" aria-hidden="true">
          <img
            src={image}
            alt=""
            onError={() => {
              if (image !== fallbackImage) setImage(fallbackImage);
            }}
          />
        </div>
        <div className="event-modal-shade" aria-hidden="true" />
        <button
          ref={closeButtonRef}
          className="event-modal-close"
          type="button"
          aria-label="Закрыть окно"
          onClick={onClose}
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>

        <div className="event-modal-content">
          <div className="event-modal-glass">
            <div className="event-modal-badges">
              <div className="event-modal-primary-badges">
                <span className="event-modal-type">{event.typeName}</span>
                <span className={`event-modal-age ${event.minAge >= 18 ? 'adult' : ''}`}>
                  {event.minAge}+
                </span>
              </div>
              {event.source && (
                event.sourceUrl ? (
                  <a
                    className="event-modal-source"
                    href={event.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Источник: ${event.source} (откроется в новой вкладке)`}
                  >
                    {event.source}
                  </a>
                ) : (
                  <span className="event-modal-source">{event.source}</span>
                )
              )}
            </div>z7
            <h2 id="event-modal-title">
              {event.broadcasterUrl ? (
                <a
                  className="event-modal-title-link"
                  href={event.broadcasterUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${event.name} (откроется в новой вкладке)`}
                >
                  {event.name}
                </a>
              ) : (
                event.name
              )}
            </h2>
            {event.warning && (
              <div className="event-modal-warning" role="note">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M12 3.5 2.8 20h18.4L12 3.5Z" />
                  <path d="M12 9v5m0 3h.01" />
                </svg>
                <span>{event.warning}</span>
              </div>
            )}
            <div className="event-modal-details">
              <div className="event-modal-detail">
                <span className="event-modal-detail-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <rect x="3.5" y="5" width="17" height="16" rx="3" />
                    <path d="M7.5 3v4M16.5 3v4M3.5 10h17" />
                  </svg>
                </span>
                <span>{event.date}</span>
              </div>
              <div className="event-modal-detail">
                <span className="event-modal-detail-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" />
                    <circle cx="12" cy="10" r="2.3" />
                  </svg>
                </span>
                <span>{event.address}</span>
              </div>
            </div>
            <div className="event-modal-description">
              {event.description}
            </div>
            <div className="event-modal-footer">
              <span className="event-modal-price-label">Стоимость билета</span>
              <span className="event-modal-price">{priceLabel}</span>
            </div>
          </div>
          <p className="event-modal-hint">Нажмите вне окна или Esc, чтобы закрыть</p>
        </div>
      </div>
    </div>
  );
};

export default EventDetailsModal;
