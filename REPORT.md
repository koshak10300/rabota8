# Отчёт. Практическая работа № 8

ФИО: Захарченко Константин Геннадьевич
Группа: 2024-ФГиИБ-ИС-1б
Дата: 21.12.26
Репозиторий: https://github.com/koshak10300/rabota8

## 1. Архитектура

### Дерево проекта

spacebook/
├── data/
│   ├── bookings.json
│   ├── services.json
│   ├── spaces.json
│   └── tariffs.json
├── server/
│   └── index.js
├── src/
│   ├── domain/
│   │   ├── pricing.js
│   │   └── validation.js
│   ├── services/
│   │   └── api.js
│   ├── state/
│   │   └── draft.js
│   ├── styles/
│   │   ├── main.css
│   │   └── tokens.css
│   ├── views/
│   │   └── templates.js
│   ├── main.js
│   └── router.js
├── tests/
│   ├── example.spec.js
│   └── booking.spec.js
├── API.md
├── index.html
├── package.json
├── playwright.config.js
├── README.md
├── REPORT.md
├── TEST-CASES.md
└── vite.config.js

### Маршруты

| URL | Экран | Обработчик |
|---|---|---|
| `/` | Главная | `renderHome` |
| `/spaces` | Каталог | `renderCatalog` |
| `/spaces/:id` | Карточка помещения | `renderDetail` |
| `/booking/:id/:step` | Мастер, шаги 1–4 | `renderBooking` |
| `/confirmation/:id` | Подтверждение | `renderConfirmation` |
| `/my-bookings` | История (seed:false) | `renderHistory` |
| прочие | 404 приложения | `showNotFound` |

### Ответственность модулей

**`src/router.js`** — сопоставление статических и динамических URL, `navigate` (pushState/replaceState), обработка `popstate`, перехват кликов по `a[data-route]` с фильтрацией внешних и модифицированных кликов. Возвращает `{name, params}` через `matchRoute`.

**`src/main.js`** — оркестрация: выбор рендера по маршруту, загрузка данных через API, работа с формой мастера, расчёт и отображение цены, POST, обработка 201/409/422/сети, guard-редиректы через `replaceState`.

**`src/domain/pricing.js`** — чистая функция `calculatePrice(room, draft, services, tariffs)`: аренда, скидка, услуги, итог. Без DOM и storage.

**`src/domain/validation.js`** — `validateStep(step, draft, room, meta)`: независимая проверка шагов 1–4, возвращает `{valid, errors}`. Шаг 4 валидирует всё сразу.

**`src/state/draft.js`** — `loadDraft/saveDraft/resetDraft`: JSON с `version:1`, ключ `spacebook:draft:v1`, устойчивость к битому JSON и недоступному storage.

**`src/services/api.js`** — HTTP-адаптер (предоставлен), отдаёт `e.status` для 404/409/422.

**`src/views/templates.js`** — HTML-шаблоны и фабрика карточки (предоставлены), данные заполняются через `textContent`.

### Где что хранится

| Состояние | Где |
|---|---|
| Черновик | `localStorage['spacebook:draft:v1']` = `{version:1, spaceId, date, startHour, hours, people, serviceIds}` |
| Вычисляемая цена | не хранится, вычисляется `calculatePrice` в `main.js` при каждом рендере/вводе |
| Ошибки валидации | эфемерно в `renderBooking`, выводятся в `#form-error` и `aria-invalid` |
| Состояние запроса | флаг `bookingRequestInFlight` в `main.js`, блокирует повторный submit |
| Конфликт | `lastConflict` в `main.js` (spaceId, date, message, intervals), показывается на шаге 2 |

## 2. Пользовательский сценарий

### Успешный сценарий

`/` → «Открыть каталог» → `/spaces` → `/spaces/2` → «Забронировать» → `/booking/2/1` → выбор помещения → `/booking/2/2` → дата/начало/часы/участники → `/booking/2/3` → услуги → `/booking/2/4` → «Подтвердить» → POST `/api/bookings` → 201 → `/confirmation/:id` → черновик удалён → `/my-bookings`.

### Альтернативный сценарий (конфликт 409)

Комната 2, будний день из `/api/meta.fixtureDates.weekday`, 12:00–14:00 → POST → 409 → `navigate('/booking/2/2', {replace:true})` → на шаге 2 показывается notice с занятыми интервалами (GET `/api/bookings?spaceId=2&date=...`) и подсказкой свободного слота → пользователь меняет время → снова шаги 3–4 → 201.

### Восстановление черновика

