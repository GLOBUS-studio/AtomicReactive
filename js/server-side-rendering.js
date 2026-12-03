/**
 * Server-side rendering for AtomicReact components.
 * Uses the same template compiler as the browser and does not require jsdom.
 */
const AtomicSSR = (function() {
    function getRenderer(loader = null) {
        if (typeof AtomicRenderer !== 'undefined') return AtomicRenderer;
        const load = loader === null ? (typeof require === 'function' ? require : null) : loader;
        if (!load) {
            throw new Error('AtomicRenderer is not loaded');
        }
        try {
            const renderer = load('./client-renderer.js');
            if (typeof globalThis !== 'undefined') globalThis.AtomicRenderer = renderer;
            return renderer;
        } catch (error) {
            throw new Error('AtomicRenderer is not loaded');
        }
    }

    function getHydration(loader = null) {
        if (typeof AtomicHydration !== 'undefined') return AtomicHydration;
        const load = loader === null ? (typeof require === 'function' ? require : null) : loader;
        if (!load) return null;
        try {
            return load('./hydration.js');
        } catch (error) {
            return null;
        }
    }

    function renderToString(component, options = {}) {
        if (!component || typeof component.template !== 'string') {
            throw new Error('renderToString expects a component with a template');
        }

        const renderer = getRenderer(options.loadRenderer);
        const html = renderer.renderTemplate(component.template, {
            ...(component.props || {}),
            state: component.state || {},
            props: component.props || {},
            methods: component.methods || {},
            computed: component.computed || {}
        });

        const hydration = options.hydrate === false ? null : getHydration(options.loadHydration);
        const stateScript = hydration ? hydration.serializeState(component.state || {}) : '';
        return { html: html + stateScript, state: component.state || {} };
    }

    function renderAppToString(app) {
        if (!app) throw new Error('renderAppToString expects an app');
        if (typeof app.render === 'function') return app.render();
        return String(app.html || '');
    }

    function expressMiddleware() {
        return function(req, res, next) {
            res.renderAtomic = function(component, options = {}) {
                try {
                    const result = renderToString(component);
                    res.send(options.document
                        ? options.document.replace('<!--atomic-->', result.html)
                        : result.html);
                } catch (error) {
                    next(error);
                }
            };
            next();
        };
    }

    return {
        renderToString,
        renderAppToString,
        expressMiddleware,
        getRenderer,
        getHydration
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = AtomicSSR;
}
