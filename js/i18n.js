const AtomicI18n = (function() {
    let currentLocale = 'en';
    let fallbackLocale = 'en';
    const messages = {};

    const formatters = {
        date(value, options = {}) {
            try {
                return new Intl.DateTimeFormat(currentLocale, options).format(new Date(value));
            } catch (error) {
                console.error('Error formatting date:', error);
                return String(value);
            }
        },
        number(value, options = {}) {
            try {
                return new Intl.NumberFormat(currentLocale, options).format(value);
            } catch (error) {
                console.error('Error formatting number:', error);
                return String(value);
            }
        },
        currency(value, options = {}) {
            try {
                return new Intl.NumberFormat(currentLocale, {
                    style: 'currency',
                    currency: options.currency || 'USD',
                    ...options
                }).format(value);
            } catch (error) {
                console.error('Error formatting currency:', error);
                return String(value);
            }
        }
    };

    function getNestedValue(object, path) {
        return path.split('.').reduce((current, key) =>
            current && current[key] !== undefined ? current[key] : undefined, object);
    }

    function loadLocaleMessages(locale, path = null) {
        if (!path) {
            if (!messages[locale]) {
                console.warn(`Locale ${locale} not found, using ${fallbackLocale}`);
                return Promise.resolve(fallbackLocale);
            }
            return Promise.resolve(locale);
        }

        return fetch(`${path}/${locale}.json`)
            .then(response => {
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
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
    }

    function deepMerge(target, source) {
        const output = { ...target };
        Object.keys(source).forEach(key => {
            if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
                output[key] = deepMerge(target[key] || {}, source[key]);
            } else {
                output[key] = source[key];
            }
        });
        return output;
    }

    function addLocaleMessages(locale, data) {
        messages[locale] = deepMerge(messages[locale] || {}, data);
    }

    function setLocale(locale, options = {}) {
        const previous = currentLocale;
        return loadLocaleMessages(locale, options.loadPath || null).then(resolved => {
            currentLocale = resolved;
            if (typeof options.callback === 'function') {
                options.callback(currentLocale, previous);
            }
            return currentLocale;
        });
    }

    function getLocale() {
        return currentLocale;
    }

    function setFallbackLocale(locale) {
        fallbackLocale = locale;
        return locale;
    }

    function interpolate(message, params = {}) {
        if (Array.isArray(message)) return message.join(' ');
        if (typeof message !== 'string') return String(message);

        return message.replace(/{([^{}:]+)(?::([^{}]+))?}/g, (match, key, format) => {
            const value = params[key];
            if (value === undefined) return match;
            if (format && formatters[format]) return formatters[format](value, params);
            return String(value);
        });
    }

    function translate(key, params = {}) {
        let message = getNestedValue(messages[currentLocale] || {}, key);
        if (message === undefined) message = getNestedValue(messages[fallbackLocale] || {}, key);
        if (message === undefined) return key;
        return interpolate(message, params);
    }

    function plural(count, key, params = {}) {
        const forms = getNestedValue(messages[currentLocale] || {}, key);
        if (!Array.isArray(forms) || forms.length === 0) return key;

        let form;
        if (currentLocale.startsWith('ru') || currentLocale.startsWith('uk')) {
            const abs = Math.abs(count);
            const last = abs % 10;
            const lastTwo = abs % 100;
            if (last === 1 && lastTwo !== 11) form = 0;
            else if ([2, 3, 4].includes(last) && ![12, 13, 14].includes(lastTwo)) form = 1;
            else form = 2;
        } else {
            form = count === 1 ? 0 : 1;
        }

        return interpolate(forms[Math.min(form, forms.length - 1)], { ...params, count });
    }

    function formatDate(value, options = {}) {
        return formatters.date(value, options);
    }

    function formatNumber(value, options = {}) {
        return formatters.number(value, options);
    }

    function formatCurrency(value, currency = 'USD', options = {}) {
        return formatters.currency(value, { ...options, currency });
    }

    return {
        t: translate,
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
