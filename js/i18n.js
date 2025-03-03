const AtomicI18n = (function() {
    let currentLocale = 'en';
    let fallbackLocale = 'en';
    const messages = {};
    
    // Форматеры для различных типов данных
    const formatters = {
        date: (value, options = {}) => {
            try {
                return new Intl.DateTimeFormat(currentLocale, options).format(new Date(value));
            } catch (e) {
                console.error('Error formatting date:', e);
                return String(value);
            }
        },
        number: (value, options = {}) => {
            try {
                return new Intl.NumberFormat(currentLocale, options).format(value);
            } catch (e) {
                console.error('Error formatting number:', e);
                return String(value);
            }
        },
        currency: (value, options = {}) => {
            try {
                return new Intl.NumberFormat(currentLocale, { 
                    style: 'currency', 
                    currency: options.currency || 'USD',
                    ...options
                }).format(value);
            } catch (e) {
                console.error('Error formatting currency:', e);
                return String(value);
            }
        }
    };
    
    // Получение значения из вложенного объекта по пути
    function getNestedValue(obj, path) {
        return path.split('.').reduce((prev, curr) => {
            return prev && prev[curr] !== undefined ? prev[curr] : undefined;
        }, obj);
    }
    
    // Загрузка сообщений локализации
    function loadLocaleMessages(locale, path = null) {
        if (path) {
            // Загрузка из внешнего файла
            return fetch(`${path}/${locale}.json`)
                .then(response => {
                    if (!response.ok) {
                        throw new Error(`HTTP error! status: ${response.status}`);
                    }
                    return response.json();
                })
                .then(data => {
                    messages[locale] = data;
                    return locale;
                })
                .catch(error => {
                    console.error(`Error loading locale ${locale}:`, error);
                    return fallbackLocale;
                });
        } else {
            // Если путь не указан, просто проверяем наличие данной локали
            return new Promise((resolve) => {
                if (!messages[locale]) {
                    console.warn(`Locale ${locale} not found, using fallback locale ${fallbackLocale}`);
                    resolve(fallbackLocale);
                } else {
                    resolve(locale);
                }
            });
        }
    }
    
    // Добавление сообщений для локали вручную
    function addLocaleMessages(locale, messagesData) {
        if (!messages[locale]) {
            messages[locale] = {};
        }
        messages[locale] = deepMerge(messages[locale], messagesData);
    }
    
    // Глубокое слияние объектов
    function deepMerge(target, source) {
        const output = Object.assign({}, target);
        
        if (isObject(target) && isObject(source)) {
            Object.keys(source).forEach(key => {
                if (isObject(source[key])) {
                    if (!(key in target)) {
                        Object.assign(output, { [key]: source[key] });
                    } else {
                        output[key] = deepMerge(target[key], source[key]);
                    }
                } else {
                    Object.assign(output, { [key]: source[key] });
                }
            });
        }
        
        return output;
    }
    
    function isObject(item) {
        return (item && typeof item === 'object' && !Array.isArray(item));
    }
    
    // Установка локали
    function setLocale(locale, options = {}) {
        const prevLocale = currentLocale;
        const loadPath = options.loadPath || null;
        const forceFallback = options.fallback || fallbackLocale;
        
        return loadLocaleMessages(locale, loadPath)
            .then(resolvedLocale => {
                currentLocale = resolvedLocale;
                if (options.callback) {
                    options.callback(currentLocale, prevLocale);
                }
                return currentLocale;
            });
    }
    
    // Получение текущей локали
    function getLocale() {
        return currentLocale;
    }
    
    // Установка запасной локали
    function setFallbackLocale(locale) {
        fallbackLocale = locale;
        return this;
    }
    
    // Перевод строки с подстановкой параметров
    function translate(key, params = {}) {
        // Ищем сообщение в текущей локали
        const message = getNestedValue(messages[currentLocale] || {}, key);
        
        // Если сообщение не найдено, пытаемся использовать запасную локаль
        if (message === undefined) {
            const fallbackMessage = getNestedValue(messages[fallbackLocale] || {}, key);
            
            // Если и в запасной локали нет, возвращаем ключ
            if (fallbackMessage === undefined) {
                return key;
            }
            
            return interpolate(fallbackMessage, params);
        }
        
        return interpolate(message, params);
    }
    
    // Подстановка параметров в строку с поддержкой форматирования
    function interpolate(message, params = {}) {
        if (Array.isArray(message)) {
            return message.join(' ');
        }
        
        if (typeof message !== 'string') {
            return String(message);
        }
        
        return message.replace(/{([^{}:]+)(?::([^{}]+))?}/g, (match, key, format) => {
            const value = params[key];
            
            if (value === undefined) {
                return match;
            }
            
            // Применяем форматирование, если указано
            if (format && formatters[format]) {
                return formatters[format](value, params);
            }
            
            return String(value);
        });
    }
    
    // Выбор правильной формы для множественного числа
    function plural(count, key, params = {}) {
        const pluralForms = getNestedValue(messages[currentLocale] || {}, key);
        
        if (!pluralForms || !Array.isArray(pluralForms)) {
            return key;
        }
        
        // Правила для выбора формы множественного числа
        let form;
        if (currentLocale.startsWith('ru') || currentLocale.startsWith('uk')) {
            // Правила для русского/украинского языка 
            // (для 1 - форма 1, для 2-4 - форма 2, для 5-20 - форма 3)
            const absCount = Math.abs(count);
            const lastDigit = absCount % 10;
            const lastTwoDigits = absCount % 100;
            
            if (lastDigit === 1 && lastTwoDigits !== 11) {
                form = 0; // 1, 21, 31, ...
            } else if ([2, 3, 4].includes(lastDigit) && ![12, 13, 14].includes(lastTwoDigits)) {
                form = 1; // 2-4, 22-24, ...
            } else {
                form = 2; // 0, 5-20, 25-30, ...
            }
        } else {
            // Для английского и других языков (одна форма для 1, вторая для всех остальных)
            form = count === 1 ? 0 : 1;
        }
        
        // Убедимся, что выбранная форма существует
        form = Math.min(form, pluralForms.length - 1);
        
        return interpolate(pluralForms[form], { ...params, count });
    }
    
    // Форматирование даты
    function formatDate(value, options = {}) {
        return formatters.date(value, options);
    }
    
    // Форматирование числа
    function formatNumber(value, options = {}) {
        return formatters.number(value, options);
    }
    
    // Форматирование валюты
    function formatCurrency(value, currency = 'USD', options = {}) {
        return formatters.currency(value, { currency, ...options });
    }
    
    // Публичный API
    return {
        t: translate,  // Удобный алиас для translate
        translate,
        setLocale,
        getLocale,
        setFallbackLocale,
        loadLocaleMessages,
        addLocaleMessages,
        plural,
        formatDate,
        formatNumber,
        formatCurrency
    };
})();