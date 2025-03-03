const AtomicTemplateParser = (function() {
    // Регулярные выражения для разбора шаблона
    const REGEX = {
        INTERPOLATION: /{{((?:.|\r?\n)+?)}}/g,
        DIRECTIVE: /(?:^|\s|:)(v-[a-zA-Z0-9_.-]+)(?:\:([a-zA-Z0-9_.-]+))?(?:\.([a-zA-Z0-9_.-]+))?="([^"]+)"/g,
        EVENT: /(?:^|\s)@([a-zA-Z0-9_.-]+)="([^"]+)"/g,
        BINDING: /(?:^|\s):([a-zA-Z0-9_.-]+)="([^"]+)"/g
    };
    
    // Анализ и преобразование шаблона
    function parse(template, component) {
        // Создаем документ для разбора шаблона
        const parser = new DOMParser();
        const doc = parser.parseFromString(`<div>${template}</div>`, 'text/html');
        const rootElement = doc.body.firstChild;
        
        // Обрабатываем все узлы рекурсивно
        processNode(rootElement, component);
        
        // Возвращаем обработанный шаблон
        return rootElement.innerHTML;
    }
    
    // Рекурсивная обработка узла и его детей
    function processNode(node, component) {
        // Обрабатываем текстовый узел (интерполяция)
        if (node.nodeType === Node.TEXT_NODE) {
            processTextNode(node);
            return;
        }
        
        // Если не элемент, пропускаем
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        
        // Не обрабатываем скрипты и стили
        if (['SCRIPT', 'STYLE'].includes(node.tagName)) return;
        
        // Проверяем наличие директив v-if и v-for
        const vIf = node.getAttribute('v-if');
        const vFor = node.getAttribute('v-for');
        
        // Обрабатываем v-for первым, если есть
        if (vFor) {
            processVForDirective(node, vFor, component);
            // Удаляем оригинальный атрибут
            node.removeAttribute('v-for');
        }
        
        // Обрабатываем v-if после v-for
        if (vIf) {
            processVIfDirective(node, vIf, component);
            node.removeAttribute('v-if');
        }
        
        // Обрабатываем v-model
        const vModel = node.getAttribute('v-model');
        if (vModel) {
            processVModelDirective(node, vModel, component);
            node.removeAttribute('v-model');
        }
        
        // Обрабатываем связывание атрибутов (:attr)
        const attributes = Array.from(node.attributes);
        attributes.forEach(attr => {
            if (attr.name.startsWith(':')) {
                const attrName = attr.name.substring(1);
                const expression = attr.value;
                processBindDirective(node, attrName, expression, component);
                node.removeAttribute(attr.name);
            }
        });
        
        // Обрабатываем события (@event)
        attributes.forEach(attr => {
            if (attr.name.startsWith('@')) {
                const eventName = attr.name.substring(1);
                const methodName = attr.value;
                processEventDirective(node, eventName, methodName, component);
                node.removeAttribute(attr.name);
            }
        });
        
        // Рекурсивно обрабатываем дочерние узлы
        Array.from(node.childNodes).forEach(child => {
            processNode(child, component);
        });
    }
    
    // Обработка текстовых узлов с интерполяцией
    function processTextNode(node) {
        if (!node.textContent || !node.textContent.includes('{{')) return;
        
        // Заменяем интерполяции на JavaScript выражения
        node.textContent = node.textContent.replace(REGEX.INTERPOLATION, (match, expr) => {
            return `\${escapeHtml(${expr.trim()})}`;
        });
    }
    
    // Обработка директивы v-if
    function processVIfDirective(node, expression, component) {
        // Добавляем атрибуты для идентификации условных элементов
        node.setAttribute('data-v-if', '');
        node.setAttribute('data-v-if-exp', expression);
        
        // Формируем условное выражение для шаблона
        const ifTemplate = `\${${expression} ? '' : 'style="display:none"'}`;
        node.setAttribute('v-if-rendered', ifTemplate);
    }
    
    // Обработка директивы v-for
    function processVForDirective(node, expression, component) {
        const regex = /\s*(.+)\s+in\s+(.+)\s*/;
        const match = expression.match(regex);
        
        if (!match) {
            console.error(`Invalid v-for expression: ${expression}`);
            return;
        }
        
        let itemExp = match[1].trim();
        const sourceExp = match[2].trim();
        
        // Проверяем синтаксис (item, index) in items
        let itemName, indexName;
        const iterMatch = itemExp.match(/\(\s*([^,]+)(?:\s*,\s*(.+))?\s*\)/);
        
        if (iterMatch) {
            itemName = iterMatch[1].trim();
            indexName = (iterMatch[2] || 'index').trim();
        } else {
            itemName = itemExp.trim();
            indexName = 'index';
        }
        
        // Клонируем узел для шаблона
        const template = node.cloneNode(true);
        template.removeAttribute('v-for');
        
        // Сохраняем содержимое узла для создания шаблона
        const templateHTML = template.outerHTML;
        
        // Устанавливаем атрибуты для идентификации шаблона v-for
        node.setAttribute('data-v-for', '');
        node.setAttribute('data-v-for-exp', expression);
        node.setAttribute('data-v-for-template', templateHTML
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;'));
        
        // Генерируем код для отрисовки списка
        const forLoopCode = `
            function renderForLoop(array, itemName, indexName, template) {
                if (!Array.isArray(array)) return '';
                return array.map((item, index) => {
                    const context = {};
                    context[itemName] = item;
                    context[indexName] = index;
                    return renderTemplate(template, { ...this, ...context });
                }).join('');
            }
        `;
        
        // Заменяем содержимое узла на динамический шаблон
        node.innerHTML = `\${renderForLoop(${sourceExp}, '${itemName}', '${indexName}', '${templateHTML}')}`;
    }
    
    // Обработка директивы v-model
    function processVModelDirective(node, expression, component) {
        // Определяем тип элемента формы
        const inputType = node.type || (node.tagName === 'SELECT' ? 'select' : 'text');
        const eventType = (inputType === 'checkbox' || inputType === 'radio' || inputType === 'select') ? 'change' : 'input';
        
        // Форматируем выражение для имени метода (заменяем точки на подчеркивания)
        const handlerName = `__update_${expression.replace(/\./g, '_')}`;
        
        // Добавляем атрибуты для привязки
        node.setAttribute('data-atomic-event', '');
        node.setAttribute('data-event-type', eventType);
        node.setAttribute('data-event-handler', handlerName);
        node.setAttribute('data-event-params', JSON.stringify({ prop: expression }));
        
        // Устанавливаем значение для различных типов полей
        if (inputType === 'checkbox') {
            node.setAttribute('checked', `\${${expression} ? 'checked' : ''}`);
        } else if (inputType === 'radio') {
            const radioValue = node.getAttribute('value') || '';
            node.setAttribute('checked', `\${${expression} === '${radioValue}' ? 'checked' : ''}`);
        } else {
            node.setAttribute('value', `\${${expression}}`);
        }
    }
    
    // Обработка директивы связывания (:attr)
    function processBindDirective(node, attrName, expression, component) {
        // Обработка специальных атрибутов
        if (attrName === 'class') {
            // Анализируем выражение для класса
            if (expression.startsWith('{') && expression.endsWith('}')) {
                // Объектный синтаксис { class1: condition1, class2: condition2 }
                const classObj = expression.slice(1, -1).split(',');
                const classParts = classObj.map(part => {
                    const [className, condition] = part.split(':').map(p => p.trim());
                    return `\${${condition} ? '${className}' : ''}`;
                }).join(' ');
                
                node.setAttribute('class', classParts);
            } else {
                // Прямое выражение
                node.setAttribute('class', `\${${expression}}`);
            }
        } else if (['disabled', 'checked', 'selected', 'readonly'].includes(attrName)) {
            // Булевые атрибуты
            node.setAttribute(attrName, `\${${expression} ? '${attrName}' : null}`);
        } else if (attrName === 'style') {
            // Обработка привязки стилей
            if (expression.startsWith('{') && expression.endsWith('}')) {
                // Объектный синтаксис стилей
                const styleCode = `
                    function convertStyleObject(obj) {
                        return Object.entries(obj)
                            .filter(([_, value]) => value != null && value !== '')
                            .map(([key, value]) => {
                                // Конвертируем camelCase в kebab-case
                                const cssKey = key.replace(/([A-Z])/g, '-$1').toLowerCase();
                                return \`\${cssKey}:\${value}\`;
                            })
                            .join(';');
                    }
                `;
                node.setAttribute('style', `\${convertStyleObject(${expression})}`);
            } else {
                // Прямая строка стилей
                node.setAttribute('style', `\${${expression}}`);
            }
        } else {
            // Обычные атрибуты
            node.setAttribute(attrName, `\${${expression}}`);
        }
    }
    
    // Обработка директивы события (@event)
    function processEventDirective(node, eventName, methodName, component) {
        // Проверяем, есть ли аргументы в вызове метода: methodName(arg1, arg2)
        const hasArgs = methodName.includes('(') && methodName.includes(')');
        let actualMethodName = methodName;
        let args = '[]';
        
        if (hasArgs) {
            const match = methodName.match(/([^\(]+)\((.*)\)/);
            if (match) {
                actualMethodName = match[1].trim();
                args = `[${match[2]}]`;
            }
        }
        
        // Добавляем атрибуты для привязки события
        node.setAttribute('data-atomic-event', '');
        node.setAttribute('data-event-type', eventName);
        node.setAttribute('data-event-handler', actualMethodName);
        node.setAttribute('data-event-args', args);
    }
    
    // Применение специальных директив к DOM-узлам после рендеринга
    function applyDirectivesToDOM(component) {
        if (!component || !component.element) return;
        
        // Обработка v-if
        const vIfElements = component.element.querySelectorAll('[data-v-if]');
        vIfElements.forEach(el => {
            const expression = el.getAttribute('data-v-if-exp');
            if (!expression) return;
            
            // Создаем комментарий-якорь
            const commentNode = document.createComment(` v-if: ${expression} `);
            el._vIfAnchor = commentNode;
            
            // Получаем значение выражения
            let value = false;
            try {
                // Используем Function для выполнения выражения в контексте компонента
                const evalFn = new Function('return ' + expression);
                value = evalFn.call(component);
            } catch (e) {
                console.error(`Error evaluating v-if expression: ${expression}`, e);
            }
            
            // Применяем условие
            if (!value) {
                el.parentNode.replaceChild(commentNode, el);
            }
        });
        
        // Обработка v-for
        const vForElements = component.element.querySelectorAll('[data-v-for]');
        vForElements.forEach(el => {
            // В реальной имплементации здесь будет более сложная обработка
        });
        
        // Другие директивы...
    }
    
    return {
        parse,
        processNode,
        processTextNode,
        processVIfDirective,
        processVForDirective,
        processVModelDirective,
        processBindDirective,
        processEventDirective,
        applyDirectivesToDOM
    };
})();
