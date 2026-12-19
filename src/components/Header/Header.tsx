import { useState, useEffect, useRef } from 'react';
import './Header.css';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onInviteClick?: () => void;
}

const Header = ({ searchQuery, onSearchChange, onInviteClick }: HeaderProps) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchToggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  const closeSearch = () => {
    setSearchOpen(false);
    onSearchChange('');
    searchToggleRef.current?.focus();
  };

  return (
    <header className={`header ${isScrolled ? 'header-collapsed' : 'header-expanded'} ${searchOpen ? 'header-search-open' : ''}`}>
      <div className="header-container">
        <div className="header-left">
          <div className="logo-wrapper">
            <div className="logo">
              <span className="logo-text">УлДвиж</span>
            </div>
          </div>
        </div>

        <div className="header-right">
          <div
            className={`header-search-field ${searchOpen ? 'open' : ''}`}
            aria-hidden={!searchOpen}
          >
              <input
                ref={searchInputRef}
                id="header-search-input"
                type="search"
                value={searchQuery}
                disabled={!searchOpen}
                onChange={event => onSearchChange(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Escape') closeSearch();
                }}
                aria-label="Поиск по мероприятиям"
                placeholder="Найти мероприятие"
              />
              {searchQuery && (
                <button
                  className="header-search-clear"
                  type="button"
                  aria-label="Очистить поиск"
                  disabled={!searchOpen}
                  onClick={() => {
                    onSearchChange('');
                    searchInputRef.current?.focus();
                  }}
                >
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="m6 6 12 12M18 6 6 18" />
                  </svg>
                </button>
              )}
          </div>
          <button
            ref={searchToggleRef}
            className={`header-search-toggle ${searchOpen ? 'active' : ''}`}
            type="button"
            aria-label={searchOpen ? 'Закрыть поиск' : 'Открыть поиск'}
            aria-expanded={searchOpen}
            aria-controls="header-search-input"
            onClick={() => searchOpen ? closeSearch() : setSearchOpen(true)}
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="10.8" cy="10.8" r="6.3" />
              <path d="m15.4 15.4 4.1 4.1" />
            </svg>
          </button>
          {onInviteClick && (
            <button
              className="header-search-toggle header-invite-toggle"
              type="button"
              aria-label="Позвать друга: выбрать мероприятия вместе"
              title="Позвать друга"
              onClick={onInviteClick}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="9.5" cy="8.5" r="3.3" />
                <path d="M3.5 19c.6-3.2 3-5 6-5s5.4 1.8 6 5M18 8v6M15 11h6" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;