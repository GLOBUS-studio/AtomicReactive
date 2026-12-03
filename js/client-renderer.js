const AtomicRenderer = (function() {
    // Кэш шаблонных функций
    const templateCache = new Map();
    
    // Имена, которые нельзя объявлять через const
    const RESERVED_WORDS = new Set([
        'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger',
        'default', 'delete', 'do', 'else', 'export', 'extends', 'finally',
        'for', 'function', 'if', 'import', 'in', 'instanceof', 'let', 'new',
        'return', 'super', 'switch', 'this', 'throw', 'try', 'typeof', 'var',
        'void', 'while', 'with', 'yield', 'enum', 'await', 'implements',
        'package', 'protected', 'static', 'interface', 'private', 'public',
        '__proto__', 'constructor', 'prototype', 'arguments', 'eval'
    ]);
    
    // Создание функции шаблона из строки
    function createTemplateFunction(templateString, scopeKeys = []) {
        const validKeys = scopeKeys.filter(key => 
            /^[A-Za-z_$][\w$]*$/.test(key) && !RESERVED_WORDS.has(key)
        );
        const cacheKey = templateString + '\u0000' + validKeys.join(',');
        
        if (templateCache.has(cacheKey)) {
            return templateCache.get(cacheKey);
        }
        
        // Предварительная обработка директив
        let processedTemplate = preprocessDirectives(templateString);
        
        // Создаем функцию из строки шаблона
        try {
            // with(this) запрещен в strict/CSP-окружениях, поэтому явно
            // объявляем доступные имена из контекста рендера.
            const declarations = validKeys
                .map(key => `const ${key} = this[${JSON.stringify(key)}];`)
                .join('\n');
            const functionBody = `
                ${declarations}
                return \`${processedTemplate}\`;
            `;
            
            const templateFunction = new Function(functionBody);
            templateCache.set(cacheKey, templateFunction);
            return templateFunction;
        } catch (error) {
            console.error('Error creating template function:', error);
            return () => '';
        }
    }
    
    // Простые литералы в аргументах события: navigate('/'), toggle(1, true)
    function parseEventArgs(source) {
        if (!source || !source.trim()) return [];
        
        return source.split(',').map(part => {
            const value = part.trim();
            if ((value.startsWith("'") && value.endsWith("'")) ||
                (value.startsWith('"') && value.endsWith('"'))) {
                return value.slice(1, -1);
            }
            if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
            if (value === 'true') return true;
            if (value === 'false') return false;
            if (value === 'null') return null;
            if (value === 'undefined') return undefined;
            return value;
        });
    }
    
    // Предварительная обработка директив в шаблоне с улучшенной обработкой ошибок
    function preprocessDirectives(template) {
        // Проверка на некорректный ввод
        if (!template || typeof template !== 'string') {
            console.error('Invalid template:', template);
            return '';
        }
        
        try {
            // Замена директив на валидный JavaScript
            let processed = template
                // Обработка {{выражений}} с защитой от ошибок
                .replace(/{{\s*(.*?)\s*}}/g, (_, expr) => {
                    // Защита от XSS и обработка ошибок в выражениях
                    const errorLabel = JSON.stringify('Error in expression: ' + expr);
                    return "${(function() { try { return escapeHtml(" + expr + ") || ''; } catch(e) { console.error(" +
                        errorLabel + ", e); return ''; } })()}";
                })
                
                // Обработка v-if с улучшенной надежностью
                .replace(/v-if="(.*?)"/g, (_, condition) => {
                    const errorLabel = JSON.stringify('Error in v-if condition: ' + condition);
                    return "${(function() { try { return (" + condition + ") ? '' : 'style=\"display:none\"'; } " +
                        "catch(e) { console.error(" + errorLabel + ", e); return ''; } })()}";
                })
                
                // Заменяем :class на динамические классы с обработкой ошибок
                .replace(/:class="{(.*?)}"/g, (_, classObj) => {
                    try {
                        const classes = classObj.split(',').map(pair => {
                            if (!pair.includes(':')) {
                                console.warn('Invalid class binding:', pair);
                                return '';
                            }
                            const [rawClassName, condition] = pair.split(':').map(p => p.trim());
                            const className = rawClassName.replace(/^['"]|['"]$/g, '');
                            const errorLabel = JSON.stringify('Error in class binding: ' + className);
                            return `\${(function() { try { return (${condition}) ? '${className}' : ''; } catch(e) { console.error(${errorLabel}, e); return ''; } })()}`;
                        }).join(' ');
                        return `class="${classes}"`;
                    } catch (e) {
                        console.error('Error processing class directive:', e);
                        return 'class=""';
                    }
                })
                
                // Замена :checked и других булевых атрибутов с обработкой ошибок
                .replace(/:([a-zA-Z-]+)="(.*?)"/g, (_, attrName, expr) => {
                    // Булевые атрибуты обрабатываем по-особому
                    if (['checked', 'disabled', 'required', 'readonly', 'selected', 'multiple'].includes(attrName)) {
                        return `\${(function() { try { return (${expr}) ? '${attrName}' : ''; } catch(e) { console.error('Error in attribute binding: ${attrName}', e); return ''; } })()}`;
                    } else {
                        // Обычные атрибуты: значение экранируется, иначе
                        // пользовательские данные ломают HTML/атрибут.
                        return `${attrName}="\${(function() { try { return escapeHtml(${expr}); } catch(e) { console.error('Error in attribute binding: ${attrName}', e); return ''; } })()}"`;
                    }
                })
                
                // Добавляем обработку v-model для двусторонней привязки
                .replace(/v-model="state\.(.*?)"/g, (_, prop) => {
                    return `value="\${escapeHtml(state.${prop} || '')}" data-atomic-event data-event-type="input" data-event-handler="__atomic_update" data-event-params='{"prop":"${prop}"}'`;
                })
                
                // Обработка директивы @event, включая модификаторы .prevent/.stop
                .replace(/@([a-zA-Z-]+)((?:\.[a-zA-Z-]+)*)="(.*?)"/g, (_, eventName, modifiers, methodExpr) => {
                    const hasParams = methodExpr.includes('(') && methodExpr.includes(')');
                    let methodName = methodExpr.trim();
                    let args = [];
                    let paramsString = '';
                    
                    if (hasParams) {
                        const matches = methodExpr.match(/([^(]+)\((.*)\)/);
                        if (matches) {
                            methodName = matches[1].trim();
                            paramsString = matches[2].trim();
                            args = parseEventArgs(paramsString);
                        }
                    }
                    
                    const modifierAttr = modifiers
                        ? ` data-event-modifiers="${modifiers.replace(/\./g, ',').replace(/^,/, '')}"`
                        : '';
                    
                    // Литералы кладем в JSON сразу. Выражения с переменными
                    // (todo.id) вычисляются при рендере элемента списка.
                    const simpleArgs = paramsString && paramsString.split(',').every(part =>
                        /^\s*(?:'[^']*'|"[^"]*"|-?\d+(?:\.\d+)?|true|false|null|undefined)\s*$/.test(part)
                    );
                    let argsAttr = '';
                    if (args.length && simpleArgs) {
                        argsAttr = ` data-event-args='${JSON.stringify(args).replace(/'/g, '&#39;')}'`;
                    } else if (paramsString) {
                        argsAttr = ` data-event-args-expr="${paramsString.replace(/"/g, '&quot;')}"`;
                    }
                    
                    return `data-atomic-event data-event-type="${eventName}" data-event-handler="${methodName}"${modifierAttr}${argsAttr}`;
                });
            
            // Примитивная обработка v-for с улучшенной защитой
            // Ищем все v-for директивы: <tag v-for="item in items">
            const vForPattern = /<([a-z][a-z0-9]*)([^>]*?)\s*v-for="([^"]*)"([^>]*)>([\s\S]*?)<\/\1>/g;
            processed = processed.replace(vForPattern, (match, tag, beforeAttrs, expression, afterAttrs, content) => {
                try {
                    // Разбираем выражение v-for="item in items" или v-for="(item, index) in items"
                    let item, items, index;
                    
                    // Исправлено: удалено лишнее экранирование в регулярных выражениях
                    if (expression.includes('(')) {
                        // Форма (item, index) in items
                        const matches = expression.match(/\(\s*([^,)]+)(?:\s*,\s*([^)]+))?\s*\)\s+in\s+(.+)/);
                        if (matches) {
                            item = matches[1].trim();
                            index = matches[2] ? matches[2].trim() : 'index';
                            items = matches[3].trim();
                        }
                    } else {
                        // Форма item in items
                        const matches = expression.match(/([^\s]+)\s+in\s+(.+)/);
                        if (matches) {
                            item = matches[1].trim();
                            index = 'index';
                            items = matches[2].trim();
                        }
                    }
                    
                    if (!item || !items) {
                        console.error('Invalid v-for expression:', expression);
                        return match; // Возвращаем исходный HTML если не смогли разобрать выражение
                    }
                    
                    // Сохраняем остальные атрибуты элемента (class, data-* и т.д.)
                    const attrs = (beforeAttrs + ' ' + afterAttrs)
                        .replace(/\s+/g, ' ')
                        .trim();
                    const attrsCode = attrs ? ` ${attrs}` : '';
                    const forError = JSON.stringify('Error processing v-for: ' + expression);
                    
                    // Генерируем JavaScript код для создания списка элементов с защитой от ошибок
                    return `\${(function() { try { 
                        const _items = ${items};
                        if (!_items) return '';
                        const _render = (${item}, ${index}) => {
                            let _html = \`<${tag}${attrsCode}>${content}</${tag}>\`;
                            if (_html.indexOf('data-event-args-expr=') !== -1) {
                                _html = _html.replace(/data-event-args-expr="([^"]*)"/g, function(_, _expr) {
                                    try {
                                        const _fn = new Function('${item}', '${index}', 'state', 'props', 'return [' + _expr + '];');
                                        const _args = _fn(${item}, ${index}, state, props);
                                        return "data-event-args='" + JSON.stringify(_args).replace(/'/g, '&#39;') + "'";
                                    } catch (_e) { return ''; }
                                });
                            }
                            return _html;
                        };
                        if (Array.isArray(_items)) {
                            return _items.map(_render).join('');
                        } else if (typeof _items === 'object') {
                            // Поддержка объектов в v-for
                            return Object.entries(_items).map(([${index}, ${item}]) => _render(${item}, ${index})).join('');
                        }
                        return '';
                    } catch(e) { 
                        console.error(${forError}, e); 
                        return ''; 
                    } })()}`;
                } catch (e) {
                    console.error('Error parsing v-for directive:', e);
                    return match; // Возвращаем исходный HTML при ошибке
                }
            });
            
            // Добавляем функцию escapeHtml и другие вспомогательные функции
            processed = `\${(function(){
                function escapeHtml(unsafe) {
                    if (unsafe === null || unsafe === undefined) return '';
                    return String(unsafe)
                        .replace(/&/g, "&amp;")
                        .replace(/</g, "&lt;")
                        .replace(/>/g, "&gt;")
                        .replace(/"/g, "&quot;")
                        .replace(/'/g, "&#039;");
                }
                return \`${processed}\`;
            }).call(this)}`;
            
            return processed;
        } catch (error) {
            console.error('Error preprocessing directives:', error);
            // В случае ошибки возвращаем исходный шаблон с защитой от XSS
            return template.replace(/{{\s*(.*?)\s*}}/g, '');
        }
    }
    
    // Рендеринг шаблона с данными
    function renderTemplate(templateString, data) {
        try {
            // Добавляем доступ к вычисляемым свойствам
            const renderContext = {
                ...data,
                methods: { ...(data.methods || {}) },
                // Метод для обработки вычисляемых свойств
                get: function(propName) {
                    // Проверяем, является ли свойство геттером
                    const prop = this.methods && this.methods[propName];
                    if (prop && typeof prop === 'function' && prop.name === 'get') {
                        return prop.call(this);
                    }
                    // Иначе возвращаем значение из состояния
                    return this.state[propName];
                }
            };
            renderContext.get = renderContext.get.bind(renderContext);
            
            // Добавление обработчиков для v-model
            if (data.state) {
                for (const key in data.state) {
                    renderContext.methods[`__update_${key}`] = function(params, event) {
                        if (event && event.target) {
                            this.state[params.prop || key] = event.target.type === 'checkbox'
                                ? event.target.checked
                                : event.target.value;
                        }
                    }.bind(renderContext);
                }
            }
            
            const templateFn = createTemplateFunction(
                templateString, 
                Object.keys(renderContext)
            );
            return templateFn.call(renderContext);
        } catch (error) {
            console.error('Error rendering template:', error, templateString);
            return '';
        }
    }
    
    // Рендеринг компонента в DOM
    function renderComponent(component) {
        if (!component) {
            console.error('Cannot render undefined component');
            return '';
        }
        
        // Получаем шаблон компонента
        const template = component.template;
        if (!template) {
            console.error('Component has no template:', component.id);
            return '';
        }
        
        // Создаем контекст для шаблона с методами для вычисляемых свойств
        const context = {
            ...component.props,
            state: component.state,
            methods: component.methods,
            props: component.props
        };
        
        // Добавляем прямой доступ к свойствам state для шаблона
        Object.keys(component.state || {}).forEach(key => {
            if (!['state', 'props', 'methods', 'get'].includes(key)) {
                context[key] = component.state[key];
            }
        });
        
        // Методы тоже доступны по короткому имени: formatDate(...)
        Object.keys(component.methods || {}).forEach(key => {
            if (!(key in context) && !key.startsWith('__update_')) {
                context[key] = component.methods[key];
            }
        });
        
        // Рендерим шаблон с текущим состоянием и пропсами
        const renderedHTML = renderTemplate(template, context);
        
        // Создаем виртуальные узлы, если доступен AtomicVDom
        if (typeof AtomicVDom !== 'undefined') {
            const oldVNode = component._vNode;
            const newVNode = AtomicVDom.createVNode(renderedHTML);
            
            if (!newVNode) {
                if (component.element) component.element.innerHTML = '';
                component._vNode = null;
                return '';
            }
            
            // Сохраняем новый виртуальный узел
            component._vNode = newVNode;
            
            // Если компонент уже находится в DOM
            if (component.element) {
                if (oldVNode) {
                    // Обновляем существующий DOM с минимальными изменениями
                    AtomicVDom.updateDOM(component.element.parentNode, oldVNode, newVNode);
                } else {
                    // Первичное создание DOM
                    const element = AtomicVDom.createDOMElement(newVNode);
                    if (element.nodeType === 1) {
                        if (!element.id) element.id = component.id;
                        element.setAttribute('data-atomic-component', '');
                    }
                    if (component.element.parentNode) {
                        component.element.parentNode.replaceChild(element, component.element);
                    }
                    component.element = element;
                }
            }
        } else {
            // Простая стратегия обновления, если AtomicVDom недоступен
            if (component.element) {
                component.element.innerHTML = renderedHTML;
            }
        }
        
        // Привязываем события для обновленного DOM
        setTimeout(() => {
            if (typeof AtomicReact !== 'undefined' && AtomicReact.bindEvents) {
                AtomicReact.bindEvents(component.id);
            }
        }, 0);
        
        // Вызываем хук жизненного цикла после рендеринга
        if (component.lifecycle && component.lifecycle.afterRender) {
            component.lifecycle.afterRender.call(component);
        }
        
        return renderedHTML;
    }
    
    return {
        renderComponent,
        renderTemplate,
        createTemplateFunction,
        preprocessDirectives
    };
})();
