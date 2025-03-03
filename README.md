# AtomicReactive

AtomicReactive - это легковесный фреймворк для создания реактивных пользовательских интерфейсов без зависимостей от Node.js и других тяжелых библиотек. Фреймворк предоставляет реактивную архитектуру, работающую напрямую с PHP бэкендом.

![AtomicReactive Logo](docs/images/logo.png)

## Особенности

- ✨ **Нулевые зависимости** - работает без Node.js, npm, webpack или других внешних инструментов
- 🚀 **Легковесность** - всего ~15KB в сжатом виде с высокой производительностью
- 🔄 **Продвинутая реактивность** - автоматическое отслеживание зависимостей и обновление DOM
- 🌈 **Мощный шаблонизатор** - интерполяция, директивы, условный рендеринг и циклы
- 🧩 **Компонентная архитектура** - изолированные, переиспользуемые компоненты с собственным состоянием
- 🏪 **Управление состоянием** - встроенное хранилище с поддержкой мутаций и асинхронных действий
- 🛣️ **Встроенная маршрутизация** - поддержка как hash, так и history API для SPA
- 🖥️ **Серверный рендеринг** - полная поддержка SSR с гидратацией на клиенте
- 📱 **Ленивая загрузка** - прогрессивная гидратация по мере прокрутки для большей производительности
- 📝 **Продвинутые формы** - встроенная валидация, обработка событий и двустороннее связывание
- 🔌 **PHP интеграция** - нативная работа с PHP без дополнительных настроек
- 🧰 **Расширяемая система директив** - создавайте собственные директивы для специфических нужд
- 📦 **Виртуальный DOM** - оптимизация рендеринга с минимальными изменениями в реальном DOM
- ♻️ **Полный жизненный цикл** - хуки для всех этапов жизни компонента

## Установка

Просто скопируйте необходимые файлы в ваш проект:

```bash
# Клонирование репозитория
git clonehttps://github.com/GLOBUS-studio/AtomicReactive.git
```

Подключите фреймворк в HTML:

```html
<script src="js/atomic.js"></script>
```

Подключите PHP часть в своем проекте:

```php
<?php
require_once 'php/AtomicReactive.php';
```

## Быстрый старт

### HTML Структура

```html
<!DOCTYPE html>
<html>
<head>
    <title>AtomicReactive App</title>
    <script src="js/atomic.js"></script>
</head>
<body>
    <div id="app"></div>
    <script>
        // Ваш код приложения будет здесь
    </script>
</body>
</html>
```

### Простой компонент

```javascript
// Определение компонента
AtomicReactive.defineComponent({
    id: 'counter',
    template: `
        <div class="counter">
            <h2>Счетчик: {{ state.count }}</h2>
            <button @click="increment">+</button>
            <button @click="decrement">-</button>
        </div>
    `,
    data: {
        count: 0
    },
    methods: {
        increment() {
            this.state.count++;
        },
        decrement() {
            this.state.count--;
        }
    }
});

// Монтирование компонента
document.addEventListener('DOMContentLoaded', () => {
    AtomicReactive.mount('counter', '#app');
});
```

### Компонент с PHP данными

```php
<?php
// Подготовка данных на PHP стороне
$users = [
    ['id' => 1, 'name' => 'Иван'],
    ['id' => 2, 'name' => 'Мария'],
    ['id' => 3, 'name' => 'Алексей']
];

// Преобразование в JSON для фронтенда
$usersJson = json_encode($users);
?>

<!DOCTYPE html>
<html>
<head>
    <title>AtomicReactive с PHP</title>
    <script src="js/atomic.js"></script>
</head>
<body>
    <div id="app"></div>
    <script>
        // Получаем данные от PHP
        const users = <?= $usersJson ?>;
        
        // Определяем компонент
        AtomicReactive.defineComponent({
            id: 'user-list',
            template: `
                <div class="user-list">
                    <h2>Список пользователей</h2>
                    <ul>
                        <li v-for="user in state.users" key="user.id">
                            {{ user.name }}
                        </li>
                    </ul>
                </div>
            `,
            data: {
                users: users
            }
        });
        
        // Монтируем компонент
        AtomicReactive.mount('user-list', '#app');
    </script>
</body>
</html>
```

## PHP Интеграция

AtomicReactive тесно интегрируется с PHP через специальный класс AtomicComponent:

```php
<?php
require_once 'AtomicReactive.php';

// Создание компонента на PHP стороне
class UserComponent extends AtomicComponent {
    protected function fetchUsers() {
        // Получаем данные из БД или другого источника
        return [
            ['id' => 1, 'name' => 'Иван'],
            ['id' => 2, 'name' => 'Мария']
        ];
    }
    
    public function render() {
        $users = $this->fetchUsers();
        $usersJson = htmlspecialchars(json_encode($users));
        
        return "
            <div class='user-component' data-users='{$usersJson}'>
                <div class='user-list'></div>
                <button data-atomic-event='click' data-event-handler='reloadUsers'>
                    Обновить
                </button>
            </div>
        ";
    }
    
    public function getJSMethods() {
        return [
            'reloadUsers' => "
                function() {
                    // Здесь может быть AJAX-запрос для обновления данных
                    fetch('/api/users')
                        .then(response => response.json())
                        .then(users => {
                            this.state.users = users;
                        });
                }
            "
        ];
    }
}

// Вывод компонента
$userComponent = new UserComponent();
echo $userComponent->toHTML();
?>
```

## Управление состоянием

```javascript
// Создание хранилища
const store = AtomicReactive.createStore({
    state: {
        count: 0,
        todos: []
    },
    mutations: {
        INCREMENT(state) {
            state.count++;
        },
        ADD_TODO(state, todo) {
            state.todos.push(todo);
        }
    },
    actions: {
        addTodoAsync({ commit }, text) {
            setTimeout(() => {
                commit('ADD_TODO', { id: Date.now(), text, completed: false });
            }, 500);
        }
    }
});

// Использование хранилища в компоненте
AtomicReactive.defineComponent({
    id: 'counter-with-store',
    template: `
        <div>
            <p>Счетчик из хранилища: {{ state.count }}</p>
            <button @click="increment">+</button>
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
        }
    },
    lifecycle: {
        mounted() {
            this.unsubscribe = store.subscribe(() => {
                this.setState({ count: store.state.count });
            });
        },
        beforeDestroy() {
            this.unsubscribe();
        }
    }
});
```

## Маршрутизация

```javascript
// Настройка маршрутизатора
const router = AtomicReactive.createRouter({
    mode: 'history', // или 'hash'
    routes: [
        { path: '/', component: 'home-page' },
        { path: '/users', component: 'user-list' },
        { path: '/users/:id', component: 'user-detail' },
        { path: '*', component: 'not-found' }
    ]
});

// Компонент со ссылками для навигации
AtomicReactive.defineComponent({
    id: 'navigation',
    template: `
        <nav>
            <a href="/" @click.prevent="navigate('/')">Главная</a>
            <a href="/users" @click.prevent="navigate('/users')">Пользователи</a>
        </nav>
    `,
    methods: {
        navigate(path) {
            router.push(path);
        }
    }
});

// Компонент для отображения содержимого текущего маршрута
AtomicReactive.defineComponent({
    id: 'router-view',
    template: `<div class="router-view"></div>`,
    lifecycle: {
        mounted() {
            // Подписываемся на изменение маршрута
            this.unsubscribe = router.subscribe(() => {
                const route = router.currentRoute;
                const componentId = route.component;
                
                // Очищаем содержимое
                this.element.innerHTML = '';
                
                // Монтируем нужный компонент
                const component = AtomicReactive.getComponent(componentId);
                
                // Передаем параметры маршрута
                component.setState({ params: route.params });
                component.mount(this.element);
            });
            
            // Вызываем первоначальную обработку маршрута
            router.navigate(window.location.pathname);
        },
        beforeDestroy() {
            this.unsubscribe();
        }
    }
});

