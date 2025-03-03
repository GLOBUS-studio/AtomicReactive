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
                this.methods[method] = methods[method].bind(this);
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
                    
                    return result !== undefined && result !== null ? result : '';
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
            // Вызываем хук жизненного цикла перед уничтожением
            if (this.lifecycle.beforeDestroy) {
                this.lifecycle.beforeDestroy.call(this);
            }
            
            // Если доступен AtomicLifecycle, используем его
            if (typeof AtomicLifecycle !== 'undefined') {
                return AtomicLifecycle.destroyComponent(this);
            }
            
            // Иначе удаляем элемент из DOM и очищаем ссылки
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
            const csrfToken = getCsrfToken();
            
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
            const handlerUrl = getConfig().handlerUrl || 'atomic_handler.php';
            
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
            const csrfToken = getCsrfToken();
            
            // Формируем данные пакетного запроса
            const batchData = {
                batch: requests
            };
            
            // Добавляем CSRF-токен, если он доступен
            if (csrfToken) {
                batchData.csrf_token = csrfToken;
            }
            
            // Определяем URL обработчика пакетных запросов
            const handlerUrl = getConfig().batchHandlerUrl || 'batch_handler.php';
            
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
        
        // Привязка событий к DOM элементам
        bindEvents(id) {
            const component = this.getComponent(id);
            if (!component || !component.element) return;
            
            // Находим все элементы с атрибутом data-atomic-event и привязываем события
            const eventElements = component.element.querySelectorAll('[data-atomic-event]');
            eventElements.forEach(element => {
                const eventType = element.getAttribute('data-event-type') || 'click';
                const eventHandler = element.getAttribute('data-event-handler');
                const eventParams = element.getAttribute('data-event-params');
                
                // Удаляем существующие обработчики
                const newElement = element.cloneNode(true);
                element.parentNode.replaceChild(newElement, element);
                
                // Парсим параметры событий с проверкой
                let params = {};
                if (eventParams) {
                    try {
                        params = JSON.parse(eventParams);
                    } catch (e) {
                        console.error(`[AtomicReact] Invalid event params JSON: ${eventParams}`);
                    }
                }
                
                // Добавляем новый обработчик
                newElement.addEventListener(eventType, (e) => {
                    e.preventDefault();
                    
                    if (component.methods && component.methods[eventHandler]) {
                        component.methods[eventHandler](params, e);
                    }
                });
            });
            
            // Добавляем обработку директив @event (новый синтаксис)
            const newEventElements = component.element.querySelectorAll('[\\@click], [\\@input], [\\@change], [\\@submit], [\\@keyup], [\\@keydown], [\\@focus], [\\@blur]');
            newEventElements.forEach(element => {
                // Проходим по всем атрибутам элемента
                Array.from(element.attributes).forEach(attr => {
                    if (attr.name.startsWith('@')) {
                        const eventType = attr.name.substring(1); // Удаляем @ из имени
                        const methodName = attr.value;
                        
                        // Удаляем существующие обработчики
                        const newElement = element.cloneNode(true);
                        element.parentNode.replaceChild(newElement, element);
                        
                        // Добавляем новый обработчик
                        newElement.addEventListener(eventType, (e) => {
                            e.preventDefault();
                            
                            if (component.methods && component.methods[methodName]) {
                                component.methods[methodName](e);
                            }
                        });
                    }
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
