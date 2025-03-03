# AtomicReact

AtomicReact - это легковесный фреймворк для создания пользовательских интерфейсов на React.

## Структура проекта

*   **atomic-react/** - Код фреймворка.
*   **examples/** - Примеры использования фреймворка.

## Начало работы

1.  Установите зависимости: `npm install`
2.  Запустите примеры: `npm start`

## Документация

Документация находится в разработке.

## Возможности

- Виртуальный DOM для эффективных обновлений интерфейса
- Компонентная архитектура
- Двустороннее связывание данных
- Централизованное управление состоянием (Store)
- Маршрутизация (Router)
- Интернационализация (i18n)
- Изолированные компонентные стили
- Анимации и переходы
- Поддержка форм с валидацией
- Инструменты разработчика
- Серверный рендеринг (SSR)
- Гидратация клиентского приложения
- Интеграция с PHP и другими серверными языками

## Установка

```bash
# Клонируем репозиторий
git clone https://github.com/yourusername/atomic-react.git

# Переходим в директорию проекта
cd atomic-react

# Для PHP проектов достаточно скопировать js и php файлы в проект
cp -r js/ /path/to/your/project/js/
cp *.php /path/to/your/project/
```

## Использование

### Простой компонент

```javascript
// Определяем компонент
AtomicReact.defineComponent({
    id: 'hello-world',
    template: `
        <div class="hello">
            <h1>{{ state.message }}</h1>
            <button @click="changeMessage">Изменить</button>
        </div>
    `,
    data: {
        message: 'Привет, мир!'
    },
    methods: {
        changeMessage() {
            this.state.message = 'Hello, AtomicReact!';
        }
    }
});

// Монтируем компонент
document.addEventListener('DOMContentLoaded', () => {
    const helloComponent = AtomicReact.getComponent('hello-world');
    helloComponent.mount('#app');
});
```

### Компонент с хранилищем состояния

```javascript
// Создаем хранилище состояния
const store = AtomicReact.createStore({
    state: {
        count: 0
    },
    mutations: {
        INCREMENT(state) {
            state.count++;
        },
        DECREMENT(state) {
            state.count--;
        }
    },
    actions: {
        incrementAsync({ commit }) {
            setTimeout(() => {
                commit('INCREMENT');
            }, 1000);
        }
    }
});

// Определяем компонент, связанный с хранилищем
AtomicReact.defineComponent({
    id: 'counter',
    template: `
        <div class="counter">
            <p>Счет: {{ state.count }}</p>
            <button @click="increment">+</button>
            <button @click="decrement">-</button>
            <button @click="incrementAsync">+ async</button>
        </div>
    `,
    data() {
        return {
            count: store.state.count
        };
    },
    methods: {
        increment() {
            store.commit('INCREMENT');
        },
        decrement() {
            store.commit('DECREMENT');
        },
        incrementAsync() {
            store.dispatch('incrementAsync');
        }
    },
    lifecycle: {
        mounted() {
            // Подписка на изменения хранилища
            this.unsubscribe = store.subscribe(() => {
                this.setState({ count: store.state.count });
            });
        },
        beforeDestroy() {
            // Отписка при удалении компонента
            if (this.unsubscribe) {
                this.unsubscribe();
            }
        }
    }
});
```

### Маршрутизация

```javascript
// Создаем роутер
const router = AtomicReact.createRouter({
    mode: 'history',
    routes: [
        { path: '/', component: renderHomePage },
        { path: '/about', component: renderAboutPage },
        { path: '/user/:id', component: renderUserProfile },
        { path: '*', component: renderNotFoundPage }
    ]
});

// Функция для рендеринга компонента на определенном маршруте
function renderHomePage() {
    const homeComponent = AtomicReact.getComponent('home-page');
    homeComponent.mount('#app');
}

// Обработка параметров маршрута
function renderUserProfile(route) {
    const userId = route.params.id;
    const userComponent = AtomicReact.getComponent('user-profile');
    userComponent.setState({ userId });
    userComponent.mount('#app');
}

// Запускаем роутер
router.start('#app');
```

## API

### Компоненты

- `AtomicReact.defineComponent(options)` - определение компонента
- `AtomicReact.getComponent(id)` - получение компонента по ID
- `AtomicReact.mount(componentId, target)` - монтирование компонента в DOM

### Управление состоянием

- `AtomicReact.createStore(options)` - создание хранилища состояния
- `store.commit(mutationType, payload)` - вызов мутации для изменения состояния
- `store.dispatch(actionType, payload)` - вызов действия (поддерживает асинхронные операции)
- `store.subscribe(callback)` - подписка на изменения состояния

### Маршрутизация

- `AtomicReact.createRouter(options)` - создание роутера
- `router.push(path)` - переход к указанному маршруту
- `router.replace(path)` - замена текущего маршрута без добавления в историю

### Интернационализация

- `AtomicI18n.setLocale(locale)` - установка языка
- `AtomicI18n.t(key, params)` - получение перевода с подстановкой параметров
- `AtomicI18n.loadLocaleMessages(locale, path)` - загрузка локализационных сообщений

### Стили

- `AtomicStyles.createStyles(componentId, cssStyles)` - создание изолированных стилей для компонента
- `AtomicStyles.addGlobalStyles(cssStyles)` - добавление глобальных стилей

## Серверный рендеринг (Node.js)

```javascript
const AtomicSSR = require('./js/server-side-rendering');
const express = require('express');

const app = express();

// Middleware для серверного рендеринга компонентов
app.use(AtomicSSR.expressMiddleware());

app.get('/', (req, res) => {
    res.renderAtomic('./components/HomePage', {
        // Начальные пропсы
        title: 'Главная страница'
    });
});

app.listen(3000, () => {
    console.log('Сервер запущен на порту 3000');
});
```

## Гибридный подход с PHP

```php
<?php
require_once 'AtomicReact.php';

// Создаем компонент
class WelcomeComponent extends AtomicComponent {
    public function render() {
        $name = $this->state['name'] ?? 'Гость';
        
        return "
            <div class='welcome'>
                <h1>Привет, {$name}!</h1>
                <input type='text'
                       value='{$name}'
                       data-atomic-event
                       data-event-type='input'
                       data-event-handler='updateName'>
            </div>
        ";
    }
    
    public function getJSMethods() {
        return [
            'updateName' => "function(params, event) {
                this.state.name = event.target.value;
            }"
        ];
    }
}

// Регистрируем и выводим компонент
$welcome = AtomicReact::registerComponent(
    new WelcomeComponent([], ['name' => 'Пользователь'])
);

echo AtomicReact::renderClientLib();
echo $welcome->toHTML();
```

## Архитектура фреймворка

AtomicReact построен по модульному принципу, что позволяет использовать только необходимые части:

1. **Ядро (Core)**
   - Компонентная система
   - Виртуальный DOM
   - Система реактивности

2. **Дополнительные модули**
   - Управление состоянием (Store)
   - Маршрутизация (Router)
   - Интернационализация (I18n)
   - Система стилей (Styles)
   - Анимации (Animate)
   - Формы (Forms)
   - DevTools

3. **Серверные компоненты**
   - PHP интеграция
   - Node.js SSR
   - Гидратация

## Оптимизация производительности

### Минимизация перерисовок

```javascript
// Используйте виртуальный DOM для минимизации обновлений
AtomicReact.defineComponent({
    id: 'optimized-list',
    template: `
        <ul>
            <li v-for="item in state.items" :key="item.id">
                {{ item.name }}
            </li>
        </ul>
    `,
    data: {
        items: []
    },
    methods: {
        // Используйте ключи для оптимизации обновления списков
        addItem(item) {
            this.state.items.push({...item, id: Date.now()});
        }
    }
});
```

### Мемоизация вычислений

```javascript
AtomicReact.defineComponent({
    id: 'memoized-component',
    template: `<div>{{ expensiveComputation }}</div>`,
    data: {
        value: 0,
        _cachedResult: null,
        _lastInput: null
    },
    methods: {
        // Мемоизация дорогостоящих вычислений
        get expensiveComputation() {
            if (this.state._lastInput === this.state.value) {
                return this.state._cachedResult;
            }
            
            const result = /* сложное вычисление */ this.state.value * 2;
            
            this.state._cachedResult = result;
            this.state._lastInput = this.state.value;
            
            return result;
        }
    }
});
```

## Взаимодействие с другими библиотеками

### Интеграция с jQuery

```javascript
AtomicReact.defineComponent({
    id: 'jquery-integration',
    template: `<div id="jquery-chart"></div>`,
    lifecycle: {
        mounted() {
            // Пример интеграции с jQuery-плагином
            $(this.element.querySelector('#jquery-chart')).chartPlugin({
                data: this.state.chartData
            });
        },
        beforeDestroy() {
            // Удаляем плагин перед удалением компонента
            $(this.element.querySelector('#jquery-chart')).chartPlugin('destroy');
        }
    }
});
```

### Использование с WebComponents

```javascript
// Определение Web Component
class MyWebComponent extends HTMLElement {
    connectedCallback() {
        // Создаем и монтируем AtomicReact компонент
        const atomicComponent = AtomicReact.defineComponent({
            id: 'atomic-in-web-component',
            template: `<div>Web Component содержит AtomicReact</div>`
        });
        
        atomicComponent.mount(this);
    }
}

