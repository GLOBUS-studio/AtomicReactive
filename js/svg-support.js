const AtomicSVGSupport = (function() {
    // SVG-теги, которые нужно обрабатывать особым образом
    const SVG_TAGS = new Set([
        'svg', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
        'text', 'tspan', 'g', 'symbol', 'defs', 'use', 'mask', 'clipPath',
        'filter', 'linearGradient', 'radialGradient', 'stop', 'pattern',
        'view', 'foreignObject', 'desc', 'title', 'feBlend', 'feColorMatrix',
        'feComponentTransfer', 'feComposite', 'feConvolveMatrix', 'feDiffuseLighting',
        'feDisplacementMap', 'feDistantLight', 'feDropShadow', 'feFlood',
        'feFuncA', 'feFuncB', 'feFuncG', 'feFuncR', 'feGaussianBlur', 'feImage',
        'feMerge', 'feMergeNode', 'feMorphology', 'feOffset', 'fePointLight',
        'feSpecularLighting', 'feSpotLight', 'feTile', 'feTurbulence'
    ]);

    // Атрибуты SVG, которые нуждаются в особом обращении (camelCase)
    const SVG_ATTRS_SPECIAL = {
        'viewbox': 'viewBox',
        'preserveaspectratio': 'preserveAspectRatio',
        'class': 'class',  // class не преобразуется
        'stroke-width': 'strokeWidth',
        'stroke-dasharray': 'strokeDasharray',
        'stroke-linecap': 'strokeLinecap',
        'fill-opacity': 'fillOpacity',
        'stroke-opacity': 'strokeOpacity',
        'fill-rule': 'fillRule',
        'clip-rule': 'clipRule',
        'dominant-baseline': 'dominantBaseline',
        'text-anchor': 'textAnchor'
    };

    // Проверка, является ли тег SVG-элементом
    function isSVGTag(tag) {
        return SVG_TAGS.has(tag.toLowerCase());
    }
    
    // Создание SVG элемента с правильным неймспейсом
    function createSVGElement(vNode) {
        if (vNode.type === 'svg') {
            // Создаем корневой SVG элемент с неймспейсом
            const svgElement = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            applyAttributes(svgElement, vNode.props || {});
            
            // Рекурсивно создаем дочерние SVG элементы
            (vNode.children || []).forEach(childVNode => {
                const childElement = createSVGChildElement(childVNode);
                svgElement.appendChild(childElement);
            });
            
            vNode.dom = svgElement;
            return svgElement;
        } else {
            // Для не-svg элементов используем стандартный метод создания
            return null;
        }
    }
    
    // Создание дочернего SVG элемента
    function createSVGChildElement(vNode) {
        if (vNode.type === 'text') {
            return document.createTextNode(vNode.value);
        }
        
        // Создаем элемент с SVG неймспейсом
        const element = document.createElementNS('http://www.w3.org/2000/svg', vNode.type);
        
        // Применяем атрибуты с учетом особенностей SVG
        applyAttributes(element, vNode.props || {});
        
        // Рекурсивно обрабатываем дочерние элементы
        (vNode.children || []).forEach(childVNode => {
            const childElement = createSVGChildElement(childVNode);
            element.appendChild(childElement);
        });
        
        vNode.dom = element;
        return element;
    }
    
    // Применение атрибутов к SVG элементу
    function applyAttributes(element, attrs) {
        for (const [key, value] of Object.entries(attrs)) {
            if (key === 'key') continue; // Пропускаем служебный атрибут key
            
            // Обработка специальных атрибутов SVG
            const finalKey = SVG_ATTRS_SPECIAL[key.toLowerCase()] || key;
            
            // Для обработки атрибута class используем className или setAttribute
            if (finalKey === 'class') {
                element.setAttribute('class', value);
            } 
            // SVG-специфичные атрибуты устанавливаем через setAttributeNS
            else if (finalKey === 'xlink:href' || finalKey.startsWith('xlink:')) {
                element.setAttributeNS('http://www.w3.org/1999/xlink', 
                    finalKey.replace('xlink:', ''), 
                    value);
            }
            // Стандартная установка атрибутов
            else {
                element.setAttribute(finalKey, value);
            }
        }
    }
    
    // Интеграция с системой виртуального DOM
    function patchVDom() {
        // Сохраняем оригинальный метод создания DOM элемента
        const originalCreateDOMElement = AtomicVDom.createDOMElement;
        
        // Переопределяем метод для поддержки SVG
        AtomicVDom.createDOMElement = function(vNode) {
            if (isSVGTag(vNode.type)) {
                return createSVGElement(vNode);
            } else {
                return originalCreateDOMElement(vNode);
            }
        };
    }

    // Регистрация обработчика для SVG-элементов
    function registerSVGHelpers() {
        if (typeof AtomicReact !== 'undefined') {
            // Добавляем метод для создания SVG-шаблона
            AtomicReact.createSVGTemplate = function(svgString) {
                return `<svg xmlns="http://www.w3.org/2000/svg">${svgString}</svg>`;
            };
            
            // Метод для преобразования SVG-файла в строку
            AtomicReact.loadSVG = function(url) {
                return fetch(url)
                    .then(response => response.text())
                    .then(svgText => {
                        // Извлекаем содержимое из <svg> тегов
                        const match = svgText.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);
                        return match ? match[1] : svgText;
                    });
            };
        }
    }
    
    // Инициализация модуля
    function init() {
        // Патчим виртуальный DOM для поддержки SVG
        if (typeof AtomicVDom !== 'undefined') {
            patchVDom();
        } else {
            console.warn('[AtomicSVGSupport] Virtual DOM module not found. SVG support may be limited.');
        }
        
        // Регистрируем хелперы
        registerSVGHelpers();
    }
    
    // Автоматическая инициализация при загрузке
    if (typeof window !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
        } else {
            init();
        }
    }
    
    return {
        isSVGTag,
        createSVGElement,
        createSVGChildElement,
        applyAttributes,
        SVG_TAGS,
        SVG_ATTRS_SPECIAL,
        init
    };
})();