const AtomicStyles = (function() {
    // Стили компонентов
    const componentStyles = new Map();
    // Счетчик для уникальных имен классов
    let uniqueCounter = 0;
    
    /**
     * Создание уникального имени класса
     */
    function generateClassName(componentId, localName = '') {
        return `atomic-${componentId}-${localName || uniqueCounter++}`;
    }
    
    /**
     * Преобразование объекта стилей в CSS строку
     */
    function objectToCss(obj, selector = '') {
        if (!obj) return '';
        
        let css = '';
        
        // Если это плоский объект стилей для одного селектора
        if (!Object.keys(obj).some(key => typeof obj[key] === 'object' && obj[key] !== null)) {
            if (!selector) return ''; // Необходим селектор
            
            // Формируем CSS правила для селектора
            const rules = Object.entries(obj)
                .map(([prop, value]) => {
                    // Преобразуем camelCase в kebab-case
                    const cssProperty = prop.replace(/([A-Z])/g, '-$1').toLowerCase();
                    return `${cssProperty}: ${value};`;
                })
                .join(' ');
                
            return `${selector} { ${rules} }`;
        }
        
        // Обработка вложенных селекторов
        for (const [key, value] of Object.entries(obj)) {
            // Обработка медиа-запросов и других специальных селекторов
            if (key.startsWith('@')) {
                css += `${key} {\n`;
                css += objectToCss(value, selector);
                css += '}\n';
                continue;
            }
            
            // Формируем новый селектор
            const newSelector = selector 
                ? (key.startsWith('&') ? selector + key.slice(1) : `${selector} ${key}`) 
                : key;
            
            // Рекурсивно обрабатываем вложенные стили
            if (typeof value === 'object' && value !== null) {
                css += objectToCss(value, newSelector);
            } else {
                // Одиночное свойство
                const cssProperty = key.replace(/([A-Z])/g, '-$1').toLowerCase();
                css += `${selector} { ${cssProperty}: ${value}; }\n`;
            }
        }
        
        return css;
    }
    
    /**
     * Создание стилей для компонента
     */
    function createStyles(componentId, cssStyles) {
        // Если стили уже существуют для компонента, удаляем их
        removeStyles(componentId);
        
        // Преобразуем объект стилей в CSS-строку, если необходимо
        const cssString = typeof cssStyles === 'string' 
            ? cssStyles 
            : objectToCss(cssStyles);
        
        // Префиксируем селекторы для изоляции стилей компонента
        // Это упрощенная версия, в реальной реализации потребуется более сложный парсинг CSS
        const scoped = scopeStyles(cssString, componentId);
        
        // Создаем тег style
        const styleElement = document.createElement('style');
        styleElement.textContent = scoped;
        styleElement.setAttribute('data-atomic-component', componentId);
        
        // Добавляем стили в DOM
        document.head.appendChild(styleElement);
        
        // Сохраняем информацию о стилях компонента
        const result = {
            styleElement,
            getClassName: (name) => generateClassName(componentId, name)
        };
        
        componentStyles.set(componentId, result);
        return result;
    }
    
    /**
     * Изоляция CSS стилей путем префиксирования селекторов
     */
    function scopeStyles(cssString, componentId) {
        // Простая замена всех селекторов на префикс с ID компонента
        // В реальной реализации потребуется более сложный CSS-парсер
        const prefix = `[data-atomic-component="${componentId}"]`;
        
        // Заменяем селекторы, учитывая особые случаи (медиа-запросы и т.д.)
        return cssString
            // Разбиваем по блокам CSS-правил
            .split('}')
            .map(block => {
                // Находим позицию открывающей скобки (если есть)
                const bracePos = block.indexOf('{');
                if (bracePos === -1) return block; // Пустой блок
                
                // Извлекаем селектор и правила
                const selectors = block.substring(0, bracePos).trim();
                const rules = block.substring(bracePos);
                
                // Обрабатываем медиа-запросы и другие специальные блоки
                if (selectors.startsWith('@')) {
                    return block;
                }
                
                // Префиксируем каждый селектор
                const scopedSelectors = selectors
                    .split(',')
                    .map(selector => `${prefix} ${selector.trim()}`)
                    .join(', ');
                
                return `${scopedSelectors} ${rules}`;
            })
            .join('}');
    }
    
    /**
     * Удаление стилей компонента
     */
    function removeStyles(componentId) {
        const styleInfo = componentStyles.get(componentId);
        if (styleInfo && styleInfo.styleElement) {
            styleInfo.styleElement.parentNode?.removeChild(styleInfo.styleElement);
            componentStyles.delete(componentId);
        }
    }
    
    /**
     * Применение стилей к элементу
     */
    function applyStyles(element, componentId) {
        if (!element) return;
        
        // Добавляем атрибут data-atomic-component для применения изолированных стилей
        element.setAttribute('data-atomic-component', componentId);
    }
    
    /**
     * Шаблонная функция для создания CSS
     */
    function css(strings, ...values) {
        let result = '';
        strings.forEach((string, i) => {
            result += string + (values[i] || '');
        });
        return result;
    }
    
    /**
     * Добавление глобальных стилей
     */
    function addGlobalStyles(cssStyles) {
        const cssString = typeof cssStyles === 'string' 
            ? cssStyles 
            : objectToCss(cssStyles);
            
        const styleElement = document.createElement('style');
        styleElement.textContent = cssString;
        styleElement.setAttribute('data-atomic-global', '');
        
        document.head.appendChild(styleElement);
        return styleElement;
    }
    
    /**
     * Создание инлайн-стилей из объекта
     */
    function style(styleObj) {
        if (!styleObj) return '';
        
        return Object.entries(styleObj)
            .map(([prop, value]) => {
                // Преобразуем camelCase в kebab-case
                const cssProperty = prop.replace(/([A-Z])/g, '-$1').toLowerCase();
                return `${cssProperty}: ${value};`;
            })
            .join(' ');
    }
    
    /**
     * Объединение объектов стилей
     */
    function mergeStyles(...styleObjects) {
        return Object.assign({}, ...styleObjects);
    }
    
    return {
        createStyles,
        removeStyles,
        applyStyles,
        objectToCss,
        css,
        addGlobalStyles,
        generateClassName,
        style,
        mergeStyles
    };
})();