- При входе в `/booking/:id/:step` вызывается `loadDraft()`.
- Если черновика нет или `draft.spaceId !== id` из URL — создаётся новый `emptyDraft()` с `spaceId` из URL, старые параметры другой комнаты не используются.
- Если JSON битый или `version !== 1` — `loadDraft` возвращает `null`, приложение стартует с шага 1, не падает.
- Каждое изменение поля в шаге 2 и чекбоксов в шаге 3 немедленно пишет черновик.
- При `F5` на шаге 3 черновик восстанавливается, guard проверяет полноту шагов 1–3.

### Guard

- `firstIncompleteStep(draft, room, meta)` возвращает первый неполный шаг 1–3 или 4.
- Если `step > firstIncompleteStep` — `navigate('/booking/:id/:first', {replace:true})`.
- Прямой вход на `/booking/2/4` без данных → редирект на шаг 2.
- Кнопка «Назад» не уничтожает черновик.

### Смена помещения

- В шаге 1 `select` при изменении:
  - `draft.spaceId = newId`;
  - `draft.serviceIds` фильтруются по `services` новой комнаты (несовместимые удаляются);
  - `saveDraft`;
  - `navigate('/booking/:newId/1', {replace:true})`.
- Некорректное число участников для новой комнаты ловится на шаге 2 (`people > capacity` → ошибка поля).

### Отмена

- Кнопка «Отменить оформление» → `confirm()` → при согласии `resetDraft()` и переход на `/spaces`.
- При успешном POST черновик удаляется автоматически.

## 3. Бизнес-логика

### Алгоритм цены (`calculatePrice`)

1. Проверка полноты: без валидной даты и положительных целых часов → `total: null`.
2. `weekend = [0,6].includes(new Date(date+'T12:00:00').getDay())`.
3. `factor = weekend ? tariffs.weekendFactor : 1`.
4. `rent = hourlyRate * hours * factor`.
5. `discount = hours >= tariffs.discountFromHours ? rent * tariffs.discountRate : 0`.
6. `extras` = сумма цен выбранных услуг (разово).
7. `total = Math.round(rent - discount + extras)`.

### Ручные расчёты

**Будний день, 1200 ₽/ч, 3 ч, без услуг**
- rent = 1200 × 3 × 1 = 3600
- discount = 0 (3 < 4)
- total = **3600 ₽**

**Будний день, 1200 ₽/ч, 4 ч, без услуг**
- rent = 1200 × 4 × 1 = 4800
- discount = 4800 × 0.1 = 480
- total = 4800 − 480 = **4320 ₽**

**Выходной, 1200 ₽/ч, 4 ч, проектор 500 ₽**
- rent = 1200 × 4 × 1.2 = 5760
- discount = 5760 × 0.1 = 576
- extras = 500
- total = 5760 − 576 + 500 = **5684 ₽**

### Граничные значения

- `hours = 4` → скидка применяется (`>= discountFromHours`); `hours = 3` → нет.
- `hours = 1..8`, `startHour = 9..19`, `startHour + hours <= 20`.
- `people` — целое 1..capacity.
- `date` — валидный календарный день, `>= meta.today` (локальная дата сервера).
- `serviceIds` — без дублей, только из `room.services`.

### Проверка конфликта

- Клиент не делает авторитетную проверку — только POST.
- Сервер проверяет пересечение полуоткрытых интервалов `[startHour, startHour+hours)` для пары `(spaceId, date)`.
- На 409 клиент:
  - сохраняет черновик (он и так в localStorage);
  - запрашивает `GET /api/bookings?spaceId&date`;
  - возвращает на шаг 2 через `replaceState`;
  - показывает занятые интервалы и предлагает свободный слот той же длительности;
  - не отправляет POST автоматически.
- Повторное нажатие «Подтвердить» блокируется флагом `bookingRequestInFlight` и `disabled` кнопки.
- Клиент не передаёт `total` — сервер считает сам.

## 4. Тестирование

- Чек-лист T01–T16 заполнен в `TEST-CASES.md` — все пункты «Проверено».
- Скриншоты 320 px и 1440 px — `docs/screenshots/320.png`, `docs/screenshots/1440.png`.
- Network: POST `/api/bookings` → 201 и → 409 — `docs/screenshots/network-201.png`, `docs/screenshots/network-409.png`.
- Восстановление черновика: T05 — проверено, `localStorage` содержит `{version:1, ...}`.
- E2E (`tests/booking.spec.js`): два самостоятельных теста — восстановление черновика и 409. Вывод `npm run test:e2e`:
