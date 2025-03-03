// Пример использования интернационализации в AtomicReact

// Добавляем локализации
AtomicI18n.addLocaleMessages('ru', {
    "app": {
        "title": "Приложение с интернационализацией",
        "languageSelector": "Выберите язык",
        "currentDate": "Текущая дата: {date:date}"
    },
    "greeting": {
        "welcome": "Добро пожаловать, {name}!",
        "hello": "Здравствуйте"
    },
    "buttons": {
        "save": "Сохранить",
        "cancel": "Отмена",
        "submit": "Отправить"
    },
    "validation": {
        "required": "Это поле обязательно",
        "email": "Введите корректный адрес электронной почты",
        "minLength": "Минимальная длина: {count} символов"
    },
    "plurals": {
        "items": ["{count} элемент", "{count} элемента", "{count} элементов"]
    },
    "numbers": {
        "price": "Цена: {price:currency}"
    }
});

AtomicI18n.addLocaleMessages('en', {
    "app": {
        "title": "Internationalized Application",
        "languageSelector": "Select language",
        "currentDate": "Current date: {date:date}"
    },
    "greeting": {
        "welcome": "Welcome, {name}!",
        "hello": "Hello"
    },
    "buttons": {
        "save": "Save",
        "cancel": "Cancel",
        "submit": "Submit"
    },
    "validation": {
        "required": "This field is required",
        "email": "Please enter a valid email address",
        "minLength": "Minimum length: {count} characters"
    },
    "plurals": {
        "items": ["One item", "{count} items"]
    },
    "numbers": {
        "price": "Price: {price:currency}"
    }
});

// Компонент выбора языка
AtomicReact.defineComponent({
    id: 'language-selector',
    template: `
        <div class="language-selector">
            <label for="locale-select">{{ i18n.t('app.languageSelector') }}:</label>
            <select id="locale-select" @change="changeLocale">
                <option value="ru" :selected="state.currentLocale === 'ru'">Русский</option>
                <option value="en" :selected="state.currentLocale === 'en'">English</option>
            </select>
        </div>
    `,
    data: {
        i18n: AtomicI18n,
        currentLocale: AtomicI18n.getLocale()
    },
    methods: {
        changeLocale(event) {
            const locale = event.target.value;
            AtomicI18n.setLocale(locale, {
                callback: () => {
                    this.state.currentLocale = locale;
                    
                    // Обновляем все компоненты, которые зависят от локализации
                    const i18nDemo = AtomicReact.getComponent('i18n-demo');
                    if (i18nDemo) {
                        i18nDemo.render();
                    }
                }
            });
        }
    }
});

// Основной демонстрационный компонент
AtomicReact.defineComponent({
    id: 'i18n-demo',
    template: `
        <div class="i18n-demo">
            <h1>{{ i18n.t('app.title') }}</h1>
            
            <div id="language-selector-container"></div>
            
            <div class="demo-section">
                <h2>{{ i18n.t('greeting.hello') }}</h2>
                <p>{{ i18n.t('greeting.welcome', { name: state.userName }) }}</p>
                
                <div class="form-group">
                    <label>{{ i18n.t('greeting.hello') }}:</label>
                    <input type="text" v-model="state.userName" placeholder="Имя">
                </div>
            </div>
            
            <div class="demo-section">
                <h2>{{ i18n.t('app.currentDate', { date: new Date() }) }}</h2>
                <button>{{ i18n.t('buttons.save') }}</button>
                <button>{{ i18n.t('buttons.cancel') }}</button>
            </div>
            
            <div class="demo-section">
                <h2>Плюрализация</h2>
                <div class="counter">
                    <button @click="decrementCount">-</button>
                    <span>{{ state.count }}</span>
                    <button @click="incrementCount">+</button>
                </div>
                <p>{{ i18n.plural(state.count, 'plurals.items') }}</p>
            </div>
            
            <div class="demo-section">
                <h2>Форматирование чисел и валют</h2>
                <p>{{ i18n.t('numbers.price', { price: 1234.56 }) }}</p>
                <p>{{ i18n.formatNumber(9876543.21) }}</p>
            </div>
            
            <div class="demo-section">
                <h2>Валидация с локализацией</h2>
                <div class="form-group">
                    <label>Email:</label>
                    <input type="email" v-model="state.email">
                    <div class="error" v-if="state.errors.email">
                        {{ i18n.t('validation.email') }}
                    </div>
                </div>
                <button @click="validate">{{ i18n.t('buttons.submit') }}</button>
            </div>
        </div>
    `,
    data: {
        i18n: AtomicI18n,
        userName: 'Пользователь',
        count: 1,
        email: '',
        errors: {}
    },
    methods: {
        incrementCount() {
            this.state.count++;
        },
        
        decrementCount() {
            if (this.state.count > 0) {
                this.state.count--;
            }
        },
        
        validate() {
            const errors = {};
            
            if (!this.state.email) {
                errors.email = true;
            } else if (!/\S+@\S+\.\S+/.test(this.state.email)) {
                errors.email = true;
            }
            
            this.state.errors = errors;
            
            if (Object.keys(errors).length === 0) {
                alert('Форма проверена успешно');
            }
        }
    },
    lifecycle: {
        mounted() {
            // Монтируем компонент выбора языка
            const languageSelector = AtomicReact.getComponent('language-selector');
            languageSelector.mount('#language-selector-container');
        }
    }
});

// Добавляем стили
AtomicStyles.addGlobalStyles(`
    .i18n-demo {
        max-width: 600px;
        margin: 20px auto;
        padding: 20px;
        background-color: #fff;
        border-radius: 5px;
        box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
        font-family: Arial, sans-serif;
    }
    
    .language-selector {
        margin-bottom: 20px;
        padding-bottom: 20px;
        border-bottom: 1px solid #eee;
    }
    
    .demo-section {
        margin-bottom: 30px;
        padding-bottom: 20px;
        border-bottom: 1px solid #eee;
    }
    
    .counter {
        display: flex;
        align-items: center;
        margin: 10px 0;
    }
    
    .counter button {
        width: 40px;
        height: 40px;
        font-size: 18px;
        margin: 0 10px;
    }
    
    .counter span {
        font-size: 24px;
        width: 40px;
        text-align: center;
    }
    
    .form-group {
        margin-bottom: 15px;
    }
    
    .form-group label {
        display: block;
        margin-bottom: 5px;
    }
    
    .form-group input {
        width: 100%;
        padding: 8px;
        border: 1px solid #ddd;
        border-radius: 4px;
    }
    
    .error {
        color: #f44336;
        margin-top: 5px;
        font-size: 0.8em;
    }
`);

// Инициализация приложения
document.addEventListener('DOMContentLoaded', () => {
    // Инициализация локализации
    AtomicI18n.setLocale('ru');
    
    // Создаем корневой элемент
    let appRoot = document.getElementById('app-root');
    if (!appRoot) {
        appRoot = document.createElement('div');
        appRoot.id = 'app-root';
        document.body.appendChild(appRoot);
    }
    
    // Монтируем демонстрационный компонент
    const i18nDemo = AtomicReact.getComponent('i18n-demo');
    i18nDemo.mount('#app-root');
});
