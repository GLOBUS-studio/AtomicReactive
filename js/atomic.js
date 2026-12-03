const AtomicReact = (function() {
    const components = {};
    let currentStore = null;
    let currentRouter = null;

    function resolveElement(target) {
        if (!target) return null;
        if (typeof target === 'string') return document.querySelector(target);
        return target;
    }

    class Component {
        constructor(id, template, initialState = {}, methods = {}, props = {}, lifecycleHooks = {}, computed = {}) {
            this.id = id;
            this.template = template || '';
            this.state = initialState || {};
            this.methods = {};
            const descriptors = Object.getOwnPropertyDescriptors(methods);
            Object.keys(descriptors).forEach(name => {
                const descriptor = descriptors[name];
                if ('value' in descriptor) {
                    this.methods[name] = typeof descriptor.value === 'function'
                        ? descriptor.value.bind(this)
                        : descriptor.value;
                } else if (descriptor.get) {
                    Object.defineProperty(this.methods, name, {
                        enumerable: true,
                        configurable: true,
                        get: descriptor.get.bind(this),
                        set: descriptor.set ? descriptor.set.bind(this) : undefined
                    });
                }
            });

            this.props = props || {};
            this.computedFactories = computed || {};
            this.computed = {};
            this.element = null;
            this._vNode = null;
            this._destroyed = false;
            this._renderPending = false;
            this._stateUnwatch = null;
            this._storeUnsubscribe = null;

            this.lifecycle = typeof AtomicLifecycle !== 'undefined'
                ? AtomicLifecycle.createLifecycle(lifecycleHooks)
                : { ...lifecycleHooks };

            if (typeof AtomicLifecycle !== 'undefined') {
                AtomicLifecycle.initComponent(this);
            } else {
                this._initFallbackReactivity();
            }
        }

        _initFallbackReactivity() {
            this.state = AtomicReactive.reactive(this.state);
            this._stateUnwatch = AtomicReactive.watch(this.state, () => {
                queueMicrotask(() => {
                    if (!this._destroyed) this.render();
                });
            });
        }

        render() {
            if (this._destroyed) return this;

            if (typeof AtomicRenderer !== 'undefined') {
                AtomicRenderer.renderComponent(this);
            } else if (this.element) {
                if (this.lifecycle.beforeRender) this.lifecycle.beforeRender.call(this);
                this.element.innerHTML = this._simpleRender();
                if (this.lifecycle.afterRender) this.lifecycle.afterRender.call(this);
            }

            return this;
        }

        _simpleRender() {
            const escape = (value) => String(value)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#039;');

            return this.template.replace(/\{\{\s*(.*?)\s*\}\}/g, (_, source) => {
                try {
                    const fn = new Function('state', 'props', `return ${source};`);
                    const value = fn.call(this, this.state, this.props);
                    return value === undefined || value === null ? '' : escape(value);
                } catch (error) {
                    console.error('[AtomicReact] Simple render failed', error);
                    return '';
                }
            });
        }

        mount(target) {
            const element = resolveElement(target);
            if (!element) {
                console.error(`[AtomicReact] Target element not found: ${target}`);
                return this;
            }

            if (!this.element) {
                this.element = document.createElement('div');
                this.element.id = this.id;
                this.element.setAttribute('data-atomic-component', '');
            }

            if (this.element.parentNode) {
                this.element.parentNode.removeChild(this.element);
            }

            element.appendChild(this.element);

            if (this.lifecycle.beforeMount) this.lifecycle.beforeMount.call(this);
            this.render();
            if (this.lifecycle.mounted) this.lifecycle.mounted.call(this);

            return this;
        }

        setState(newState) {
            if (this._destroyed) return this;

            Object.assign(this.state, newState);

            if (typeof AtomicLifecycle !== 'undefined') {
                AtomicLifecycle.scheduleRender(this);
            } else {
                queueMicrotask(() => {
                    if (!this._destroyed) this.render();
                });
            }

            return this;
        }

        destroy() {
            if (typeof AtomicLifecycle !== 'undefined') {
                return AtomicLifecycle.destroyComponent(this);
            }

            if (this.lifecycle.beforeDestroy) this.lifecycle.beforeDestroy.call(this);
            this._destroyed = true;
            if (this._stateUnwatch) this._stateUnwatch();
            if (this.element && this.element.parentNode) {
                this.element.parentNode.removeChild(this.element);
            }
            this.element = null;
            this._vNode = null;
            delete components[this.id];
            if (this.lifecycle.destroyed) this.lifecycle.destroyed.call(this);
            return null;
        }

        connectToStore(mapStateToProps, mapActionsToProps) {
            if (!currentStore) {
                console.error('[AtomicReact] No store available');
                return this;
            }

            if (typeof AtomicStore !== 'undefined' && typeof AtomicStore.connectStore === 'function') {
                return AtomicStore.connectStore(this, currentStore, mapStateToProps, mapActionsToProps);
            }

            const update = () => {
                if (mapStateToProps) {
                    Object.assign(this.state, mapStateToProps(currentStore.getState()));
                }
            };

            if (mapActionsToProps) {
                Object.assign(this.methods, mapActionsToProps(currentStore));
            }

            this._storeUnsubscribe = currentStore.subscribe(update);
            update();
            return this;
        }
    }

    function bindEvents(id) {
        const component = components[id];
        if (!component || !component.element) return;

        const bind = (element, eventType, methodName, args, modifiers = [], argsExpression = '') => {
            if (!methodName || !eventType) return;
            if (!element._atomicEvents) element._atomicEvents = {};

            if (element._atomicEvents[eventType]) {
                element.removeEventListener(eventType, element._atomicEvents[eventType]);
            }

            const handler = (event) => {
                if (modifiers.includes('prevent')) event.preventDefault();
                if (modifiers.includes('stop')) event.stopPropagation();

                if (methodName === '__atomic_update') {
                    const path = args && args.prop;
                    if (!path || !event.target) return;
                    const parts = path.split('.');
                    let target = component.state;
                    for (let i = 0; i < parts.length - 1; i++) {
                        target = target[parts[i]];
                        if (!target) return;
                    }
                    target[parts[parts.length - 1]] = event.target.type === 'checkbox'
                        ? event.target.checked
                        : event.target.value;
                    return;
                }

                const method = component.methods[methodName];
                if (typeof method !== 'function') return;

                let callArgs = args;
                if (argsExpression) {
                    try {
                        callArgs = new Function(
                            'state', 'props', 'methods', '$event',
                            `return [${argsExpression}];`
                        ).call(component, component.state, component.props, component.methods, event);
                    } catch (error) {
                        console.error('[AtomicReact] Invalid event arguments', argsExpression, error);
                        callArgs = [];
                    }
                }

                const result = Array.isArray(callArgs)
                    ? method.apply(component, callArgs.concat(event))
                    : method.call(component, event);

                if (result === false) event.preventDefault();
            };

            element.addEventListener(eventType, handler);
            element._atomicEvents[eventType] = handler;
        };

        const elements = [component.element, ...component.element.querySelectorAll('*')];
        elements.forEach(element => {
            if (!element.getAttribute) return;

            if (element.hasAttribute('data-atomic-event')) {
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
                    try { params = JSON.parse(rawParams); } catch (error) {
                        console.error('[AtomicReact] Invalid event params', rawParams);
                    }
                }
                if (rawArgs) {
                    try { args = JSON.parse(rawArgs); } catch (error) {
                        console.error('[AtomicReact] Invalid event args', rawArgs);
                    }
                }

                bind(
                    element,
                    eventType,
                    methodName,
                    args && args.length ? args : params,
                    modifiers,
                    argsExpression
                );
            }

            Array.from(element.attributes || []).forEach(attr => {
                if (!attr.name.startsWith('@')) return;
                const parts = attr.name.slice(1).split('.');
                const eventType = parts.shift();
                const match = attr.value.match(/^\s*([\w$]+)\s*(?:\((.*)\))?\s*$/);
                if (!match) return;
                bind(element, eventType, match[1], null, parts);
            });
        });
    }

    return {
        Component,
        components,

        createComponent(id, initialState = {}, methods = {}) {
            if (typeof arguments[1] === 'string') {
                const template = arguments[1];
                const state = arguments[2] || {};
                const componentMethods = arguments[3] || {};
                const lifecycleHooks = arguments[4] || {};
                const computed = arguments[5] || {};
                const component = new Component(id, template, state, componentMethods, {}, lifecycleHooks, computed);
                components[id] = component;

                const existing = typeof document !== 'undefined' ? document.getElementById(id) : null;
                if (existing) {
                    component.element = existing;
                    if (typeof AtomicVDom !== 'undefined') {
                        component._vNode = AtomicVDom.domToVNode(existing);
                    }
                    bindEvents(id);
                }

                return component;
            }

            const element = document.getElementById(id);
            if (!element) {
                console.error(`[AtomicReact] Element with id ${id} not found`);
                return null;
            }

            const component = new Component(id, element.innerHTML, initialState, methods);
            component.element = element;
            components[id] = component;
            if (typeof AtomicVDom !== 'undefined') {
                component._vNode = AtomicVDom.domToVNode(element);
            }
            bindEvents(id);
            return component;
        },

        defineComponent(options = {}) {
            const id = options.id || `component_${Date.now()}`;
            const state = typeof options.data === 'function' ? options.data() : (options.data || {});
            const component = new Component(
                id,
                options.template || '',
                state,
                options.methods || {},
                options.props || {},
                options.lifecycle || {},
                options.computed || {}
            );
            components[id] = component;
            return component;
        },

        getComponent(id) {
            return components[id] || null;
        },

        getComponents() {
            return components;
        },

        mount(componentOrId, target) {
            const component = typeof componentOrId === 'string'
                ? this.getComponent(componentOrId)
                : componentOrId;

            if (!component) {
                console.error(`[AtomicReact] Component not found: ${componentOrId}`);
                return null;
            }

            return component.mount(target);
        },

        setStore(store) {
            currentStore = store;
            return this;
        },

        getStore() {
            return currentStore;
        },

        createStore(options) {
            if (typeof AtomicStore === 'undefined') {
                console.error('[AtomicReact] AtomicStore module is not loaded');
                return null;
            }
            const store = AtomicStore.createStore(options);
            this.setStore(store);
            return store;
        },

        setRouter(router) {
            currentRouter = router;
            return this;
        },

        getRouter() {
            return currentRouter;
        },

        createRouter(options) {
            if (typeof AtomicRouter === 'undefined') {
                console.error('[AtomicReact] AtomicRouter module is not loaded');
                return null;
            }
            const router = AtomicRouter.createRouter(options);
            this.setRouter(router);
            return router;
        },

        updateComponent(id, newState = {}) {
            const component = this.getComponent(id);
            return component ? component.setState(newState) : undefined;
        },

        updateComponentHTML(id, html) {
            const component = this.getComponent(id);
            if (!component || !component.element) return;

            if (typeof AtomicVDom === 'undefined') {
                component.element.innerHTML = html;
                bindEvents(id);
                return;
            }

            const newVNode = AtomicVDom.createVNode(html);
            if (!newVNode) {
                component.element.innerHTML = '';
                component._vNode = null;
                return;
            }
            if (component._vNode && component.element.parentNode) {
                const root = AtomicVDom.updateDOM(component.element.parentNode, component._vNode, newVNode, 0);
                if (root) component.element = root;
                component._vNode = newVNode;
                bindEvents(id);
            }
        },

        sendToServer(componentId, action, params) {
            const csrfToken = this.getCsrfToken();
            const config = (typeof window !== 'undefined' && window.AtomicReactConfig) || {};
            const handlerUrl = config.handlerUrl || 'atomic_handler.php';
            const data = { id: componentId, action, params };
            if (csrfToken) data.csrf_token = csrfToken;

            return fetch(handlerUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-Token': csrfToken || ''
                },
                body: JSON.stringify(data)
            }).then(response => {
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return response.json();
            });
        },

        sendBatchToServer(requests) {
            const csrfToken = this.getCsrfToken();
            const config = (typeof window !== 'undefined' && window.AtomicReactConfig) || {};
            const handlerUrl = config.batchHandlerUrl || 'batch_handler.php';
            const data = { batch: requests };
            if (csrfToken) data.csrf_token = csrfToken;

            return fetch(handlerUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-Token': csrfToken || ''
                },
                body: JSON.stringify(data)
            }).then(response => {
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return response.json();
            });
        },

        getCsrfToken() {
            if (typeof document === 'undefined') return null;
            const meta = document.querySelector('meta[name="csrf-token"]');
            if (meta) return meta.getAttribute('content');
            const input = document.querySelector('input[name="csrf_token"]');
            return input ? input.value : null;
        },

        bindEvents,

        VDom: typeof AtomicVDom !== 'undefined' ? AtomicVDom : null,
        Router: typeof AtomicRouter !== 'undefined' ? AtomicRouter : null,
        Store: typeof AtomicStore !== 'undefined' ? AtomicStore : null,
        Lifecycle: typeof AtomicLifecycle !== 'undefined' ? AtomicLifecycle : null,
        Renderer: typeof AtomicRenderer !== 'undefined' ? AtomicRenderer : null,

        createTemplate(str) {
            return str;
        },

        defineProps(props) {
            return props;
        },

        directives: {
            registry: {},
            add(name, directive) {
                this.registry[name] = directive;
                return this;
            },
            get(name) {
                return this.registry[name];
            }
        },

        use(plugin, options = {}) {
            if (!plugin) {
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
