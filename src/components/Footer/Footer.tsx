import './Footer.css';

const Footer = () => (
  <footer className="site-footer">
    <div className="site-footer-inner">
      <span className="site-footer-brand">УлДвиж</span>
      <div className="site-footer-notes">
        <p>Проект создан студентами УлГТУ.</p>
        <p>Все фотографии взяты из открытых источников.</p>
        <p>Информация о мероприятиях не является рекламой.</p>
      </div>
    </div>
    <p className="site-footer-contact">
      Вы организатор мероприятий? Напишите нам на{' '}
      <a href="mailto:ps3040678@gmail.com">ps3040678@gmail.com</a>
      {' '}— и мы добавим ваше мероприятие на сайт.
    </p>
  </footer>
);

export default Footer;
