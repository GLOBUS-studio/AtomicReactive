const AtomicRenderer = (function() {
    // Кэш шаблонных функций
    const templateCache = new Map();
    
    // Создание функции шаблона из строки
    function createTemplateFunction(templateString) {
        if (templateCache.has(templateString)) {
            return templateCache.get(templateString);
        }
        
        // Предварительная обработка директив
        let processedTemplate = preprocessDirectives(templateString);
        
        // Создаем функцию из строки шаблона
        try {
            const functionBody = `
                const result = [];
                with(this) {
                    result.push(\`${processedTemplate}\`);
                }
                return result.join('');
            `;
            
            const templateFunction = new Function(functionBody);
            templateCache.set(templateString, templateFunction);
            return templateFunction;
        } catch (error) {
            console.error('Error creating template function:', error);
            return () => '';
        }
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
                    return "${(function() { try { return escapeHtml(" + expr + ") || ''; } catch(e) { console.error('Error in expression: " + 
                        expr.replace(/"/g, '\\"') + "', e); return ''; } })()}";
                })
                
                // Обработка v-if с улучшенной надежностью
                .replace(/v-if="(.*?)"/g, (_, condition) => {
                    return "${(function() { try { return (" + condition + ") ? '' : 'style=\"display:none\"'; } " +
                        "catch(e) { console.error('Error in v-if condition: " + 
                        condition.replace(/"/g, '\\"') + "', e); return ''; } })()}";
                })
                
                // Заменяем :class на динамические классы с обработкой ошибок
                .replace(/:class="{(.*?)}"/g, (_, classObj) => {
                    try {
                        const classes = classObj.split(',').map(pair => {
                            if (!pair.includes(':')) {
                                console.warn('Invalid class binding:', pair);
                                return '';
                            }
                            const [className, condition] = pair.split(':').map(p => p.trim());
                            return `\${(function() { try { return (${condition}) ? '${className}' : ''; } catch(e) { console.error('Error in class binding: ${className}', e); return ''; } })()}`;
                        }).join(' ');
                        return `class="\${${classes}}"`;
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
                        // Обычные атрибуты
                        return `${attrName}="\${(function() { try { return (${expr}); } catch(e) { console.error('Error in attribute binding: ${attrName}', e); return ''; } })()}"`;
                    }
                })
                
                // Добавляем обработку v-model для двусторонней привязки
                .replace(/v-model="state\.(.*?)"/g, (_, prop) => {
                    return `value="\${state.${prop} || ''}" data-atomic-event data-event-type="input" data-event-handler="__update_${prop}" data-event-params='{"prop":"${prop}"}'`;
                })
                
                // Обработка директивы @event для более короткой записи обработчиков
                .replace(/@([a-zA-Z-]+)="(.*?)"/g, (_, eventName, methodExpr) => {
                    // Проверяем, содержит ли выражение вызов функции с параметрами
                    const hasParams = methodExpr.includes('(') && methodExpr.includes(')');
                    let methodName, paramsString;
                    
                    if (hasParams) {
                        // Извлекаем имя метода и параметры
                        const matches = methodExpr.match(/([^(]+)\((.*)\)/);
                        if (matches) {
                            methodName = matches[1].trim();
                            paramsString = matches[2].trim();
                            // Создаем JSON для параметров
                            const eventParams = `'{"params":[${paramsString}]}'`;
                            return `data-atomic-event data-event-type="${eventName}" data-event-handler="${methodName}" data-event-params=${eventParams}`;
                        }
                    }
                    
                    // Простой случай без параметров
                    return `data-atomic-event data-event-type="${eventName}" data-event-handler="${methodExpr}"`;
                });
            
            // Примитивная обработка v-for с улучшенной защитой
            // Ищем все v-for директивы: <tag v-for="item in items">
            const vForPattern = /<([a-z][a-z0-9]*)[^>]*v-for="([^"]*)"[^>]*>([\s\S]*?)<\/\1>/g;
            processed = processed.replace(vForPattern, (match, tag, expression, content) => {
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
                    
                    // Генерируем JavaScript код для создания списка элементов с защитой от ошибок
                    return `\${(function() { try { 
                        const _items = ${items};
                        if (!_items) return '';
                        if (Array.isArray(_items)) {
                            return _items.map((${item}, ${index}) => \`${content}\`).join('');
                        } else if (typeof _items === 'object') {
                            // Поддержка объектов в v-for
                            return Object.entries(_items).map(([${index}, ${item}]) => \`${content}\`).join('');
                        }
                        return '';
                    } catch(e) { 
                        console.error('Error processing v-for: ${expression}', e); 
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
            })()}`;
            
            return processed;
        } catch (error) {
            console.error('Error preprocessing directives:', error);
            // В случае ошибки возвращаем исходный шаблон с защитой от XSS
            return template.replace(/{{\s*(.*?)\s*}}/g, '');
        }
    }
    
    // Рендеринг шаблона с данными
    function renderTemplate(templateString, data) {
        const templateFn = createTemplateFunction(templateString);
        try {
            // Добавляем доступ к вычисляемым свойствам
            const renderContext = {
                ...data,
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
            
            // Добавление обработчиков для v-model
            if (data.state && data.methods) {
                for (const key in data.state) {
                    renderContext.methods = renderContext.methods || {};
                    renderContext.methods[`__update_${key}`] = function(params, event) {
                        this.state[params.prop] = event.target.value;
                    }.bind(renderContext);
                }
            }
            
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
            context[key] = component.state[key];
        });
        
        // Рендерим шаблон с текущим состоянием и пропсами
        const renderedHTML = renderTemplate(template, context);
        
        // Создаем виртуальные узлы, если доступен AtomicVDom
        if (typeof AtomicVDom !== 'undefined') {
            const oldVNode = component._vNode;
            const newVNode = AtomicVDom.createVNode(renderedHTML);
            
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
