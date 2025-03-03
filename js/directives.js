const AtomicDirectives = (function() {
    // Хранилище зарегистрированных директив
    const directiveRegistry = new Map();
    
    // Регистрация директивы
    function register(name, handlers) {
        directiveRegistry.set(name, handlers);
    }
    
    // Получение директивы по имени
    function get(name) {
        return directiveRegistry.get(name);
    }
    
    // Список всех директив
    function getAll() {
        return directiveRegistry;
    }
    
    // Применение директивы к элементу
    function apply(element, directive, binding, component) {
        const directiveHandlers = directiveRegistry.get(directive);
        if (!directiveHandlers) {
            console.error(`Directive not registered: ${directive}`);
            return;
        }
        
        if (directiveHandlers.mounted) {
            directiveHandlers.mounted(element, binding, component);
        }
    }
    
    // Обновление директивы на элементе
    function update(element, directive, binding, component, oldBinding) {
        const directiveHandlers = directiveRegistry.get(directive);
        if (!directiveHandlers || !directiveHandlers.updated) return;
        
        directiveHandlers.updated(element, binding, component, oldBinding);
    }
    
    // Очистка директивы при размонтировании
    function unbind(element, directive, binding) {
        const directiveHandlers = directiveRegistry.get(directive);
        if (!directiveHandlers || !directiveHandlers.unmounted) return;
        
        directiveHandlers.unmounted(element, binding);
    }
    
    // Объект привязки директивы
    function createBinding(element, value, modifiers, arg, expression) {
        return {
            value,      // значение директивы
            oldValue: undefined, // предыдущее значение
            arg,        // аргумент, например v-dir:arg
            modifiers,  // модификаторы, например v-dir.mod1.mod2
            expression, // строка выражения
            instance: null // экземпляр компонента
        };
    }
    
    // Обработка директивы v-if
    register('v-if', {
        // При монтировании элемента
        mounted(el, binding) {
            const commentNode = document.createComment(` v-if `);
            el._vIfAnchor = commentNode;
            el._vIfCondition = binding.value;
            
            if (!binding.value) {
                // Если условие ложно, заменяем элемент на комментарий
                if (el.parentNode) {
                    el.parentNode.replaceChild(commentNode, el);
                }
            }
        },
        
        // При обновлении элемента
        updated(el, binding) {
            if (binding.value === el._vIfCondition) return;
            
            el._vIfCondition = binding.value;
            const commentNode = el._vIfAnchor;
            
            if (binding.value) {
                // Условие истинно - вставляем элемент обратно
                if (commentNode.parentNode) {
                    commentNode.parentNode.replaceChild(el, commentNode);
                }
            } else {
                // Условие ложно - заменяем элемент комментарием
                if (el.parentNode) {
                    el.parentNode.replaceChild(commentNode, el);
                }
            }
        },
        
        // При удалении элемента
        unmounted(el) {
            // Очистка
            if (el._vIfAnchor) {
                if (el._vIfAnchor.parentNode) {
                    el._vIfAnchor.parentNode.removeChild(el._vIfAnchor);
                }
                el._vIfAnchor = null;
            }
        }
    });
    
    // Обработка директивы v-show
    register('v-show', {
        mounted(el, binding) {
            el.style.display = binding.value ? '' : 'none';
        },
        
        updated(el, binding) {
            el.style.display = binding.value ? '' : 'none';
        }
    });
    
    // Обработка директивы v-model
    register('v-model', {
        mounted(el, binding, component) {
            const value = binding.value;
            const propPath = binding.expression;
            
            if (!propPath) return;
            
            // Устанавливаем начальное значение в элемент
            updateModelValue(el, value);
            
            // Определяем тип события
            const eventType = getInputEventType(el);
            
            // Привязываем событие изменения
            const eventHandler = function(e) {
                const newValue = getInputValue(el);
                
                // Установка значения по пути в объекте
                setNestedValue(component.state, propPath, newValue);
            };
            
            el._vModelHandler = eventHandler;
            el.addEventListener(eventType, eventHandler);
        },
        
        updated(el, binding) {
            updateModelValue(el, binding.value);
        },
        
        unmounted(el) {
            const eventType = getInputEventType(el);
            if (el._vModelHandler) {
                el.removeEventListener(eventType, el._vModelHandler);
                el._vModelHandler = null;
            }
        }
    });
    
    // Обработка директивы v-for
    register('v-for', {
        // При монтировании контейнера
        mounted(el, binding, component) {
            // Получаем выражение v-for
            const forExpression = binding.expression;
            
            // Разбираем выражение "(item, index) in items"
            const regex = /\s*(?:\(([^,]*),([^)]*)\)|([^,]*?))\s+in\s+(.+)/;
            const matches = forExpression.match(regex);
            
            if (!matches) {
                console.error(`Invalid v-for expression: ${forExpression}`);
                return;
            }
            
            // Определяем переменные для item и index
            let item, index, collection;
            
            if (matches[1] !== undefined) {
                // Форма (item, index) in items
                item = matches[1].trim();
                index = matches[2].trim();
                collection = matches[4].trim();
            } else {
                // Форма item in items
                item = matches[3].trim();
                index = 'index'; // Стандартное имя индекса
                collection = matches[4].trim();
            }
            
            // Сохраняем информацию о v-for в элементе
            el._vForData = {
                item,
                index,
                collection,
                template: el.innerHTML,
                itemEls: new Map() // Отображение key -> DOM элемент
            };
            
            // Получаем данные коллекции
            let items = getNestedValue(component.state, collection) || [];
            
            // Очищаем контейнер
            el.innerHTML = '';
            
            // Создаем элементы для каждого элемента коллекции
            renderList(items, el, component, el._vForData);
        },
        
        // При обновлении данных
        updated(el, binding, component) {
            if (!el._vForData) return;
            
            // Получаем обновленную коллекцию
            const collection = el._vForData.collection;
            let items = getNestedValue(component.state, collection) || [];
            
            // Рендерим обновленный список
            renderList(items, el, component, el._vForData);
        }
    });
    
    // Рендеринг списка элементов для v-for
    function renderList(items, container, component, forData) {
        const { item, index, template, itemEls } = forData;
        const oldKeys = Array.from(itemEls.keys());
        const newKeys = [];
        
        // Отслеживание существующих элементов для удаления
        const existingElements = new Set(oldKeys);
        
        // Функция для рендеринга шаблона элемента
        const renderItem = (itemData, idx) => {
            // Если элементу присвоен key, используем его, иначе индекс
            const key = itemData.key !== undefined ? itemData.key : idx;
            newKeys.push(key);
            
            // Контекст для шаблона элемента
            const itemContext = {
                ...component,
                state: { ...component.state }
            };
            
            // Добавляем item и index в контекст
            itemContext.state[item] = itemData;
            itemContext.state[index] = idx;
            
            // Если элемент с таким ключом уже существует, обновляем его
            if (itemEls.has(key)) {
                existingElements.delete(key);
                
                // Обновляем только данные, без перерендеринга
                // ...
            } else {
                // Создаем новый элемент
                const itemContainer = document.createElement('div');
                
                // Рендерим шаблон с контекстом элемента
                try {
                    const rendered = AtomicRenderer.renderTemplate(template, itemContext);
                    itemContainer.innerHTML = rendered;
                    
                    // Добавляем элемент в DOM
                    container.appendChild(itemContainer.firstElementChild);
                    
                    // Сохраняем ссылку на элемент
                    itemEls.set(key, itemContainer.firstElementChild);
                } catch (e) {
                    console.error('Error rendering v-for item:', e);
                }
            }
        };
        
        // Рендерим каждый элемент коллекции
        items.forEach((itemData, idx) => {
            renderItem(itemData, idx);
        });
        
        // Удаляем элементы, которых больше нет в коллекции
        existingElements.forEach(key => {
            const el = itemEls.get(key);
            if (el && el.parentNode) {
                el.parentNode.removeChild(el);
            }
            itemEls.delete(key);
        });
    }
    
    // Вспомогательные функции
    
    // Установка вложенного свойства
    function setNestedValue(obj, path, value) {
        const parts = path.split('.');
        let current = obj;
        
        for (let i = 0; i < parts.length - 1; i++) {
            if (current[parts[i]] === undefined) {
                current[parts[i]] = {};
            }
            current = current[parts[i]];
        }
        
        current[parts[parts.length - 1]] = value;
    }
    
    // Получение вложенного свойства
    function getNestedValue(obj, path) {
        const parts = path.split('.');
        let current = obj;
        
        for (let i = 0; i < parts.length; i++) {
            if (current === undefined || current === null) {
                return undefined;
            }
            current = current[parts[i]];
        }
        
        return current;
    }
    
    // Получение значения из элемента формы
    function getInputValue(el) {
        if (el.type === 'checkbox') {
            return el.checked;
        } else if (el.type === 'radio') {
            return el.checked ? el.value : null;
        } else if (el.type === 'number' || el.type === 'range') {
            return el.valueAsNumber;
        } else {
            return el.value;
        }
    }
    
    // Установка значения в элемент формы
    function updateModelValue(el, value) {
        if (el.type === 'checkbox') {
            el.checked = !!value;
        } else if (el.type === 'radio') {
            el.checked = el.value === value;
        } else if (value !== undefined && value !== null) {
            el.value = value;
        }
    }
    
    // Определение типа события для разных элементов формы
    function getInputEventType(el) {
        if (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'radio') {
            return 'change';
        } else {
            return 'input';
        }
    }
    
    return {
        register,
        get,
        getAll,
        apply,
        update,
        unbind,
        createBinding
    };
})();
