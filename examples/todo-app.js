// Пример приложения списка задач с использованием всех возможностей AtomicReact

// Создаем хранилище данных для задач
const todoStore = AtomicReact.createStore({
    state: {
        todos: [],
        filter: 'all', // all, active, completed
        loading: false,
        error: null
    },
    
    mutations: {
        ADD_TODO(state, { text }) {
            state.todos.push({
                id: Date.now(),
                text,
                completed: false,
                createdAt: new Date()
            });
        },
        
        TOGGLE_TODO(state, { id }) {
            const todo = state.todos.find(todo => todo.id === id);
            if (todo) {
                todo.completed = !todo.completed;
            }
        },
        
        DELETE_TODO(state, { id }) {
            state.todos = state.todos.filter(todo => todo.id !== id);
        },
        
        SET_FILTER(state, { filter }) {
            state.filter = filter;
        },
        
        SET_LOADING(state, { loading }) {
            state.loading = loading;
        },
        
        SET_ERROR(state, { error }) {
            state.error = error;
        },
        
        SET_TODOS(state, { todos }) {
            state.todos = todos;
        }
    },
    
    actions: {
        // Имитация загрузки задач с сервера
        async fetchTodos({ commit }) {
            commit('SET_LOADING', { loading: true });
            commit('SET_ERROR', { error: null });
            
            try {
                // Имитация API-запроса
                await new Promise(resolve => setTimeout(resolve, 1000));
                
                // Тестовые данные
                const todos = [
                    { id: 1, text: 'Выучить AtomicReact', completed: true, createdAt: new Date() },
                    { id: 2, text: 'Создать приложение', completed: false, createdAt: new Date() },
                    { id: 3, text: 'Поделиться результатом', completed: false, createdAt: new Date() }
                ];
                
                commit('SET_TODOS', { todos });
            } catch (error) {
                commit('SET_ERROR', { error: 'Не удалось загрузить задачи' });
            } finally {
                commit('SET_LOADING', { loading: false });
            }
        },
        
        // Добавление новой задачи с валидацией
        addTodo({ commit }, { text }) {
            if (!text || text.trim().length === 0) {
                commit('SET_ERROR', { error: 'Текст задачи не может быть пустым' });
                return;
            }
            
            commit('ADD_TODO', { text: text.trim() });
            commit('SET_ERROR', { error: null });
        }
    }
});

// Создаем роутер для приложения
const todoRouter = AtomicReact.createRouter({
    mode: 'hash', // для простоты использования в примере
    routes: [
        { path: '/', redirect: '/all' },
        { path: '/all', component: renderTodos },
        { path: '/active', component: renderTodos },
        { path: '/completed', component: renderTodos }
    ]
});

// Функция для рендеринга списка задач в зависимости от маршрута
function renderTodos(route) {
    const filter = route.path.substring(1); // /all -> all
    todoStore.commit('SET_FILTER', { filter });
    
    // Обновляем компонент списка задач
    const todoList = AtomicReact.getComponent('todo-list');
    if (todoList) {
        todoList.render();
    }
}

// Создаем компоненты приложения

// Компонент формы добавления задачи
AtomicReact.defineComponent({
    id: 'todo-form',
    template: `
        <form class="todo-form" @submit="addTodo">
            <input type="text" 
                   v-model="state.newTodo" 
                   placeholder="Что нужно сделать?"
                   class="todo-input"
                   :class="{ 'error': state.error }">
            <button type="submit" class="todo-add-btn">Добавить</button>
            <div class="error-message" v-if="state.error">{{ state.error }}</div>
        </form>
    `,
    data: {
        newTodo: '',
        error: null
    },
    methods: {
        addTodo(e) {
            e.preventDefault();
            
            if (!this.state.newTodo.trim()) {
                this.state.error = 'Введите текст задачи';
                return;
            }
            
            // Добавляем задачу через хранилище
            todoStore.dispatch('addTodo', { text: this.state.newTodo });
            
            // Очищаем поле ввода
            this.state.newTodo = '';
            this.state.error = null;
        }
    },
    lifecycle: {
        mounted() {
            // Создаем форму с валидацией
            this.form = AtomicForms.createForm(this, {
                formSelector: '.todo-form',
                onValidate: (data) => {
                    const errors = {};
                    if (!data.newTodo) {
                        errors.newTodo = 'Введите текст задачи';
                    }
                    return errors;
                }
            });
        }
    }
});

