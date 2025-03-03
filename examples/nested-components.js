// Пример использования композиции компонентов в AtomicReact

// Дочерний компонент - одиночная задача
AtomicReact.defineComponent({
    id: 'task-item',
    template: `
        <div class="task-item" :class="{ 'completed': state.completed }">
            <input type="checkbox" 
                   :checked="state.completed" 
                   @change="toggleComplete">
            <span class="task-text">{{ state.text }}</span>
            <button class="task-delete" @click="deleteTask">✕</button>
        </div>
    `,
    data: {
        text: '',
        completed: false,
        id: null
    },
    methods: {
        toggleComplete() {
            this.state.completed = !this.state.completed;
            // Уведомляем родительский компонент об изменении
            this.props.onToggle && this.props.onToggle(this.state.id, this.state.completed);
        },
        deleteTask() {
            // Уведомляем родительский компонент об удалении
            this.props.onDelete && this.props.onDelete(this.state.id);
        }
    },
    lifecycle: {
        beforeUpdate() {
            console.log(`Обновление задачи: ${this.state.text}`);
        }
    }
});

// Дочерний компонент - форма добавления задачи
AtomicReact.defineComponent({
    id: 'task-form',
    template: `
        <form class="task-form" @submit="addTask">
            <input type="text" 
                   v-model="state.taskText" 
                   placeholder="Что нужно сделать?"
                   class="task-input">
            <button type="submit" class="task-add-btn">Добавить</button>
        </form>
    `,
    data: {
        taskText: ''
    },
    methods: {
        addTask(event) {
            event.preventDefault();
            
            if (!this.state.taskText.trim()) return;
            
            // Уведомляем родительский компонент о новой задаче
            this.props.onAdd && this.props.onAdd(this.state.taskText);
            
            // Очищаем поле ввода
            this.state.taskText = '';
        }
    }
});

// Родительский компонент - список задач
AtomicReact.defineComponent({
    id: 'task-list',
    template: `
        <div class="task-list-container">
            <h2>{{ state.title }}</h2>
            
            <!-- Использование дочернего компонента для формы -->
            <div id="task-form-container"></div>
            
            <!-- Информация о количестве задач -->
            <div class="task-stats">
                Всего задач: {{ state.tasks.length }} | 
                Выполнено: {{ completedCount }} | 
                Осталось: {{ activeCount }}
            </div>
            
            <!-- Список задач -->
            <div class="task-items">
                <div v-if="state.tasks.length === 0" class="no-tasks">
                    Нет задач. Добавьте новую задачу!
                </div>
                <div v-for="task in state.tasks" :key="task.id" class="task-item-container"></div>
            </div>
        </div>
    `,
    data: {
        title: 'Мой список задач',
        tasks: []
    },
    methods: {
        addTask(text) {
            const newTask = {
                id: Date.now(),
                text: text,
                completed: false
            };
            
            this.state.tasks.push(newTask);
            this.renderTaskItems();
        },
        
        toggleTask(id, completed) {
            const taskIndex = this.state.tasks.findIndex(task => task.id === id);
            if (taskIndex !== -1) {
                this.state.tasks[taskIndex].completed = completed;
                this.renderTaskItems();
            }
        },
        
        deleteTask(id) {
            this.state.tasks = this.state.tasks.filter(task => task.id !== id);
            this.renderTaskItems();
        },
        
        renderTaskItems() {
            // Получаем все контейнеры для задач
            const containers = document.querySelectorAll('.task-item-container');
            
            // Удаляем существующие компоненты задач
            this.taskComponents = this.taskComponents || [];
            this.taskComponents.forEach(component => {
                component.destroy();
            });
            
            // Создаем новые компоненты для каждой задачи
            this.taskComponents = this.state.tasks.map((task, index) => {
                // Динамически создаем компонент задачи
                const taskComponent = AtomicReact.defineComponent({
                    id: `task-item-${task.id}`,
                    template: AtomicReact.getComponent('task-item').template,
                    data: { ...task },
                    methods: AtomicReact.getComponent('task-item').methods,
                    lifecycle: AtomicReact.getComponent('task-item').lifecycle,
                });
                
                // Устанавливаем пропсы для связи с родителем
                taskComponent.props = {
                    onToggle: this.toggleTask.bind(this),
                    onDelete: this.deleteTask.bind(this)
                };
                
                // Монтируем в соответствующий контейнер, если он существует
                if (containers[index]) {
                    taskComponent.mount(containers[index]);
                }
                
                return taskComponent;
            });
            
            // Обновляем счетчики задач
            this.render();
        },
        
        // Геттеры для вычисляемых свойств
        get completedCount() {
            return this.state.tasks.filter(task => task.completed).length;
        },
        
        get activeCount() {
            return this.state.tasks.filter(task => !task.completed).length;
        }
    },
    lifecycle: {
        mounted() {
            // Монтируем форму добавления задач
            const taskForm = AtomicReact.getComponent('task-form');
            taskForm.props = {
                onAdd: this.addTask.bind(this)
            };
            taskForm.mount('#task-form-container');
            
            // Добавляем начальные задачи
            this.addTask('Изучить AtomicReact');
            this.addTask('Создать вложенные компоненты');
            this.addTask('Поделиться результатом');
        }
    }
});

// Добавляем стили
AtomicStyles.addGlobalStyles(`
    .task-list-container {
        max-width: 500px;
        margin: 20px auto;
        padding: 20px;
        background-color: #fff;
        border-radius: 5px;
        box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
    }
    
    .task-form {
        display: flex;
        margin-bottom: 15px;
    }
    
    .task-input {
        flex: 1;
        padding: 8px;
        border: 1px solid #ddd;
        border-radius: 4px 0 0 4px;
        font-size: 16px;
    }
    
    .task-add-btn {
        padding: 8px 15px;
        background-color: #4caf50;
        color: white;
        border: none;
        border-radius: 0 4px 4px 0;
        cursor: pointer;
    }
    
    .task-stats {
        margin: 10px 0;
        color: #666;
        font-size: 14px;
    }
    
    .task-item {
        display: flex;
        align-items: center;
        padding: 8px;
        border-bottom: 1px solid #eee;
    }
    
    .task-text {
        margin-left: 10px;
        flex: 1;
    }
    
    .task-item.completed .task-text {
        text-decoration: line-through;
        color: #888;
    }
    
    .task-delete {
        background: none;
        border: none;
        color: #ff5252;
        cursor: pointer;
        font-weight: bold;
    }
    
    .no-tasks {
        text-align: center;
        color: #888;
        margin: 20px 0;
    }
`);

// Инициализация приложения
document.addEventListener('DOMContentLoaded', () => {
    // Создаем корневой элемент
    let appRoot = document.getElementById('app-root');
    if (!appRoot) {
        appRoot = document.createElement('div');
        appRoot.id = 'app-root';
        document.body.appendChild(appRoot);
    }
    
    // Монтируем родительский компонент
    const taskList = AtomicReact.getComponent('task-list');
    taskList.mount('#app-root');
});