// Запуск роутера
router.start();
```

## Работа с формами

```javascript
AtomicReactive.defineComponent({
    id: 'contact-form',
    template: `
        <form @submit.prevent="submitForm" class="contact-form">
            <div class="form-group">
                <label for="name">Имя:</label>
                <input id="name" type="text" v-model="state.form.name" required>
                <div class="error" v-if="state.errors.name">{{ state.errors.name }}</div>
            </div>
            
            <div class="form-group">
                <label for="email">Email:</label>
                <input id="email" type="email" v-model="state.form.email" required>
                <div class="error" v-if="state.errors.email">{{ state.errors.email }}</div>
            </div>
            
            <div class="form-group">
                <label for="message">Сообщение:</label>
                <textarea id="message" v-model="state.form.message" required></textarea>
                <div class="error" v-if="state.errors.message">{{ state.errors.message }}</div>
            </div>
            
            <button type="submit" :disabled="state.isSubmitting">
                {{ state.isSubmitting ? 'Отправка...' : 'Отправить' }}
            </button>
            
            <div class="success" v-if="state.submitted">
                Ваше сообщение успешно отправлено!
            </div>
        </form>
    `,
    data: {
        form: {
            name: '',
            email: '',
            message: ''
        },
        errors: {},
        isSubmitting: false,
        submitted: false
    },
    methods: {
        validate() {
            const errors = {};
            
            if (!this.state.form.name.trim()) {
                errors.name = 'Имя обязательно';
            }
            
            if (!this.state.form.email.trim()) {
                errors.email = 'Email обязателен';
            } else if (!this.isValidEmail(this.state.form.email)) {
                errors.email = 'Введите корректный email';
            }
            
            if (!this.state.form.message.trim()) {
                errors.message = 'Сообщение обязательно';
            }
            
            this.state.errors = errors;
            return Object.keys(errors).length === 0;
        },
        
        isValidEmail(email) {
            return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
        },
        
        submitForm() {
            if (!this.validate()) {
                return;
            }
            
            this.state.isSubmitting = true;
            
            // Отправка формы через AJAX
            fetch('/api/contact', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(this.state.form)
            })
            .then(response => response.json())
            .then(data => {
                this.state.isSubmitting = false;
                this.state.submitted = true;
                
                // Сбрасываем форму
                this.state.form = {
                    name: '',
                    email: '',
                    message: ''
                };
            })
            .catch(error => {
                this.state.isSubmitting = false;
                this.state.errors = {
                    general: 'Произошла ошибка при отправке формы'
                };
                console.error('Error:', error);
            });
        }
    }
});
```

## Компонентные стили

AtomicReactive поддерживает изолированные стили для компонентов:

```javascript
AtomicReactive.defineComponent({
    id: 'styled-component',
    template: `
        <div class="styled-component">
            <h2>Компонент с изолированными стилями</h2>
            <button class="primary-button">Нажми меня</button>
        </div>
    `,
    styles: `
        .styled-component {
            padding: 20px;
            background-color: #f5f5f5;
            border-radius: 5px;
        }
        
        .styled-component h2 {
            color: #333;
            font-size: 1.5em;
        }
        
        .primary-button {
            background-color: #4c8bf5;
            color: white;
            border: none;
            padding: 10px 15px;
            border-radius: 4px;
            cursor: pointer;
            transition: background-color 0.3s;
        }
        
        .primary-button:hover {
            background-color: #3a70d6;
        }
    `,
    data: {},
    methods: {}
});
```

## Жизненный цикл компонентов

```javascript
AtomicReactive.defineComponent({
    id: 'lifecycle-demo',
    template: `
        <div class="lifecycle-component">
            <h2>Демо жизненного цикла</h2>
            <p>Состояние: {{ state.status }}</p>
            <button @click="updateState">Обновить</button>
        </div>
    `,
    data: {
        status: 'инициализировано'
    },
    methods: {
        updateState() {
            this.state.status = 'обновлено пользователем';
        }
    },
    lifecycle: {
        created() {
            console.log('Компонент создан');
        },
        beforeMount() {
            console.log('Перед монтированием');
        },
        mounted() {
            console.log('Компонент смонтирован в DOM');
            this.state.status = 'смонтировано';
            
            // Таймер для демонстрации
            this.timer = setTimeout(() => {
                this.state.status = 'обновлено по таймеру';
            }, 2000);
        },
        beforeUpdate() {
            console.log('Перед обновлением');
        },
        updated() {
            console.log('Компонент обновлен');
        },
        beforeDestroy() {
            console.log('Перед удалением');
            clearTimeout(this.timer);
        },
        destroyed() {
            console.log('Компонент удален');
        }
    }
});
```

## Производительность

AtomicReactive спроектирован с учетом максимальной производительности:

- Минимальный объем кода (< 15KB в сжатом виде)
- Автоматическое отслеживание зависимостей
- Минимизация перерисовок с помощью оптимизированных обновлений

## Совместимость с браузерами

- Chrome (последние 2 версии)
- Firefox (последние 2 версии)
- Safari (последние 2 версии)
- Edge (последние 2 версии)
- IE11 (с полифилами)

## Примеры

В папке `/examples` представлены рабочие образцы использования фреймворка:

- Todo-приложение
- Форма с валидацией
- Одностраничное приложение с маршрутизацией
- PHP интеграция
- Взаимодействие с API

## Документация

Полная документация доступна в разделе [/docs](/docs) репозитория.

## Вклад в проект

Мы приветствуем вклад в развитие AtomicReactive! Вот как вы можете помочь:

1. **Сообщайте о проблемах**: Создайте issue, если обнаружите баг или хотите предложить улучшение.
2. **Предлагайте код**: Сделайте fork репозитория, внесите изменения и создайте Pull Request.
3. **Улучшайте документацию**: Помогите сделать фреймворк более понятным для новых пользователей.