const AtomicLifecycle = (function() {
    // Создание объекта жизненного цикла компонента
    function createLifecycle(hooks = {}) {
        return {
            beforeCreate: hooks.beforeCreate || null,
            created: hooks.created || null,
            beforeMount: hooks.beforeMount || null,
            mounted: hooks.mounted || null,
            beforeUpdate: hooks.beforeUpdate || null,
            updated: hooks.updated || null,
            beforeRender: hooks.beforeRender || null,
            afterRender: hooks.afterRender || null,
            beforeDestroy: hooks.beforeDestroy || null,
            destroyed: hooks.destroyed || null
        };
    }
    
    // Инициализация компонента (настройка реактивности)
    function initComponent(component) {
        // Вызываем хук beforeCreate
        if (component.lifecycle.beforeCreate) {
            component.lifecycle.beforeCreate.call(component);
        }
        
        // Делаем состояние реактивным
        makeReactive(component);
        
        // Вызываем хук created
        if (component.lifecycle.created) {
            component.lifecycle.created.call(component);
        }
        
        return component;
    }
    
    // Создаем реактивное состояние компонента с защитой от циклических зависимостей
    function makeReactive(component) {
        // Проверяем наличие модуля расширенной реактивности
        if (typeof AtomicReactive !== 'undefined') {
            // Счетчик для защиты от бесконечной рекурсии
            let computeDepth = 0;
            const MAX_COMPUTE_DEPTH = 100; // Максимальная глубина вычислений
            
            try {
                // Создаем реактивный объект состояния
                component.state = AtomicReactive.reactive(component.state || {});
                
                // Создаем вычисляемые свойства из методов
                const computedProperties = {};
                for (const methodName in component.methods) {
                    const method = component.methods[methodName];
                    
                    // Если метод - геттер, создаем вычисляемое свойство
                    if (typeof method === 'function' && 
                        (method.name === 'get' || methodName.startsWith('get'))) {
                        
                        computedProperties[methodName] = AtomicReactive.computed(() => {
                            // Защита от циклических зависимостей
                            if (computeDepth > MAX_COMPUTE_DEPTH) {
                                console.error(`[AtomicReact] Maximum computation depth exceeded in ${methodName}. Possible circular dependency.`);
                                return null;
                            }
                            
                            computeDepth++;
                            try {
                                return method.call(component);
                            } finally {
                                computeDepth--;
                            }
                        });
                        
                        // Добавляем геттер в state для доступа через шаблоны
                        Object.defineProperty(component.state, methodName, {
                            get() {
                                return computedProperties[methodName].value;
                            },
                            enumerable: true,
                            configurable: true
                        });
                    }
                }
                
                // Устанавливаем вычисляемые свойства в компонент
                component._computedProperties = computedProperties;
                
                // Отслеживаем изменения состояния с устранением дребезга
                let updateTimeout = null;
                component._stateUnwatch = AtomicReactive.watch(
                    component.state, 
                    () => {
                        // Устраняем дребезг обновления для частых изменений
                        clearTimeout(updateTimeout);
                        updateTimeout = setTimeout(() => {
                            if (component.render) {
                                component.render();
                            }
                        }, 10); // Небольшая задержка для группировки изменений
                    },
                    { deep: true }
                );
            } catch (e) {
                console.error('[AtomicReact] Error creating reactive state:', e);
                // Возвращаемся к простой реактивности в случае ошибки
                return makeSimpleReactive(component);
            }
            
            return component;
        } else {
            // Используем упрощенную реактивность
            return makeSimpleReactive(component);
        }
    }
    
    // Упрощенная реактивность с защитой от циклических зависимостей
    function makeSimpleReactive(component) {
        // Используем Map для хранения оригинальных значений свойств
        const stateValues = new Map();
        
        // Инициализируем хранилище значений
        for (const key in component.state) {
            stateValues.set(key, component.state[key]);
        }
        
        // Создаем геттеры для вычисляемых свойств
        const computedProperties = {};
        const evaluatingProps = new Set(); // Для отслеживания вычисляемых свойств
        
        for (const methodName in component.methods) {
            const method = component.methods[methodName];
            if (typeof method === 'function' && method.name === 'get') {
                computedProperties[methodName] = method;
            }
        }
        
        // Используем Proxy для отслеживания изменений состояния
        component.state = new Proxy({}, {
            get(target, property) {
                // Если свойство находится в процессе вычисления, возвращаем кэшированное значение
                // для предотвращения циклических зависимостей
                if (evaluatingProps.has(property)) {
                    console.warn(`[AtomicReact] Circular dependency detected in computed property: ${property}`);
                    return stateValues.get(property);
                }
                
                // Проверяем, является ли свойство вычисляемым
                if (computedProperties[property]) {
                    evaluatingProps.add(property); // Отмечаем, что свойство вычисляется
                    try {
                        const value = computedProperties[property].call(component);
                        stateValues.set(property, value); // Кэшируем результат
                        return value;
                    } catch (e) {
                        console.error(`[AtomicReact] Error computing property ${property}:`, e);
                        return undefined;
                    } finally {
                        evaluatingProps.delete(property); // Удаляем метку вычисления
                    }
                }
                
                return stateValues.get(property);
            },
            set(target, property, value) {
                // Пропускаем, если значение не изменилось
                if (stateValues.get(property) === value) return true;
                
                // Обновляем значение в хранилище
                stateValues.set(property, value);
                
                // Автоматический ререндер компонента при изменении состояния
                // с устранением дребезга
                debounceRender(component);
                
                return true;
            },
            has(target, property) {
                return stateValues.has(property) || property in computedProperties;
            },
            ownKeys(target) {
                return [...stateValues.keys(), ...Object.keys(computedProperties)];
            },
            getOwnPropertyDescriptor(target, property) {
                return {
                    configurable: true,
                    enumerable: true,
                    value: this.get(target, property)
                };
            }
        });
        
        return component;
    }
    
    // Устранение дребезга для рендеринга
    const renderTimeouts = new Map();
    function debounceRender(component) {
        if (!component.render) return;
        
        // Отменяем предыдущий запланированный рендер
        if (renderTimeouts.has(component.id)) {
            clearTimeout(renderTimeouts.get(component.id));
        }
        
        // Планируем новый рендер
        const timeoutId = setTimeout(() => {
            component.render();
            renderTimeouts.delete(component.id);
        }, 16); // ~60fps
        
        renderTimeouts.set(component.id, timeoutId);
    }
    
    // Уничтожение компонента
    function destroyComponent(component) {
        if (component.lifecycle.beforeDestroy) {
            component.lifecycle.beforeDestroy.call(component);
        }
        
        // Отписываемся от реактивного состояния
        if (typeof component._stateUnwatch === 'function') {
            component._stateUnwatch();
            component._stateUnwatch = null;
        }
        
        // Удаляем компонент из DOM
        if (component.element && component.element.parentNode) {
            component.element.parentNode.removeChild(component.element);
        }
        
        // Очистка ссылок
        component.element = null;
        component._vNode = null;
        
        // Удаляем компонент из хранилища компонентов
        if (typeof AtomicReact !== 'undefined' && AtomicReact.components) {
            delete AtomicReact.components[component.id];
        }
        
        // Вызываем хук destroyed
        if (component.lifecycle.destroyed) {
            component.lifecycle.destroyed.call(component);
        }
        
        return null;
    }
    
    // Глубокое отслеживание изменений в объекте состояния - улучшенная версия
    function deepObserve(obj, callback) {
        // Если доступен AtomicReactive, используем его
        if (typeof AtomicReactive !== 'undefined') {
            const reactive = AtomicReactive.reactive(obj);
            AtomicReactive.watch(reactive, callback, { deep: true });
            return reactive;
        }
        
        // Иначе используем стандартный подход с Proxy
        if (typeof obj !== 'object' || obj === null) return obj;
        
        const handler = {
            get(target, property) {
                const value = target[property];
                
                // Рекурсивно обрабатываем вложенные объекты
                if (typeof value === 'object' && value !== null) {
                    return deepObserve(value, callback);
                }
                
                return value;
            },
            
            set(target, property, value) {
                // Если значение не изменилось, не вызываем callback
                if (target[property] === value) return true;
                
                // Если новое значение - объект, делаем его наблюдаемым
                if (typeof value === 'object' && value !== null) {
                    value = deepObserve(value, callback);
                }
                
                target[property] = value;
                callback();
                return true;
            },
            
            deleteProperty(target, property) {
                if (property in target) {
                    delete target[property];
                    callback();
                }
                return true;
            }
        };
        
        return new Proxy(obj, handler);
    }
    
    return {
        createLifecycle,
        initComponent,
        makeReactive,
        destroyComponent,
        deepObserve
    };
})();
