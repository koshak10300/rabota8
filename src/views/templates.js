// Layouts only. Bind data/events and select the correct view yourself.
export const home = `
<h1>Найдите место для продуктивной работы</h1>
<section class="panel stack">
  <h2>Выберите помещение, время и услуги</h2>
  <p class="muted">Онлайн-бронирование рабочих пространств</p>
  <div><a class="button" data-route href="/spaces">Открыть каталог</a></div>
</section>`;

export const catalog = `
<h1>Каталог помещений</h1>
<p class="muted" id="catalog-count"></p>
<div id="catalog-status" role="status"></div>
<section class="grid" id="space-list" aria-label="Помещения"></section>`;

export const detail = `
<div class="stack detail-head">
  <h1 id="space-name">Помещение</h1>
  <a data-route href="/spaces">← В каталог</a>
</div>
<div class="layout">
  <section class="panel stack">
    <div class="thumb" id="space-thumb">Помещение</div>
    <p id="space-meta"></p>
    <p id="space-description" class="muted"></p>
  </section>
  <aside class="panel stack">
    <p class="price" id="space-rate"></p>
    <p class="muted small">Оплата в учебном кейсе не производится.</p>
    <a class="button" id="start-booking" data-route href="#">Забронировать</a>
  </aside>
</div>`;

export const booking = `
<a data-route href="/spaces">← Каталог</a>
<h1>Оформление бронирования</h1>
<ol class="steps" aria-label="Этапы">
  <li data-step="1">1. Помещение</li>
  <li data-step="2">2. Дата и время</li>
  <li data-step="3">3. Услуги</li>
  <li data-step="4">4. Проверка</li>
</ol>
<div class="layout">
  <section class="panel">
    <form id="booking-form" class="stack" novalidate>
      <div id="step-content"></div>
      <p id="form-error" class="error" role="alert"></p>
      <div class="actions">
        <button type="button" class="secondary" id="prev-step">Назад</button>
        <button type="submit" id="next-step">Продолжить</button>
      </div>
      <div><button type="button" class="link-button" id="cancel-draft">Отменить оформление</button></div>
    </form>
  </section>
  <aside class="panel" aria-label="Расчёт стоимости">
    <h2>Ваше бронирование</h2>
    <div id="summary" aria-live="polite" class="stack"></div>
    <p class="price" id="total">— ₽</p>
  </aside>
</div>`;

export const step1 = `
<h2>Помещение</h2>
<div class="stack">
  <label>Помещение
    <select id="space-select" name="spaceId" required></select>
  </label>
  <p id="space-capacity-note" class="muted"></p>
</div>`;

export const step2 = `
<div class="stack">
  <h2>Дата и время</h2>
  <div class="fields-grid">
    <label>Дата<input name="date" type="date" placeholder="YYYY-MM-DD" required></label>
    <label>Начало<input name="startHour" type="number" min="9" max="19" step="1" placeholder="09:00" required></label>
    <label>Часы<input name="hours" type="number" min="1" max="8" step="1" required></label>
    <label>Участники<input name="people" type="number" min="1" step="1" required></label>
  </div>
</div>`;

export const step3 = `
<h2>Дополнительные услуги</h2>
<fieldset>
  <legend class="sr-only">Выберите услуги</legend>
  <div id="service-options" class="stack"></div>
</fieldset>`;

export const step4 = `
<h2>Проверьте данные</h2>
<div id="review" class="stack review"></div>`;

export const confirmation = `
<section class="panel">
  <h1>Бронирование оформлено</h1>
  <div id="booking-result" class="result-card stack"></div>
  <div class="actions">
    <a class="button" data-route href="/my-bookings">Мои бронирования</a>
    <a class="button secondary" data-route href="/spaces">В каталог</a>
  </div>
</section>`;

export const history = `
<h1>Мои бронирования</h1>
<div id="bookings-list" class="stack"></div>`;

export const notFound = `
<section class="panel stack">
  <h1>404 — Страница не найдена</h1>
  <div><a class="button" data-route href="/">На главную</a></div>
</section>`;

export const card = () => {
  const el = document.createElement('article');
  el.className = 'space-card stack';
  el.innerHTML = '<div class="thumb">Помещение</div><h2></h2><p class="muted"></p><p class="price"></p><a class="button" data-route>Подробнее</a>';
  return el;
};