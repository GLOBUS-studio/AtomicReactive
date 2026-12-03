const AtomicLifecycle = (function() {
    const HOOKS = [
        'beforeCreate', 'created', 'beforeMount', 'mounted',
        'beforeUpdate', 'updated', 'beforeRender', 'afterRender',
        'beforeDestroy', 'destroyed'
    ];

    function createLifecycle(hooks = {}) {
        const lifecycle = {};
        HOOKS.forEach(name => {
            lifecycle[name] = typeof hooks[name] === 'function' ? hooks[name] : null;
        });
        return lifecycle;
    }

    function scheduleRender(component) {
        if (component._renderPending) return;
        component._renderPending = true;
        queueMicrotask(() => {
            component._renderPending = false;
            if (component._destroyed) return;
            if (component.lifecycle.beforeUpdate) {
                component.lifecycle.beforeUpdate.call(component);
            }
            component.render();
            if (component.lifecycle.updated) {
                component.lifecycle.updated.call(component);
            }
        });
    }

    function initComponent(component) {
        if (component.lifecycle.beforeCreate) {
            component.lifecycle.beforeCreate.call(component);
        }

        component.state = AtomicReactive.reactive(component.state || {});
        component.computed = {};
        component._computedRefs = {};

        Object.keys(component.computedFactories || {}).forEach(name => {
            const ref = AtomicReactive.computed(() => component.computedFactories[name].call(component));
            component._computedRefs[name] = ref;
            Object.defineProperty(component.computed, name, {
                enumerable: true,
                get() {
                    return ref.value;
                }
            });
        });

        component._stateUnwatch = AtomicReactive.watch(
            component.state,
            () => scheduleRender(component)
        );

        if (component.lifecycle.created) {
            component.lifecycle.created.call(component);
        }

        return component;
    }

    function destroyComponent(component) {
        if (component._destroyed) return null;

        if (component.lifecycle.beforeDestroy) {
            component.lifecycle.beforeDestroy.call(component);
        }

        component._destroyed = true;

        if (typeof component._stateUnwatch === 'function') {
            component._stateUnwatch();
            component._stateUnwatch = null;
        }

        if (component._storeUnsubscribe) {
            component._storeUnsubscribe();
            component._storeUnsubscribe = null;
        }

        if (component.element && component.element.parentNode) {
            component.element.parentNode.removeChild(component.element);
        }

        component.element = null;
        component._vNode = null;

        if (typeof AtomicReact !== 'undefined' && AtomicReact.components) {
            delete AtomicReact.components[component.id];
        }

        if (component.lifecycle.destroyed) {
            component.lifecycle.destroyed.call(component);
        }

        return null;
    }

    return {
        createLifecycle,
        initComponent,
        scheduleRender,
        destroyComponent
    };
})();
