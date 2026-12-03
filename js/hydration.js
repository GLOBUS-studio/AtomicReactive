const AtomicHydration = (function() {
    const hydrated = new Set();

    function serializeState(state) {
        try {
            const json = JSON.stringify(state)
                .replace(/</g, '\\u003c')
                .replace(/>/g, '\\u003e')
                .replace(/&/g, '\\u0026');
            return `<script type="application/json" data-atomic-state>${json}</script>`;
        } catch (error) {
            console.error('Error serializing state:', error);
            return '';
        }
    }

    function deserializeState(element) {
        try {
            const script = element.querySelector('script[data-atomic-state]');
            if (!script) return null;
            const state = JSON.parse(script.textContent);
            script.remove();
            return state;
        } catch (error) {
            console.error('Error deserializing state:', error);
            return null;
        }
    }

    function hydrateComponent(id, options = {}) {
        if (hydrated.has(id)) return null;

        const element = document.getElementById(id);
        if (!element) {
            console.error(`[AtomicHydration] Element not found: ${id}`);
            return null;
        }

        const state = deserializeState(element) || {};
        const template = options.template || element.innerHTML;
        const component = AtomicReact.createComponent(
            id,
            template,
            state,
            options.methods || {},
            options.lifecycle || {}
        );

        component.element = element;
        if (typeof AtomicVDom !== 'undefined') {
            component._vNode = AtomicVDom.domToVNode(element);
        }

        hydrated.add(id);
        AtomicReact.bindEvents(id);

        if (component.lifecycle && component.lifecycle.mounted) {
            component.lifecycle.mounted.call(component);
        }

        return component;
    }

    function hydrateAll(options = {}) {
        return Array.from(document.querySelectorAll('[data-atomic-component]'))
            .map(element => element.id)
            .filter(Boolean)
            .map(id => hydrateComponent(id, options))
            .filter(Boolean);
    }

    return {
        serializeState,
        deserializeState,
        hydrateComponent,
        hydrateAll
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = AtomicHydration;
}
