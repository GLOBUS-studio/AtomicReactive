const AtomicStore = (function() {
    // Создание хранилища состояния
    function createStore(options = {}) {
        const initialState = options.state || {};
        const mutations = options.mutations || {};
        const actions = options.actions || {};
        
        // Подписчики на изменения состояния
        const subscribers = [];
        
        // Внутреннее состояние хранилища
        function cloneState(value) {
            try {
                return typeof structuredClone === 'function'
                    ? structuredClone(value)
                    : JSON.parse(JSON.stringify(value));
            } catch (e) {
                return { ...value };
            }
        }
        
        let state = cloneState(initialState);
        
        // Применение мутации
        function commit(type, payload) {
            if (!mutations[type]) {
                console.error(`[AtomicStore] Unknown mutation type: ${type}`);
                return;
            }
            
            // Применяем мутацию
            mutations[type](state, payload);
            notifySubscribers();
        }
        
        // Вызов действия
        function dispatch(type, payload) {
            if (!actions[type]) {
                console.error(`[AtomicStore] Unknown action type: ${type}`);
                return Promise.reject(`Unknown action: ${type}`);
            }
            
            // Действия получают контекст хранилища
            const context = {
                state,
                commit,
                dispatch
            };
            
            // Вызываем действие и возвращаем промис
            return Promise.resolve(actions[type](context, payload));
        }
        
        // Подписка на изменения состояния
        function subscribe(callback) {
            subscribers.push(callback);
            // Возвращаем функцию для отписки
            return () => {
                const index = subscribers.indexOf(callback);
                if (index > -1) {
                    subscribers.splice(index, 1);
                }
            };
        }
        
        // Уведомление подписчиков об изменениях
        function notifySubscribers() {
            subscribers.forEach(sub => sub(state));
        }
        
        // Полная замена состояния
        function replaceState(newState) {
            state = cloneState(newState);
            notifySubscribers();
        }
        
        // Геттер для получения состояния
        function getState() {
            return state;
        }
        
        return {
            getState,
            commit,
            dispatch,
            subscribe,
            replaceState
        };
    }
    
    // Связывание компонента с хранилищем
    function connectStore(component, store, mapStateToProps, mapActionsToProps) {
        // Функция отображения состояния хранилища на пропсы компонента
        const updateFromStore = () => {
            if (mapStateToProps) {
                const mappedState = mapStateToProps(store.getState());
                Object.assign(component.state, mappedState);
            }
        };
        
        // Добавляем действия в методы компонента
        if (mapActionsToProps) {
            const mappedActions = mapActionsToProps(store);
            Object.assign(component.methods, mappedActions);
        }
        
        // Обновляем при изменении хранилища
        const unsubscribe = store.subscribe(updateFromStore);
        
        // Инициализируем с текущим состоянием
        updateFromStore();
        
        // При уничтожении компонента отписываемся от хранилища
        const originalBeforeDestroy = component.lifecycle.beforeDestroy;
        component.lifecycle.beforeDestroy = function() {
            unsubscribe();
            if (originalBeforeDestroy) {
                originalBeforeDestroy.call(component);
            }
        };
        
        return component;
    }
    
    return {
        createStore,
        connectStore
    };
})();
