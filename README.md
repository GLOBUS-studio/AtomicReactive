# AtomicReact

Лёгкий реактивный UI-фреймворк без сборщика: обычные браузерные скрипты и опциональный PHP-бэкенд.

- Нет npm-зависимостей во время выполнения.
- Нет `dist/`, ESM-сборки и TypeScript.
- Отдельные файлы `js/*.js` подключаются как classic scripts.
- Есть PHP-фасад, CSRF, авторизация, SSR и гидратация.

## Установка

```bash
git clone https://github.com/GLOBUS-studio/AtomicReactive.git
```

Модули подключаются **до** `atomic.js`: при старте он запоминает доступные `AtomicVDom`, `AtomicRenderer`, `AtomicLifecycle`, `AtomicStore` и `AtomicRouter`.

```html
<script src="js/reactive.js"></script>
<script src="js/component-lifecycle.js"></script>
<script src="js/virtual-dom.js"></script>
<script src="js/client-renderer.js"></script>
<script src="js/atomic.js"></script>
```

Дополнительные модули:

| Файл | Глобал | Назначение |
|---|---|---|
| `state-management.js` | `AtomicStore` | Хранилище, мутации, actions |
| `router.js` | `AtomicRouter` | Hash/history-роутер |
| `form-binding.js` | `AtomicForms` | Формы и валидация |
| `i18n.js` | `AtomicI18n` | Переводы, plural, форматирование |
| `styles.js` | `AtomicStyles` | Скоупленные и глобальные стили |
| `animations.js` | `AtomicAnimate` | Пресеты анимаций |
| `hydration.js` | `AtomicHydration` | Гидратация SSR-разметки |
| `server-side-rendering.js` | `AtomicSSR` | Рендер в строку в Node.js |

## Быстрый старт

```html
<div id="app"></div>

<script src="js/reactive.js"></script>
<script src="js/component-lifecycle.js"></script>
<script src="js/virtual-dom.js"></script>
<script src="js/client-renderer.js"></script>
<script src="js/atomic.js"></script>

<script>
AtomicReact.defineComponent({
    id: 'counter',
    template: `
        <div>
            <h2>{{ state.count }}</h2>
            <button @click="increment">+</button>
        </div>
    `,
    data: { count: 0 },
    methods: {
        increment() {
            this.state.count++;
        }
    }
});

AtomicReact.mount('counter', '#app');
</script>
```

`data` может быть объектом или функцией. `computed` задаётся явно:

```js
AtomicReact.defineComponent({
    id: 'price',
    template: '<p>{{ total }}</p>',
    data: { price: 10, count: 2 },
    computed: {
        total() {
            return this.state.price * this.state.count;
        }
    }
});
```

## Шаблоны

- `{{ expression }}` — текст с экранированием HTML.
- `:attr="expression"` — атрибут.
- `:class="{ active: state.active }"` — классы.
- `@click="method"` — обработчик получает событие первым аргументом.
- `@click="method(arg)"` — сначала аргументы, событие последним.
- `@click.prevent` / `.stop` — модификаторы.
- `v-model="state.field"` — двусторонняя привязка для текстовых полей.
- `v-for="item in state.items"` — списки; поддерживаются массивы и объекты.
- `v-if="expression"` — скрывает элемент через `display:none`.

У компонента должен быть один корневой узел.

## Хранилище и роутер

```js
const store = AtomicReact.createStore({
    state: { count: 0 },
    mutations: {
        increment(state) {
            state.count++;
        }
    },
    actions: {
        async incrementLater({ commit }) {
            await new Promise(resolve => setTimeout(resolve, 100));
            commit('increment');
        }
    }
});

store.commit('increment');
await store.dispatch('incrementLater');

const router = AtomicReact.createRouter({
    mode: 'hash',
    routes: [
        { path: '/', component: 'home' },
        { path: '/users/:id', component: 'user-page' },
        { path: '*', component: 'not-found' }
    ]
});

router.start('#app');
router.navigate('/users/1');
```

Маршрут может содержать компонент, его id или функцию. `router.subscribe(callback)` возвращает функцию отписки.

## PHP

```php
<?php
require_once 'AtomicReact.php';

class UserComponent extends AtomicComponent {
    public function render() {
        return '<div class="user">' . htmlspecialchars($this->state['name']) . '</div>';
    }

    public function getJSMethods() {
        return [
            'reload' => 'function() { AtomicReact.sendToServer("' . $this->id . '", "getState", {}); }'
        ];
    }
}

$component = AtomicReact::registerComponent(
    new UserComponent([], ['name' => 'Иван'])
);

echo AtomicReact::renderClientLib();
echo $component->toHTML();
```

### AJAX и компоненты

`AtomicReact::registerComponent()` сохраняет описание компонента в сессии. AJAX-запрос приходит отдельным процессом, поэтому класс компонента должен быть доступен и в обработчике.

Создайте `components.php` в корне проекта:

```php
<?php
require_once __DIR__ . '/AtomicReact.php';
require_once __DIR__ . '/php-handlers.php';

class UserComponent extends AtomicComponent { /* ... */ }
```

`AtomicReact::init()` автоматически подключает `components.php`, если файл есть в `basePath`. В примерах эту роль играет `examples/components.php`.

Обработчики:

- `atomic_handler.php` — одиночные запросы.
- `batch_handler.php` — пакетные запросы, по умолчанию требует авторизацию.
- `auth.php` — логин, токены, роли, brute-force защита.
- `php-handlers.php` — `AtomicPHPHandler` и `AtomicComponentWithHandlers`.

CSRF включён по умолчанию. Токен: `AtomicReact::generateCsrfToken()`; передавайте `csrf_token` или `X-CSRF-Token`.

Пользователи для `batch_handler.php`:

```bash
cd tools
php create-user.php --username=admin --password=secret --role=admin
```

## SSR

```js
const AtomicSSR = require('./js/server-side-rendering.js');

const { html, state } = AtomicSSR.renderToString({
    template: '<div>{{ state.title }}</div>',
    state: { title: 'Hello' }
});
```

`renderToString(component, { hydrate: false })` отключает вставку state-скрипта.

## Тесты

```bash
npm install
npm test

composer install
npm run test:php
```

JS-тесты используют Node test runner и jsdom. PHP-тесты используют PHPUnit и Xdebug.

## Ограничения

- Шаблоны компилируются через `new Function`; для строгого CSP нужен другой рендерер.
- `v-if` скрывает элемент, а не удаляет его из DOM.
- `v-model` реализован для текстовых полей; checkbox/radio связывайте через `:checked` и события.
- `AtomicVDom` требует один корневой узел.
