const AtomicReactive = (function() {
    // Текущий обрабатываемый геттер при построении зависимостей
    let currentEffect = null;
    
    // Хранилище зависимостей для реактивных свойств
    const targetMap = new WeakMap();
    
    // Регистрация эффекта для отслеживания зависимостей
    function track(target, key) {
        if (!currentEffect) return;
        
        let depsMap = targetMap.get(target);
        if (!depsMap) {
            targetMap.set(target, (depsMap = new Map()));
        }
        
        let deps = depsMap.get(key);
        if (!deps) {
            depsMap.set(key, (deps = new Set()));
        }
        
        deps.add(currentEffect);
    }
    
    // Запуск всех эффектов, зависящих от изменившегося свойства
    function trigger(target, key) {
        const depsMap = targetMap.get(target);
        if (!depsMap) return;
        
        const effects = depsMap.get(key);
        if (!effects) return;
        
        effects.forEach(effect => {
            if (effect.scheduler) {
                effect.scheduler();
            } else {
                effect();
            }
        });
    }
    
    // Создание вычисляемого свойства
    function computed(getter) {
        // Кеш для вычисленного значения
        let value;
        let dirty = true;
        
        // Эффект, запускающийся при изменении зависимостей
        const effect = effectWrap(() => {
            dirty = true;
            // Уведомление подписчиков, что значение изменилось
            trigger(computedObj, 'value');
        });
        
        // Обработка чтения и обновления вычисляемого значения
        const computedObj = {
            // Получение вычисленного значения с отслеживанием зависимостей
            get value() {
                if (dirty) {
                    const previousEffect = currentEffect;
                    currentEffect = effect;
                    value = getter();
                    currentEffect = previousEffect;
                    dirty = false;
                }
                track(computedObj, 'value');
                return value;
            }
        };
        
        return computedObj;
    }
    
    // Обертка для функции эффекта
    function effectWrap(fn, options = {}) {
        const effect = function() {
            currentEffect = effect;
            fn();
            currentEffect = null;
        };
        
        effect.scheduler = options.scheduler;
        
        if (!options.lazy) {
            effect();
        }
        
        return effect;
    }
    
    // Создание наблюдаемого объекта с глубокой реактивностью
    function reactive(target) {
        if (typeof target !== 'object' || target === null) {
            return target;
        }
        
        // Если это уже Proxy, не оборачиваем повторно
        if (target.__isReactive) {
            return target;
        }
        
        const handler = {
            get(target, key, receiver) {
                // Специальный маркер для проверки реактивности
                if (key === '__isReactive') return true;
                
                const result = Reflect.get(target, key, receiver);
                
                // Отслеживаем обращение к свойству
                track(target, key);
                
                // Рекурсивно делаем вложенные объекты реактивными при доступе к ним
                if (typeof result === 'object' && result !== null) {
                    return reactive(result);
                }
                
                return result;
            },
            
            set(target, key, value, receiver) {
                // Старое значение для проверки на изменения
                const oldValue = target[key];
                
                // Если значение не изменилось, не запускаем триггеры
                if (oldValue === value && key in target) {
                    return true;
                }
                
                const result = Reflect.set(target, key, value, receiver);
                
                // Запускаем эффекты для измененного свойства
                trigger(target, key);
                
                return result;
            },
            
            // Отслеживание удаления свойств
            deleteProperty(target, key) {
                const hasKey = key in target;
                const result = Reflect.deleteProperty(target, key);
                
                if (hasKey && result) {
                    trigger(target, key);
                }
                
                return result;
            }
        };
        
        return new Proxy(target, handler);
    }
    
    // Создание реактивного ref (для примитивных значений)
    function ref(value) {
        const refObject = {
            get value() {
                track(refObject, 'value');
                return value;
            },
            set value(newValue) {
                if (value === newValue) return;
                value = newValue;
                trigger(refObject, 'value');
            }
        };
        
        return refObject;
    }
    
    // Отслеживание изменений и выполнение функции при изменении
    function watch(source, callback, options = {}) {
        let getter;
        let oldValue;
        
        // Определение источника данных
        if (typeof source === 'function') {
            getter = source;
        } else {
            getter = () => traverse(source);
        }
        
        // Функция очистки для предыдущего эффекта
        let cleanup;
        
        // Функция для вызова колбека с новым значением
        const job = () => {
            const newValue = getter();
            
            if (cleanup) {
                cleanup();
            }
            
            if (options.onCleanup) {
                cleanup = callback(newValue, oldValue, options.onCleanup);
            } else {
                callback(newValue, oldValue);
            }
            
            oldValue = newValue;
        };
        
        // Создаем эффект для отслеживания изменений
        const effect = effectWrap(() => {
            const newValue = getter();
            if (options.deep) {
                oldValue = newValue;
            } else {
                oldValue = JSON.parse(JSON.stringify(newValue));
            }
        }, {
            lazy: true,
            scheduler: job
        });
        
        // Немедленное выполнение, если указан флаг immediate
        if (options.immediate) {
            job();
        } else {
            oldValue = getter();
        }
        
        return () => {
            if (cleanup) cleanup();
            // Имплементация отмены отслеживания
        };
    }
    
    // Рекурсивный обход объекта для отслеживания всех свойств
    function traverse(obj, seen = new Set()) {
        // Если не объект или уже просмотрен - прекращаем обход
        if (typeof obj !== 'object' || obj === null || seen.has(obj)) {
            return obj;
        }
        
        seen.add(obj);
        
        if (Array.isArray(obj)) {
            for (let i = 0; i < obj.length; i++) {
                traverse(obj[i], seen);
            }
        } else {
            for (const key in obj) {
                traverse(obj[key], seen);
            }
        }
        
        return obj;
    }
    
    return {
        reactive,
        ref,
        computed,
        watch,
        effectWrap
    };
})();
