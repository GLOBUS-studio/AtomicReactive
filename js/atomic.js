const AtomicReact = (function() {
    // Глобальное хранилище компонентов (исправлено: используем локальную переменную вместо this)
    const components = {};
    let _store = null;
    let _router = null;
    
    // Основной класс компонента
    class Component {
        constructor(id, template, initialState = {}, methods = {}, props = {}, lifecycleHooks = {}) {
            this.id = id;
            this.template = template;
            this.state = initialState;
            this.methods = methods;
            this.props = props;
            this.element = null;
            this._vNode = null;
             
            // Инициализация жизненного цикла (с проверкой наличия модуля)
            this.lifecycle = typeof AtomicLifecycle !== 'undefined' 
                ? AtomicLifecycle.createLifecycle(lifecycleHooks)
                : lifecycleHooks || {};
            
            // Привязка методов к контексту компонента
            for (let method in methods) {
                if (typeof methods[method] === 'function') {
                    this.methods[method] = methods[method].bind(this);
                }
            }
            
            // Инициализация компонента (настройка реактивности)
            if (typeof AtomicLifecycle !== 'undefined') {
                AtomicLifecycle.initComponent(this);
            } else {
                // Простая реактивность, если AtomicLifecycle недоступен
                this._makeSimpleReactive();
            }
        }
        
        // Простая реактивность без зависимости от AtomicLifecycle
        _makeSimpleReactive() {
            const component = this;
            this.state = new Proxy(this.state || {}, {
                set(target, property, value) {
                    if (target[property] === value) return true;
                    
                    target[property] = value;
                    
                    // Автоматический рендеринг при изменении состояния
                    setTimeout(() => {
                        component.render();
                    }, 0);
                    
                    return true;
                }
            });
        }
        
        // Рендеринг компонента на клиенте
        render() {
            // Вызываем хук перед рендерингом
            if (this.lifecycle.beforeRender) {
                this.lifecycle.beforeRender.call(this);
            }
            
            // Используем клиентский рендерер, если доступен
            if (typeof AtomicRenderer !== 'undefined') {
                AtomicRenderer.renderComponent(this);
            } else {
                // Простой рендеринг, если AtomicRenderer недоступен
                if (this.element && this.template) {
                    this.element.innerHTML = this._simpleRender();
                }
            }
            
            return this;
        }
        
        // Простой рендеринг шаблона без зависимости от AtomicRenderer
        _simpleRender() {
            // Замена базовых выражений в шаблоне
            return this.template.replace(/\{\{\s*(.*?)\s*\}\}/g, (match, expr) => {
                try {
                    // Создаем контекст с данными из состояния и пропсов
                    const context = { ...this.props, state: this.state };
                    
                    // Вычисляем выражение в контексте компонента
                    const fn = new Function('state', 'props', `return ${expr}`);
                    const result = fn.call(this, this.state, this.props);
                    
                    if (result === undefined || result === null) return '';
                    return String(result)
                        .replace(/&/g, '&amp;')
                        .replace(/</g, '&lt;')
                        .replace(/>/g, '&gt;')
                        .replace(/"/g, '&quot;')
                        .replace(/'/g, '&#039;');
                } catch (e) {
                    console.error('Error rendering template:', e);
                    return '';
                }
            });
        }
        
        // Монтирование компонента в DOM
        mount(targetSelector) {
            const target = typeof targetSelector === 'string' 
                ? document.querySelector(targetSelector)
                : targetSelector;
                
            if (!target) {
                console.error(`[AtomicReact] Target element not found: ${targetSelector}`);
                return this;
            }
            
            // Получить или создать DOM-элемент контейнера компонента
            if (!this.element) {
                this.element = document.createElement('div');
                this.element.id = this.id;
                this.element.setAttribute('data-atomic-component', '');
            }
            
            target.appendChild(this.element);
            
            // Выполним хук beforeMount
            if (this.lifecycle.beforeMount) {
                this.lifecycle.beforeMount.call(this);
            }
            
            // Рендеринг компонента
            this.render();
            
            // Вызываем хук после монтирования
            if (this.lifecycle.mounted) {
                this.lifecycle.mounted.call(this);
            }
            
            return this;
        }
        
        // Обновление состояния компонента
        setState(newState) {
            if (this.lifecycle.beforeUpdate) {
                this.lifecycle.beforeUpdate.call(this);
            }
            
            Object.assign(this.state, newState);
            this.render();
            
            if (this.lifecycle.updated) {
                this.lifecycle.updated.call(this);
            }
            
            return this;
        }
        
        // Уничтожение компонента
        destroy() {
            // Если доступен AtomicLifecycle, используем его
            if (typeof AtomicLifecycle !== 'undefined') {
                return AtomicLifecycle.destroyComponent(this);
            }
            
            // Иначе вызываем хук и удаляем элемент из DOM
            if (this.lifecycle.beforeDestroy) {
                this.lifecycle.beforeDestroy.call(this);
            }
            if (this.element && this.element.parentNode) {
                this.element.parentNode.removeChild(this.element);
            }
            
            this.element = null;
            this._vNode = null;
            
            // Удаляем компонент из хранилища
            delete components[this.id];
            
            // Вызываем хук уничтожения
            if (this.lifecycle.destroyed) {
                this.lifecycle.destroyed.call(this);
            }
            
            return null;
        }
        
        // Подключение к хранилищу
        connectToStore(mapStateToProps, mapActionsToProps) {
            if (!_store) {
                console.error('[AtomicReact] No store available. Use AtomicReact.setStore() first.');
                return this;
            }
            
            // Используем AtomicStore, если доступен
            if (typeof AtomicStore !== 'undefined') {
                return AtomicStore.connectStore(this, _store, mapStateToProps, mapActionsToProps);
            }
            
            // Простая реализация, если AtomicStore недоступен
            const updateFromStore = () => {
                if (mapStateToProps) {
                    const mappedState = mapStateToProps(_store.getState());
                    Object.assign(this.state, mappedState);
                }
            };
            
            // Добавляем действия в методы компонента
            if (mapActionsToProps) {
                const mappedActions = mapActionsToProps(_store);
                Object.assign(this.methods, mappedActions);
            }
            
            // Обновляем при изменении хранилища
            const unsubscribe = _store.subscribe(updateFromStore);
            
            // Инициализируем с текущим состоянием
            updateFromStore();
            
            // При уничтожении компонента отписываемся от хранилища
            const originalBeforeDestroy = this.lifecycle.beforeDestroy;
            this.lifecycle.beforeDestroy = function() {
                unsubscribe();
                if (originalBeforeDestroy) {
                    originalBeforeDestroy.call(this);
                }
            };
            
            return this;
        }
    }
    
    // API фреймворка
    return {
        Component: Component,
        components: components, // Экспортируем components
        
        // Создание нового компонента (для совместимости с PHP API)
        createComponent(id, initialState = {}, methods = {}) {
            // Для совместимости со старой версией
            if (typeof arguments[1] === 'string') {
                // Новый синтаксис с шаблоном
                const template = arguments[1];
                initialState = arguments[2] || {};
                methods = arguments[3] || {};
                const lifecycleHooks = arguments[4] || {};
                
                const component = new Component(id, template, initialState, methods, {}, lifecycleHooks);
                components[id] = component;
                return component;
            } else {
                // Обратная совместимость со старым API
                // Получаем элемент из DOM
                const element = document.getElementById(id);
                if (!element) {
                    console.error(`[AtomicReact] Element with id ${id} not found.`);
                    return null;
                }
                
                // Создаем компонент с шаблоном из innerHTML
                const component = new Component(id, element.innerHTML, initialState, methods);
                component.element = element;
                components[id] = component;
                
                // Настраиваем виртуальный DOM, если доступен
                if (typeof AtomicVDom !== 'undefined') {
                    component._vNode = AtomicVDom.domToVNode(element);
                }
                
                // Привязываем события
                this.bindEvents(id);
                
                return component;
            }
        },
        
        // Определение компонента (новый API)
        defineComponent(options) {
            const id = options.id || ('component_' + Date.now());
            const template = options.template || '';
            const initialState = typeof options.data === 'function' ? options.data() : (options.data || {});
            const methods = options.methods || {};
            const props = options.props || {};
            const lifecycle = options.lifecycle || {};
            
            const component = new Component(id, template, initialState, methods, props, lifecycle);
            components[id] = component;
            return component;
        },
        
        // Получение существующего компонента
        getComponent(id) {
            return components[id] || null;
        },
        
        // Получение всех компонентов
        getComponents() {
            return components;
        },
        
        // Монтирование компонента в DOM
        mount(componentOrId, target) {
            const component = typeof componentOrId === 'string' ? this.getComponent(componentOrId) : componentOrId;
            if (!component) {
                console.error(`[AtomicReact] Component not found: ${componentOrId}`);
                return null;
            }
            
            return component.mount(target);
        },
        
        // Установка централизованного хранилища состояния
        setStore(store) {
            _store = store;
            return this;
        },
        
        // Получение централизованного хранилища состояния
        getStore() {
            return _store;
        },
        
        // Создание хранилища состояния
        createStore(options) {
            if (typeof AtomicStore !== 'undefined') {
                const store = AtomicStore.createStore(options);
                this.setStore(store);
                return store;
            } else {
                console.error('[AtomicReact] AtomicStore module is not loaded');
                return null;
            }
        },
        
        // Установка роутера
        setRouter(router) {
            _router = router;
            return this;
        },
        
        // Получение экземпляра роутера
        getRouter() {
            return _router;
        },
        
        // Создание роутера
        createRouter(options) {
            if (typeof AtomicRouter !== 'undefined') {
                const router = AtomicRouter.createRouter(options);
                this.setRouter(router);
                return router;
            } else {
                console.error('[AtomicReact] AtomicRouter module is not loaded');
                return null;
            }
        },
        
        // Обновление компонента с новым состоянием
        updateComponent(id, newState = {}) {
            const component = this.getComponent(id);
            if (!component) return;
            
            return component.setState(newState);
        },
        
        // Обновление DOM на основе виртуального DOM
        updateComponentHTML(id, html) {
            const component = this.getComponent(id);
            if (!component) return;
            
            // Проверяем наличие модуля VDom
            if (typeof AtomicVDom !== 'undefined') {
                const oldVNode = component._vNode;
                const newVNode = AtomicVDom.createVNode(html);
                
                if (!newVNode) {
                    if (component.element) component.element.innerHTML = '';
                    component._vNode = null;
                    return;
                }
                
                // Обновляем DOM с минимальными изменениями
                if (component.element && oldVNode) {
                    AtomicVDom.updateDOM(component.element.parentNode, oldVNode, newVNode);
                    component._vNode = newVNode;
                    this.bindEvents(id);
                }
            } else {
                // Простой fallback
                if (component.element) {
                    component.element.innerHTML = html;
                    this.bindEvents(id);
                }
            }
        },
        
        // Отправка запроса на сервер с поддержкой CSRF-токенов и пакетных запросов
        sendToServer(componentId, action, params) {
            // Получаем CSRF-токен из мета-тега или скрытого поля
            const csrfToken = this.getCsrfToken();
            
            // Формируем данные запроса
            const requestData = {
                id: componentId,
                action: action,
                params: params
            };
            
            // Добавляем CSRF-токен, если он доступен
            if (csrfToken) {
                requestData.csrf_token = csrfToken;
            }
            
            // Определяем URL обработчика запросов
            const config = (typeof window !== 'undefined' && window.AtomicReactConfig) || {};
            const handlerUrl = config.handlerUrl || 'atomic_handler.php';
            
            // Отправляем запрос
            return fetch(handlerUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-Token': csrfToken || ''  // Добавляем токен в заголовок
                },
                body: JSON.stringify(requestData)
            }).then(response => {
                if (!response.ok) {
                    throw new Error('Network response was not ok: ' + response.status);
                }
                return response.json();
            }).catch(error => {
                console.error('Error sending request to server:', error);
                throw error;
            });
        },
        
        // Отправка пакетного запроса на сервер
        sendBatchToServer(requests) {
            // Получаем CSRF-токен
            const csrfToken = this.getCsrfToken();
            
            // Формируем данные пакетного запроса
            const batchData = {
                batch: requests
            };
            
            // Добавляем CSRF-токен, если он доступен
            if (csrfToken) {
                batchData.csrf_token = csrfToken;
            }
            
            // Определяем URL обработчика пакетных запросов
            const config = (typeof window !== 'undefined' && window.AtomicReactConfig) || {};
            const handlerUrl = config.batchHandlerUrl || 'batch_handler.php';
            
            // Отправляем запрос
            return fetch(handlerUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-Token': csrfToken || ''
                },
                body: JSON.stringify(batchData)
            }).then(response => {
                if (!response.ok) {
                    throw new Error('Network response was not ok: ' + response.status);
                }
                return response.json();
            }).catch(error => {
                console.error('Error sending batch request to server:', error);
                throw error;
            });
        },
        
        // Получение CSRF-токена
        getCsrfToken() {
            // Пытаемся получить из мета-тега
            const metaToken = document.querySelector('meta[name="csrf-token"]');
            if (metaToken) {
                return metaToken.getAttribute('content');
            }
            
            // Пытаемся получить из скрытого поля
            const inputToken = document.querySelector('input[name="csrf_token"]');
            if (inputToken) {
                return inputToken.value;
            }
            
            // Возвращаем null, если токен не найден
            return null;
        },
        
        // Привязка событий к DOM элементам.
        // Обработчики вешаются на существующие узлы: cloneNode() ломал ссылки VDOM.
        bindEvents(id) {
            const component = this.getComponent(id);
            if (!component || !component.element || 
                typeof component.element.querySelectorAll !== 'function') return;
            
            const bind = (element, eventType, methodName, args, modifiers = [], argsExpression = '') => {
                if (!methodName) return;
                if (!element._atomicEvents) {
                    element._atomicEvents = {};
                }
                
                // Снимаем старый обработчик этого типа, если он был
                if (element._atomicEvents[eventType]) {
                    element.removeEventListener(eventType, element._atomicEvents[eventType]);
                }
                
                const handler = (e) => {
                    if (modifiers.includes('prevent')) e.preventDefault();
                    if (modifiers.includes('stop')) e.stopPropagation();
                    
                    // Встроенный v-model: обновляет вложенный путь state
                    if (methodName === '__atomic_update') {
                        const prop = args && args.prop;
                        if (prop && e.target) {
                            const parts = prop.split('.');
                            let target = component.state;
                            for (let i = 0; i < parts.length - 1; i++) {
                                target = target[parts[i]];
                                if (!target) return;
                            }
                            target[parts[parts.length - 1]] = e.target.type === 'checkbox'
                                ? e.target.checked
                                : e.target.value;
                        }
                        return;
                    }
                    
                    const method = component.methods && component.methods[methodName];
                    if (typeof method !== 'function') return;
                    
                    let callArgs = args;
                    if (argsExpression) {
                        try {
                            callArgs = new Function(
                                'state', 'props', 'methods', 'event',
                                `return [${argsExpression}];`
                            ).call(component, component.state, component.props, component.methods, e);
                        } catch (err) {
                            console.error('[AtomicReact] Invalid event arguments:', argsExpression, err);
                            callArgs = [];
                        }
                    }
                    
                    const result = Array.isArray(callArgs)
                        ? method.apply(component, callArgs.concat(e))
                        : method.call(component, callArgs, e);
                    
                    // Предотвращаем действие по умолчанию только при явном false
                    if (result === false) {
                        e.preventDefault();
                    }
                };
                
                element.addEventListener(eventType, handler);
                element._atomicEvents[eventType] = handler;
            };
            
            // Декларативные события: data-atomic-event + data-event-*
            const eventElements = component.element.querySelectorAll('[data-atomic-event]');
            eventElements.forEach(element => {
                const eventType = element.getAttribute('data-event-type') || 'click';
                const methodName = element.getAttribute('data-event-handler');
                const rawParams = element.getAttribute('data-event-params');
                const rawArgs = element.getAttribute('data-event-args');
                const argsExpression = element.getAttribute('data-event-args-expr') || '';
                const modifiers = (element.getAttribute('data-event-modifiers') || '')
                    .split(',')
                    .filter(Boolean);
                
                let params = {};
                let args = null;
                if (rawParams) {
                    try {
                        params = JSON.parse(rawParams);
                    } catch (e) {
                        console.error(`[AtomicReact] Invalid event params JSON: ${rawParams}`);
                    }
                }
                if (rawArgs) {
                    try {
                        args = JSON.parse(rawArgs);
                    } catch (e) {
                        console.error(`[AtomicReact] Invalid event args JSON: ${rawArgs}`);
                    }
                }
                
                // Поддержка @click="method(arg1, arg2)"
                if (!args && params && Array.isArray(params.params)) {
                    args = params.params;
                }
                
                bind(
                    element,
                    eventType,
                    methodName,
                    args && args.length ? args : params,
                    modifiers,
                    argsExpression
                );
            });
            
            // Сырые атрибуты @event (для шаблонов без предобработки)
            Array.from(component.element.querySelectorAll('*')).forEach(element => {
                Array.from(element.attributes).forEach(attr => {
                    if (!attr.name.startsWith('@')) return;
                    
                    const parts = attr.name.substring(1).split('.');
                    const eventType = parts.shift();
                    const match = attr.value.match(/^\s*([\w$]+)\s*(?:\((.*)\))?\s*$/);
                    if (!match) return;
                    
                    bind(element, eventType, match[1], null, parts);
                });
            });
        },
        
        // Экспорт вспомогательных модулей (с проверкой наличия)
        VDom: typeof AtomicVDom !== 'undefined' ? AtomicVDom : null,
        Router: typeof AtomicRouter !== 'undefined' ? AtomicRouter : null,
        Store: typeof AtomicStore !== 'undefined' ? AtomicStore : null,
        Lifecycle: typeof AtomicLifecycle !== 'undefined' ? AtomicLifecycle : null,
        Renderer: typeof AtomicRenderer !== 'undefined' ? AtomicRenderer : null,
        
        // Создание нового шаблона
        createTemplate(str) {
            return str;
        },
        
        // Вспомогательная функция для типизации пропсов компонента
        defineProps(propsObject) {
            return propsObject;
        },
        
        // Добавление директивы
        directives: {
            directives: {},
            add(name, directive) {
                this.directives[name] = directive;
            },
            get(name) {
                return this.directives[name];
            }
        },
        
        // Система плагинов
        use(plugin, options = {}) {
            if (typeof plugin === 'undefined') {
                console.error('[AtomicReact] Cannot use undefined plugin');
                return this;
            }
            
            if (typeof plugin.install === 'function') {
                plugin.install(this, options);
            } else if (typeof plugin === 'function') {
                plugin(this, options);
            }
            return this;
        }
    };
})();