// Регистрируем Web Component
customElements.define('my-web-component', MyWebComponent);
```

## Расширение фреймворка

### Создание пользовательских директив

```javascript
// Добавление пользовательской директивы
AtomicReact.directives.add('tooltip', {
    mounted(el, binding) {
        el.setAttribute('title', binding.value);
        // Инициализация tooltip библиотекой
    },
    updated(el, binding) {
        el.setAttribute('title', binding.value);
    },
    unmounted(el) {
        // Удаление tooltip
    }
});

// Использование в компоненте
AtomicReact.defineComponent({
    id: 'tooltip-component',
    template: `
        <button v-tooltip="state.tooltipText">Hover Me</button>
    `,
    data: {
        tooltipText: 'This is a tooltip!'
    }
});
```

### Создание пользовательских плагинов

```javascript
// Определение плагина
const LoggerPlugin = {
    install(Atomic, options) {
        // Добавляем глобальную функцию логирования
        Atomic.log = function(msg) {
            if (options.enabled) {
                console.log(`[AtomicReact] ${msg}`);
            }
        };
        
        // Добавляем миксин для компонентов
        Atomic.addMixin({
            created() {
                Atomic.log(`Component ${this.id} created`);
            },
            mounted() {
                Atomic.log(`Component ${this.id} mounted`);
            }
        });
    }
};

// Использование плагина
AtomicReact.use(LoggerPlugin, { enabled: true });
```

## Вклад в проект

Мы приветствуем вклад в развитие AtomicReact! Вот как вы можете помочь:

1. **Сообщите о проблеме**: Создайте issue в репозитории, если обнаружите баг или хотите предложить улучшение.
2. **Предложите код**: Сделайте fork репозитория, внесите изменения и создайте Pull Request.
3. **Улучшите документацию**: Документация так же важна, как и код.
4. **Напишите примеры**: Примеры использования помогают новым пользователям быстрее освоиться с фреймворком.

### Процесс разработки

1. Fork репозитория
2. Клонируйте ваш fork: `git clone https://github.com/your-username/atomic-react.git`
3. Создайте ветку для ваших изменений: `git checkout -b feature/amazing-feature`
4. Внесите изменения и создайте коммиты: `git commit -m 'Add amazing feature'`
5. Отправьте изменения в свой fork: `git push origin feature/amazing-feature`
6. Откройте Pull Request в основной репозиторий