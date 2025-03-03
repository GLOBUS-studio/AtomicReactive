// Пример простого счетчика с использованием AtomicReact

// Создаем компонент счетчика
AtomicReact.defineComponent({
    id: 'counter',
    template: `
        <div class="counter">
            <h2>{{ state.title }}</h2>
            <div class="counter-value">{{ state.count }}</div>
            <div class="counter-buttons">
                <button @click="decrement">-</button>
                <button @click="increment">+</button>
                <button @click="reset">Сброс</button>
            </div>
            <div class="counter-info">
                {{ state.count % 2 === 0 ? 'Четное' : 'Нечетное' }} число
                <div v-if="state.count >= 10" class="warning">
                    Большое число!
                </div>
            </div>
        </div>
    `,
    data: {
        count: 0,
        title: 'Счетчик'
    },
    methods: {
        increment() {
            this.state.count++;
        },
        decrement() {
            if (this.state.count > 0) {
                this.state.count--;
            }
        },
        reset() {
            this.state.count = 0;
        }
    },
    lifecycle: {
        // Хук жизненного цикла - вызывается после монтирования компонента
        mounted() {
            console.log('Счетчик смонтирован');
        },
        // Хук жизненного цикла - вызывается перед каждым обновлением компонента
        beforeUpdate() {
            console.log('Счетчик будет обновлен, текущее значение:', this.state.count);
        },
        // Хук жизненного цикла - вызывается после каждого обновления компонента
        updated() {
            console.log('Счетчик обновлен, новое значение:', this.state.count);
        }
    }
});

// Создаем глобальные стили для компонента
AtomicStyles.addGlobalStyles(`
    .counter {
        max-width: 300px;
        margin: 20px auto;
        padding: 20px;
        border: 1px solid #ddd;
        border-radius: 8px;
        text-align: center;
    }
    
    .counter-value {
        font-size: 3em;
        font-weight: bold;
        margin: 20px 0;
    }
    
    .counter-buttons button {
        padding: 5px 20px;
        margin: 0 5px;
        background-color: #2196f3;
        color: white;
        border: none;
        border-radius: 4px;
        font-size: 1.2em;
        cursor: pointer;
    }
    
    .counter-buttons button:hover {
        background-color: #0b7dda;
    }
    
    .counter-buttons button:last-child {
        background-color: #f44336;
    }
    
    .counter-buttons button:last-child:hover {
        background-color: #d32f2f;
    }
    
    .counter-info {
        margin-top: 15px;
        color: #666;
    }
    
    .warning {
        color: #f44336;
        margin-top: 10px;
        font-weight: bold;
    }
`);

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    // Создаем корневой элемент если его нет
    let appRoot = document.getElementById('app-root');
    if (!appRoot) {
        appRoot = document.createElement('div');
        appRoot.id = 'app-root';
        document.body.appendChild(appRoot);
    }
    
    // Монтируем компонент счетчика
    const counter = AtomicReact.getComponent('counter');
    counter.mount('#app-root');
});
