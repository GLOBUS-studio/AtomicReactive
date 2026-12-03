const AtomicRenderer = (function() {
    const templateCache = new Map();
    const RESERVED = new Set([
        'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger',
        'default', 'delete', 'do', 'else', 'export', 'extends', 'finally',
        'for', 'function', 'if', 'import', 'in', 'instanceof', 'let', 'new',
        'return', 'super', 'switch', 'this', 'throw', 'try', 'typeof', 'var',
        'void', 'while', 'with', 'yield', 'enum', 'await', 'implements',
        'package', 'protected', 'static', 'interface', 'private', 'public',
        '__proto__', 'constructor', 'prototype', 'arguments', 'eval'
    ]);
    const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

    function escapeHtml(value) {
        if (value === null || value === undefined) return '';
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function escapedExpression(source) {
        return `\${(function(){try{return escapeHtml(${source});}catch(e){console.error('Template expression failed: '+${JSON.stringify(source)},e);return '';}})()}`;
    }

    function parseForExpression(source) {
        const match = source.match(/^\s*(?:\(\s*([^,)]+)\s*(?:,\s*([^)]+)\s*)?\)|([^\s]+))\s+in\s+([\s\S]+)$/);
        if (!match) return null;
        const item = (match[1] || match[3]).trim();
        const index = (match[2] || 'index').trim();
        if (!IDENTIFIER.test(item) || !IDENTIFIER.test(index)) return null;
        return { item, index, collection: match[4].trim() };
    }

    function replaceFor(template) {
        const pattern = /<([a-zA-Z][\w-]*)([^>]*?)\s+v-for="([^"]*)"([^>]*)>([\s\S]*?)<\/\1>/g;

        return template.replace(pattern, (match, tag, before, expressionSource, after, content) => {
            const parsed = parseForExpression(expressionSource);
            if (!parsed) {
                console.error(`[AtomicRenderer] Invalid v-for: ${expressionSource}`);
                return match;
            }

            const { item, index, collection } = parsed;
            const attrs = `${before} ${after}`.replace(/\s+/g, ' ').trim();
            const attrsCode = attrs ? ` ${attrs}` : '';
            const wrapper = `<${tag}${attrsCode}></${tag}>`;
            const encode = (value) => btoa(encodeURIComponent(value));

            return `\${(function(){try{
                const _items = ${collection};
                const _wrapperRaw = decodeURIComponent(atob(${JSON.stringify(encode(wrapper))}));
                const _content = decodeURIComponent(atob(${JSON.stringify(encode(content))}));
                const _render = (${item}, ${index}) => {
                    const _context = Object.assign({}, state, {
                        state: state, props: props, methods: methods, computed: computed
                    });
                    _context[${JSON.stringify(item)}] = ${item};
                    _context[${JSON.stringify(index)}] = ${index};
                    const _wrapper = AtomicRenderer.renderTemplate(_wrapperRaw, _context);
                    const _inner = AtomicRenderer.renderTemplate(_content, _context);
                    return _wrapper.replace('></' + ${JSON.stringify(tag)} + '>', '>' + _inner + '</' + ${JSON.stringify(tag)} + '>')
                        .replace(/data-event-args-expr="([^"]*)"/g, function(_, _expr){
                            try {
                                const _fn = new Function(${JSON.stringify(item)}, ${JSON.stringify(index)}, 'state', 'props', 'methods', 'return [' + _expr + '];');
                                return "data-event-args='" + JSON.stringify(_fn(${item}, ${index}, state, props, methods)).replace(/'/g, '&#39;') + "'";
                            } catch (_e) { return ''; }
                        });
                };
                if (Array.isArray(_items)) return _items.map(_render).join('');
                if (_items && typeof _items === 'object') return Object.entries(_items).map(([${index}, ${item}]) => _render(${item}, ${index})).join('');
                return '';
            }catch(e){console.error('v-for failed',e);return '';}})()}`;
        });
    }

    function preprocessDirectives(template) {
        if (typeof template !== 'string') {
            console.error('[AtomicRenderer] Template must be a string');
            return '';
        }

        let processed = replaceFor(template)
            .replace(/{{\s*([\s\S]*?)\s*}}/g, (_, source) => escapedExpression(source))
            .replace(/v-if="([^"]*)"/g, (_, condition) =>
                `style="\${(function(){try{return (${condition})?'':'display:none';}catch(e){console.error('v-if failed',e);return 'display:none';}})()}" data-atomic-if`
            )
            .replace(/:class="\{([^}]*)\}"/g, (_, pairs) => {
                const classes = pairs.split(',').map(pair => {
                    const index = pair.indexOf(':');
                    if (index === -1) return '';
                    const name = pair.slice(0, index).trim().replace(/^['"]|['"]$/g, '');
                    const condition = pair.slice(index + 1).trim();
                    return `\${(function(){try{return (${condition})?${JSON.stringify(name)}:'';}catch(e){return '';}})()}`;
                }).join(' ');
                return `class="${classes}"`;
            })
            .replace(/:([a-zA-Z-]+)="([^"]*)"/g, (_, name, source) => {
                if (['checked', 'disabled', 'required', 'readonly', 'selected', 'multiple'].includes(name)) {
                    return `\${(function(){try{return (${source})?${JSON.stringify(name + '=""')}:'';}catch(e){return '';}})()}`;
                }
                if (name === 'key') {
                    return `key="\${escapeHtml(${source})}"`;
                }
                return `${name}="\${(function(){try{return escapeHtml(${source});}catch(e){return '';}})()}"`;
            })
            .replace(/v-model="state\.([\w.$]+)"/g, (_, path) => {
                return `value="\${escapeHtml(state.${path})}" data-atomic-event data-event-type="input" data-event-handler="__atomic_update" data-event-params='{"prop":${JSON.stringify(path)}}'`;
            })
            .replace(/@([a-zA-Z-]+)((?:\.[a-zA-Z-]+)*)="([^"]*)"/g, (_, eventName, modifiers, call) => {
                const trimmed = call.trim();
                const match = trimmed.match(/^([\w$]+)\s*\((.*)\)$/);
                const method = match ? match[1] : trimmed;
                const args = match ? match[2].trim() : '';
                const modifierAttr = modifiers
                    ? ` data-event-modifiers="${modifiers.slice(1).split('.').join(',')}"`
                    : '';
                const argsAttr = args
                    ? ` data-event-args-expr="${args.replace(/"/g, '&quot;')}"`
                    : '';
                return `data-atomic-event data-event-type="${eventName}" data-event-handler="${method}"${modifierAttr}${argsAttr}`;
            });

        return `\${(function(){
            function escapeHtml(value) {
                if (value === null || value === undefined) return '';
                return String(value)
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;')
                    .replace(/"/g, '&quot;')
                    .replace(/'/g, '&#039;');
            }
            return \`${processed}\`;
        }).call(this)}`;
    }

    function createTemplateFunction(templateString, scopeKeys = []) {
        const validKeys = scopeKeys.filter(key =>
            /^[A-Za-z_$][\w$]*$/.test(key) && !RESERVED.has(key)
        );
        const cacheKey = `${templateString}\u0000${validKeys.join(',')}`;

        if (templateCache.has(cacheKey)) {
            return templateCache.get(cacheKey);
        }

        const processed = preprocessDirectives(templateString);
        const declarations = validKeys
            .map(key => `const ${key} = this[${JSON.stringify(key)}];`)
            .join('\n');

        try {
            const fn = new Function(`${declarations}\nreturn \`${processed}\`;`);
            templateCache.set(cacheKey, fn);
            return fn;
        } catch (error) {
            console.error('[AtomicRenderer] Failed to compile template', error);
            return () => '';
        }
    }

    function createContext(component) {
        const context = {
            ...(component.props || {}),
            state: component.state,
            props: component.props || {},
            methods: component.methods || {},
            computed: component.computed || {}
        };

        Object.keys(component.state || {}).forEach(key => {
            if (!(key in context)) context[key] = component.state[key];
        });

        Object.keys(component.computed || {}).forEach(key => {
            if (!(key in context)) context[key] = component.computed[key];
        });

        Object.keys(component.methods || {}).forEach(key => {
            if (!(key in context)) context[key] = component.methods[key];
        });

        return context;
    }

    function renderTemplate(templateString, data) {
        try {
            const context = { ...data };
            const fn = createTemplateFunction(templateString, Object.keys(context));
            return fn.call(context);
        } catch (error) {
            console.error('[AtomicRenderer] Render failed', error);
            return '';
        }
    }

    function renderComponent(component) {
        if (!component || !component.template) {
            console.error('[AtomicRenderer] Component has no template');
            return '';
        }

        if (component.lifecycle && component.lifecycle.beforeRender) {
            component.lifecycle.beforeRender.call(component);
        }

        const html = renderTemplate(component.template, createContext(component));

        if (typeof AtomicVDom === 'undefined') {
            if (component.element) component.element.innerHTML = html;
            return html;
        }

        let newVNode;
        try {
            newVNode = AtomicVDom.createVNode(html);
        } catch (error) {
            console.error('[AtomicRenderer] Invalid rendered markup', error);
            if (component.lifecycle && component.lifecycle.afterRender) {
                component.lifecycle.afterRender.call(component);
            }
            return '';
        }

        if (!newVNode) {
            component._vNode = null;
            if (component.element) component.element.innerHTML = '';
            if (component.lifecycle && component.lifecycle.afterRender) {
                component.lifecycle.afterRender.call(component);
            }
            return '';
        }

        const oldVNode = component._vNode;
        if (component.element && oldVNode && component.element.parentNode) {
            const root = AtomicVDom.updateDOM(component.element.parentNode, oldVNode, newVNode, 0);
            if (root) component.element = root;
        } else if (component.element && component.element.parentNode) {
            const root = AtomicVDom.createDOMElement(newVNode);
            if (root.nodeType === 1) {
                if (!root.id) root.id = component.id;
                root.setAttribute('data-atomic-component', '');
            }
            component.element.parentNode.replaceChild(root, component.element);
            component.element = root;
        }

        component._vNode = newVNode;

        if (typeof AtomicReact !== 'undefined' && AtomicReact.bindEvents) {
            AtomicReact.bindEvents(component.id);
        }

        if (component.lifecycle && component.lifecycle.afterRender) {
            component.lifecycle.afterRender.call(component);
        }

        return html;
    }

    return {
        renderComponent,
        renderTemplate,
        createTemplateFunction,
        preprocessDirectives,
        escapeHtml
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = AtomicRenderer;
}
