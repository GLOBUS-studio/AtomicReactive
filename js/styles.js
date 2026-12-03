const AtomicStyles = (function() {
    const componentStyles = new Map();
    let uniqueCounter = 0;

    function kebab(property) {
        return property.replace(/([A-Z])/g, '-$1').toLowerCase();
    }

    function generateClassName(componentId, localName = '') {
        return `atomic-${componentId}-${localName || uniqueCounter++}`;
    }

    function objectToCss(object, selector = '') {
        if (!object) return '';

        const entries = Object.entries(object);
        const isFlat = entries.every(([, value]) => value === null || typeof value !== 'object');

        if (isFlat) {
            if (!selector) return '';
            return `${selector} { ${entries.map(([property, value]) => `${kebab(property)}: ${value};`).join(' ')} }`;
        }

        return entries.map(([key, value]) => {
            if (key.startsWith('@')) {
                return `${key} { ${objectToCss(value, selector)} }`;
            }

            const nextSelector = selector
                ? (key.startsWith('&') ? selector + key.slice(1) : `${selector} ${key}`)
                : key;

            if (value && typeof value === 'object') {
                return objectToCss(value, nextSelector);
            }

            return `${nextSelector} { ${kebab(key)}: ${value}; }`;
        }).join('\n');
    }

    function scopeStyles(cssString, componentId) {
        const prefix = `[data-atomic-component="${componentId}"]`;
        return cssString.split('}').map(block => {
            const brace = block.indexOf('{');
            if (brace === -1) return block;

            const selectors = block.slice(0, brace).trim();
            const rules = block.slice(brace);
            if (!selectors || selectors.startsWith('@')) return block;

            return `${selectors.split(',').map(selector => `${prefix} ${selector.trim()}`).join(', ')} ${rules}`;
        }).join('}');
    }

    function createStyles(componentId, styles) {
        removeStyles(componentId);

        const cssString = typeof styles === 'string' ? styles : objectToCss(styles);
        const scoped = scopeStyles(cssString, componentId);
        const styleElement = document.createElement('style');
        styleElement.textContent = scoped;
        styleElement.setAttribute('data-atomic-component', componentId);
        document.head.appendChild(styleElement);

        const result = {
            styleElement,
            getClassName: (name) => generateClassName(componentId, name)
        };

        componentStyles.set(componentId, result);
        return result;
    }

    function removeStyles(componentId) {
        const info = componentStyles.get(componentId);
        if (info && info.styleElement && info.styleElement.parentNode) {
            info.styleElement.parentNode.removeChild(info.styleElement);
        }
        componentStyles.delete(componentId);
    }

    function applyStyles(element, componentId) {
        if (element) element.setAttribute('data-atomic-component', componentId);
    }

    function css(strings, ...values) {
        return strings.reduce((result, string, index) =>
            result + string + (values[index] === undefined ? '' : values[index]), '');
    }

    function addGlobalStyles(styles) {
        const cssString = typeof styles === 'string' ? styles : objectToCss(styles);
        const styleElement = document.createElement('style');
        styleElement.textContent = cssString;
        styleElement.setAttribute('data-atomic-global', '');
        document.head.appendChild(styleElement);
        return styleElement;
    }

    function style(object) {
        if (!object) return '';
        return Object.entries(object)
            .map(([property, value]) => `${kebab(property)}: ${value};`)
            .join(' ');
    }

    function mergeStyles(...objects) {
        return Object.assign({}, ...objects);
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
