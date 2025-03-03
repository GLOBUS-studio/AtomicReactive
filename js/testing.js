/**
 * Модуль для тестирования компонентов AtomicReact
 */
const AtomicTesting = (function() {
    // Хранилище для моков и стабов
    const mocks = new Map();
    const stubs = new Map();
    
    // Создание тестового окружения для компонента
    function mount(Component, props = {}) {
        // Создаем DOM-контейнер для компонента
        const container = document.createElement('div');
        container.id = `atomic-test-${Date.now()}`;
        document.body.appendChild(container);
        
        // Создаем экземпляр компонента
        const component = new Component(props);
        component.mount(container);
        
        // Функции для тестирования
        return {
            component,
            container,
            
            // Поиск элемента по селектору
            find(selector) {
                return container.querySelector(selector);
            },
            
            // Поиск всех элементов по селектору
            findAll(selector) {
                return Array.from(container.querySelectorAll(selector));
            },
            
            // Симуляция события
            trigger(selector, eventType, eventData = {}) {
                const element = typeof selector === 'string' ? this.find(selector) : selector;
                
                if (!element) {
                    throw new Error(`Элемент не найден: ${selector}`);
                }
                
                const event = new Event(eventType, {
                    bubbles: true,
                    cancelable: true,
                    ...eventData
                });
                
                // Добавляем данные события
                Object.assign(event, eventData);
                
                element.dispatchEvent(event);
                return this;
            },
            
            // Обновление пропсов компонента
            setProps(newProps) {
                Object.assign(component.props, newProps);
                component.render();
                return this;
            },
            
            // Обновление состояния компонента
            setState(newState) {
                component.setState(newState);
                return this;
            },
            
            // Получение текущего состояния
            getState() {
                return { ...component.state };
            },
            
            // Получение текущих пропсов
            getProps() {
                return { ...component.props };
            },
            
            // Текст элемента
            text(selector) {
                const element = selector ? this.find(selector) : container;
                return element ? element.textContent.trim() : '';
            },
            
            // Значения атрибутов
            attributes(selector, attrName) {
                const element = this.find(selector);
                if (!element) return null;
                
                return attrName ? element.getAttribute(attrName) : 
                    Array.from(element.attributes).reduce((attrs, attr) => {
                        attrs[attr.name] = attr.value;
                        return attrs;
                    }, {});
            },
            
            // Проверка наличия класса
            hasClass(selector, className) {
                const element = this.find(selector);
                return element && element.classList.contains(className);
            },
            
            // Размонтирование и очистка
            unmount() {
                if (component && component.destroy) {
                    component.destroy();
                }
                
                if (container && container.parentNode) {
                    container.parentNode.removeChild(container);
                }
            }
        };
    }
    
    // Создание пустого компонента для тестов
    function createTestComponent(options = {}) {
        const {
            template = '<div class="test-component">{{message}}</div>',
            data = { message: 'Test Component' },
            methods = {},
            lifecycle = {}
        } = options;
        
        return class TestComponent {
            constructor(props = {}) {
                this.id = `test-${Date.now()}`;
                this.props = props;
                this.state = typeof data === 'function' ? data() : { ...data };
                this.methods = { ...methods };
                this.lifecycle = { ...lifecycle };
                
                // Привязка методов к контексту
                for (const key in this.methods) {
                    this.methods[key] = this.methods[key].bind(this);
                }
                
                // Инициализация состояния
                this.state = new Proxy(this.state, {
                    set: (target, prop, value) => {
                        target[prop] = value;
                        this.render();
                        return true;
                    }
                });
                
                // Вызов lifecycle метода
                if (this.lifecycle.created) {
                    this.lifecycle.created.call(this);
                }
            }
            
            // Рендеринг компонента
            render() {
                if (!this.element) return;
                
                if (this.lifecycle.beforeRender) {
                    this.lifecycle.beforeRender.call(this);
                }
                
                // Простой шаблонизатор для тестов
                const html = template.replace(/\{\{([^}]+)\}\}/g, (_, expr) => {
                    try {
                        const fn = new Function('state', 'props', `return ${expr}`);
                        return fn(this.state, this.props);
                    } catch (e) {
                        return '';
                    }
                });
                
                this.element.innerHTML = html;
                
                if (this.lifecycle.afterRender) {
                    this.lifecycle.afterRender.call(this);
                }
                
                return this;
            }
            
            // Монтирование компонента
            mount(container) {
                if (this.lifecycle.beforeMount) {
                    this.lifecycle.beforeMount.call(this);
                }
                
                if (typeof container === 'string') {
                    this.element = document.querySelector(container);
                } else {
                    this.element = container;
                }
                
                this.render();
                
                if (this.lifecycle.mounted) {
                    this.lifecycle.mounted.call(this);
                }
                
                return this;
            }
            
            // Обновление состояния
            setState(newState) {
                if (this.lifecycle.beforeUpdate) {
                    this.lifecycle.beforeUpdate.call(this);
                }
                
                Object.assign(this.state, newState);
                
                if (this.lifecycle.updated) {
                    this.lifecycle.updated.call(this);
                }
                
                return this;
            }
            
            // Размонтирование компонента
            destroy() {
                if (this.lifecycle.beforeDestroy) {
                    this.lifecycle.beforeDestroy.call(this);
                }
                
                this.element = null;
                
                if (this.lifecycle.destroyed) {
                    this.lifecycle.destroyed.call(this);
                }
                
                return null;
            }
        };
    }
    
    // Мокирование методов компонента
    function mockMethod(component, methodName, mockFn) {
        if (!component || !component.methods) {
            throw new Error('Недопустимый компонент или компонент без методов');
        }
        
        const original = component.methods[methodName];
        
        if (!original) {
            throw new Error(`Метод не существует: ${methodName}`);
        }
        
        // Сохраняем оригинальный метод
        if (!mocks.has(component)) {
            mocks.set(component, new Map());
        }
        
        const componentMocks = mocks.get(component);
        componentMocks.set(methodName, original);
        
        // Заменяем метод мок-функцией
        component.methods[methodName] = mockFn;
        
        return {
            // Восстановление оригинального метода
            restore() {
                component.methods[methodName] = original;
                componentMocks.delete(methodName);
            }
        };
    }
    
    // Создание стаба для API
    function stub(obj, methodName, stub) {
        const original = obj[methodName];
        
        if (original === undefined) {
            throw new Error(`Метод не существует: ${methodName}`);
        }
        
        // Сохраняем оригинальный метод
        if (!stubs.has(obj)) {
            stubs.set(obj, new Map());
        }
        
        const objectStubs = stubs.get(obj);
        objectStubs.set(methodName, original);
        
        // Заменяем метод стабом
        obj[methodName] = stub;
        
        return {
            // Восстановление оригинального метода
            restore() {
                obj[methodName] = original;
                objectStubs.delete(methodName);
            },
            
            // Вызов оригинального метода
            callOriginal(...args) {
                return original.apply(obj, args);
            }
        };
    }
    
    // Восстановление всех мокированных методов
    function restoreAllMocks() {
        mocks.forEach((componentMocks, component) => {
            componentMocks.forEach((original, methodName) => {
                component.methods[methodName] = original;
            });
        });
        
        mocks.clear();
    }
    
    // Восстановление всех стабов
    function restoreAllStubs() {
        stubs.forEach((objectStubs, obj) => {
            objectStubs.forEach((original, methodName) => {
                obj[methodName] = original;
            });
        });
        
        stubs.clear();
    }
    
    // Создание моков для API
    function createMockStore(initialState = {}) {
        return {
            state: { ...initialState },
            commit: jest.fn(),
            dispatch: jest.fn().mockResolvedValue({})
        };
    }
    
    function createMockRouter() {
        return {
            push: jest.fn(),
            replace: jest.fn(),
            go: jest.fn(),
            back: jest.fn(),
            forward: jest.fn(),
            currentRoute: { path: '/', query: {}, params: {} }
        };
    }
    
    // Ожидание обновления компонента
    async function nextTick() {
        return new Promise(resolve => setTimeout(resolve, 0));
    }
    
    return {
        mount,
        createTestComponent,
        mockMethod,
        stub,
        restoreAllMocks,
        restoreAllStubs,
        createMockStore,
        createMockRouter,
        nextTick
    };
})();

// Для использования с Jest или Mocha
if (typeof global !== 'undefined' && global.afterEach) {
    afterEach(() => {
        AtomicTesting.restoreAllMocks();
        AtomicTesting.restoreAllStubs();
    });
}

// Экспорт для Node.js
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AtomicTesting;
}