// Компонент для отображения списка задач
AtomicReact.defineComponent({
    id: 'todo-list',
    template: `
        <div class="todo-list-container">
            <div v-if="state.loading" class="loader">Загрузка...</div>
            <div v-if="!state.loading && state.error" class="error-message">{{ state.error }}</div>
            <div v-if="!state.loading && !state.error && filteredTodos.length === 0" class="empty-message">
                {{ emptyMessage }}
            </div>
            <transition-group v-if="!state.loading && !state.error && filteredTodos.length > 0" name="todo" tag="ul" class="todo-list">
                <li v-for="todo in filteredTodos" 
                    :key="todo.id" 
                    class="todo-item"
                    :class="{ 'completed': todo.completed }">
                    <input type="checkbox" 
                           :checked="todo.completed" 
                           @change="toggleTodo(todo.id)">
                    <span class="todo-text">{{ todo.text }}</span>
                    <span class="todo-date">{{ formatDate(todo.createdAt) }}</span>
                    <button class="todo-delete" @click="deleteTodo(todo.id)">×</button>
                </li>
            </transition-group>
            
            <div class="filters">
                <a href="#/all" :class="{ active: state.filter === 'all' }">Все</a> |
                <a href="#/active" :class="{ active: state.filter === 'active' }">Активные</a> |
                <a href="#/completed" :class="{ active: state.filter === 'completed' }">Завершенные</a>
            </div>
        </div>
    `,
    data() {
        return {
            // Связь с глобальным хранилищем
            ...todoStore.getState(),
            
            // Вычисляемые свойства хранятся в state: так они реактивны
            get filteredTodos() {
                const filter = this.filter;
                if (filter === 'active') {
                    return this.todos.filter(todo => !todo.completed);
                }
                if (filter === 'completed') {
                    return this.todos.filter(todo => todo.completed);
                }
                return this.todos;
            },
            
            get emptyMessage() {
                const filter = this.filter;
                if (filter === 'active') return 'Нет активных задач';
                if (filter === 'completed') return 'Нет завершенных задач';
                return 'Список задач пуст';
            }
        };
    },
    methods: {
        toggleTodo(id) {
            todoStore.commit('TOGGLE_TODO', { id });
        },
        
        deleteTodo(id) {
            // Анимированное удаление с подтверждением
            if (confirm('Удалить задачу?')) {
                todoStore.commit('DELETE_TODO', { id });
            }
        },
        
        formatDate(date) {
            if (!(date instanceof Date)) {
                date = new Date(date);
            }
            return AtomicI18n.formatDate(date, { day: '2-digit', month: 'short' });
        }
    },
    lifecycle: {
        mounted() {
            // Подписываемся на изменения хранилища
            this.unsubscribe = todoStore.subscribe(() => {
                // Обновляем локальное состояние из хранилища
                this.setState(todoStore.getState());
            });
            
            // Загружаем задачи при первой загрузке
            todoStore.dispatch('fetchTodos');
        },
        
        beforeDestroy() {
            // Отписываемся от хранилища при удалении компонента
            if (this.unsubscribe) {
                this.unsubscribe();
            }
        }
    }
});

// Корневой компонент приложения
AtomicReact.defineComponent({
    id: 'todo-app',
    template: `
        <div class="todo-app">
            <h1>{{ i18n.t('app.todoTitle') }}</h1>
            <div id="todo-form-container"></div>
            <div id="todo-list-container"></div>
        </div>
    `,
    data: {
        i18n: AtomicI18n
    },
    lifecycle: {
        async mounted() {
            // Устанавливаем локализацию
            await AtomicI18n.loadLocaleMessages('ru');
            
            // Монтируем дочерние компоненты
            const todoForm = AtomicReact.getComponent('todo-form');
            const todoList = AtomicReact.getComponent('todo-list');
            
            todoForm.mount('#todo-form-container');
            todoList.mount('#todo-list-container');
            
            // Запускаем роутер
            todoRouter.start();
        }
    }
});

// Добавляем стили
AtomicStyles.addGlobalStyles(`
    .todo-app {
        max-width: 600px;
        margin: 0 auto;
        padding: 20px;
        font-family: Arial, sans-serif;
    }
    
    .todo-form {
        display: flex;
        margin-bottom: 20px;
        flex-wrap: wrap;
    }
    
    .todo-input {
        flex: 1;
        padding: 10px;
        border: 1px solid #ddd;
        border-radius: 4px;
        margin-right: 10px;
    }
    
    .todo-input.error {
        border-color: #f44336;
    }
    
    .todo-add-btn {
        padding: 10px 20px;
        background-color: #4caf50;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
    }
    
    .todo-add-btn:hover {
        background-color: #388e3c;
    }
    
    .error-message {
        color: #f44336;
        width: 100%;
        margin-top: 5px;
        font-size: 0.8em;
    }
    
    .todo-list {
        list-style-type: none;
        padding: 0;
    }
    
    .todo-item {
        display: flex;
        align-items: center;
        padding: 10px;
        border-bottom: 1px solid #eee;
        transition: all 0.3s;
    }
    
    .todo-item.completed .todo-text {
        text-decoration: line-through;
        color: #888;
    }
    
    .todo-text {
        flex: 1;
        margin-left: 10px;
    }
    
    .todo-date {
        color: #888;
        font-size: 0.8em;
        margin: 0 10px;
    }
    
    .todo-delete {
        background: none;
        border: none;
        color: #f44336;
        cursor: pointer;
        font-size: 1.2em;
        padding: 0 5px;
    }
    
    .todo-delete:hover {
        color: #d32f2f;
    }
    
    .filters {
        margin-top: 20px;
        text-align: center;
    }
    
    .filters a {
        color: #2196f3;
        text-decoration: none;
        margin: 0 5px;
    }
    
    .filters a.active {
        font-weight: bold;
    }
    
    .loader {
        text-align: center;
        padding: 20px;
        color: #888;
    }
    
    .empty-message {
        text-align: center;
        padding: 20px;
        color: #888;
        font-style: italic;
    }
    
    /* Анимации с использованием transition-group */
    .todo-enter-active, .todo-leave-active {
        transition: all 0.5s;
    }
    
    .todo-enter, .todo-leave-to {
        opacity: 0;
        transform: translateX(-30px);
    }
`);

// Инициализация приложения при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    // Создаем корневой элемент
    const appRoot = document.createElement('div');
    appRoot.id = 'app-root';
    document.body.appendChild(appRoot);
    
    // Монтируем корневой компонент
    const todoApp = AtomicReact.getComponent('todo-app');
    todoApp.mount('#app-root');
    
    // Включаем инструменты разработчика в режиме разработки
    if (typeof process === 'undefined' || process.env.NODE_ENV !== 'production') {
        AtomicDevTools.init();
    }
});

// Для примера тестирования компонента
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        todoStore,
        todoRouter
    };
}