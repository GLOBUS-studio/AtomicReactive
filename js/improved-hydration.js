const AtomicImprovedHydration = (function() {
    // Хранилище для метаданных гидратации
    const hydrationMeta = new Map();
    
    // Сохранение метаданных для компонента
    function saveComponentMetadata(component, metadata) {
        hydrationMeta.set(component.id, metadata);
    }
    
    // Получение метаданных для компонента
    function getComponentMetadata(componentId) {
        return hydrationMeta.get(componentId);
    }
    
    // Очистка метаданных для компонента
    function clearComponentMetadata(componentId) {
        hydrationMeta.delete(componentId);
    }
    
    // Расширенная сериализация состояния для передачи с сервера на клиент
    function serializeState(state, options = {}) {
        try {
            // Дополнительная обработка сложных типов данных
            const processedState = processStateForSerialization(state);
            
            // Добавление метаданных для гидратации
            const hydrationData = {
                state: processedState,
                timestamp: Date.now(),
                options: options,
                version: '1.0'
            };
            
            const serializedState = JSON.stringify(hydrationData);
            
            // Создаем скрипт с атрибутом type для защиты от выполнения
            return `<script type="application/json" data-atomic-state>${serializedState}</script>`;
        } catch (error) {
            console.error('Error serializing component state:', error);
            return '';
        }
    }
    
    // Обработка сложных типов данных для сериализации
    function processStateForSerialization(state) {
        return JSON.parse(JSON.stringify(state, (key, value) => {
            // Обработка дат
            if (value instanceof Date) {
                return { __type: 'Date', value: value.toISOString() };
            }
            // Обработка регулярных выражений
            if (value instanceof RegExp) {
                return { __type: 'RegExp', source: value.source, flags: value.flags };
            }
            // Обработка бесконечности и NaN
            if (typeof value === 'number') {
                if (isNaN(value)) return { __type: 'Number', value: 'NaN' };
                if (!isFinite(value)) {
                    return { 
                        __type: 'Number', 
                        value: value > 0 ? 'Infinity' : '-Infinity' 
                    };
                }
            }
            // Обработка функций (сохраняем только имя)
            if (typeof value === 'function') {
                return { __type: 'Function', name: value.name || 'anonymous' };
            }
            return value;
        }));
    }
    
    // Восстановление сложных типов данных после десериализации
    function processStateAfterDeserialization(state) {
        function reviveValue(obj) {
            if (!obj || typeof obj !== 'object') return obj;
            
            if (obj.__type === 'Date') {
                return new Date(obj.value);
            }
            if (obj.__type === 'RegExp') {
                return new RegExp(obj.source, obj.flags);
            }
            if (obj.__type === 'Number') {
                if (obj.value === 'NaN') return NaN;
                if (obj.value === 'Infinity') return Infinity;
                if (obj.value === '-Infinity') return -Infinity;
                return obj.value;
            }
            if (obj.__type === 'Function') {
                // Функции не восстанавливаем, вместо них создаем плейсхолдер
                return function() { 
                    console.warn(`Function ${obj.name} was serialized but cannot be executed.`);
                };
            }
            
            // Рекурсивная обработка объектов и массивов
            for (const key in obj) {
                if (obj.hasOwnProperty(key)) {
                    obj[key] = reviveValue(obj[key]);
                }
            }
            
            return obj;
        }
        
        return reviveValue(state);
    }
    
    // Расширенная десериализация состояния из DOM
    function deserializeState(componentElement) {
        try {
            const stateScript = componentElement.querySelector('script[data-atomic-state]');
            if (!stateScript) return null;
            
            const serializedData = stateScript.textContent;
            
            // После получения состояния удаляем скрипт из DOM
            stateScript.parentNode.removeChild(stateScript);
            
            // Парсим и обрабатываем данные
            const hydrationData = JSON.parse(serializedData);
            
            // Проверяем метаданные гидратации
            if (hydrationData.version && hydrationData.timestamp) {
                // Можно сделать проверки на основе версии и времени
                console.info(`Hydrating component with data from ${new Date(hydrationData.timestamp)}`);
            }
            
            // Восстанавливаем сложные типы данных
            return processStateAfterDeserialization(hydrationData.state);
        } catch (error) {
            console.error('Error deserializing component state:', error);
            return null;
        }
    }
    
    // Глубокая гидратация компонента с обработкой вложенных компонентов
    function deepHydrateComponent(componentId, options = {}) {
        // Стандартная гидратация компонента
        const component = AtomicHydration.hydrateComponent(componentId, options);
        
        if (!component) return null;
        
        // Ищем вложенные компоненты в DOM компонента
        const nestedComponents = component.element.querySelectorAll('[data-atomic-component]');
        nestedComponents.forEach(nestedElement => {
            const nestedId = nestedElement.id;
            if (nestedId && nestedId !== componentId) {
                // Гидратируем вложенный компонент
                AtomicHydration.hydrateComponent(nestedId, options);
            }
        });
        
        return component;
    }
    
    // Прогрессивное улучшение: гидратация по мере прокрутки страницы
    function initLazyHydration(selector = '[data-atomic-component]', options = {}) {
        const observerOptions = {
            root: null,
            rootMargin: options.rootMargin || '50px',
            threshold: options.threshold || 0.1
        };
        
        // Создаем IntersectionObserver для отслеживания видимых компонентов
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const componentElement = entry.target;
                    const componentId = componentElement.id;
                    
                    if (componentId) {
                        // Гидратируем компонент, когда он становится видимым
                        AtomicHydration.hydrateComponent(componentId, options);
                        // Прекращаем наблюдение за этим компонентом
                        observer.unobserve(componentElement);
                    }
                }
            });
        }, observerOptions);
        
        // Начинаем отслеживать все компоненты
        document.querySelectorAll(selector).forEach(component => {
            observer.observe(component);
        });
        
        return {
            observer,
            stop() {
                observer.disconnect();
            }
        };
    }
    
    return {
        serializeState,
        deserializeState,
        processStateForSerialization,
        processStateAfterDeserialization,
        deepHydrateComponent,
        initLazyHydration,
        saveComponentMetadata,
        getComponentMetadata,
        clearComponentMetadata
    };
})();
