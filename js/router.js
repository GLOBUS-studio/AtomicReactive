const AtomicRouter = (function() {
    class Router {
        constructor(options = {}) {
            this.mode = options.mode || 'hash';
            this.base = options.base || '';
            this.routes = options.routes || [];
            this.currentRoute = null;
            this.beforeEach = options.beforeEach || null;
            this.afterEach = options.afterEach || null;
            this.container = null;
            this._subscribers = new Set();
            this._routes = this.routes.map(route => this._compileRoute(route));
        }

        _compileRoute(route) {
            const keys = [];
            let pattern = route.path === '*'
                ? '.*'
                : route.path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/:(\w+)/g, (_, key) => {
                    keys.push(key);
                    return '([^/]+)';
                });

            return {
                route,
                keys,
                regex: new RegExp(`^${pattern}$`),
                originalPath: route.path
            };
        }

        start(container) {
            if (typeof window === 'undefined') return this;

            this.container = typeof container === 'string'
                ? document.querySelector(container)
                : container || null;

            if (this.mode === 'hash') {
                this._boundHash = () => this._handleRouteChange(this.getCurrentPath());
                window.addEventListener('hashchange', this._boundHash);
            } else {
                this._boundPop = () => this._handleRouteChange(this.getCurrentPath());
                this._boundClick = (event) => this._handleLinkClick(event);
                window.addEventListener('popstate', this._boundPop);
                document.addEventListener('click', this._boundClick);
            }

            this._handleRouteChange(this.getCurrentPath());
            return this;
        }

        stop() {
            if (typeof window === 'undefined') return this;
            if (this._boundHash) window.removeEventListener('hashchange', this._boundHash);
            if (this._boundPop) window.removeEventListener('popstate', this._boundPop);
            if (this._boundClick) document.removeEventListener('click', this._boundClick);
            return this;
        }

        getCurrentPath() {
            if (typeof window === 'undefined') return '/';

            let path;
            if (this.mode === 'hash') {
                path = window.location.hash.slice(1).split('?')[0];
            } else {
                path = window.location.pathname;
                if (this.base && path.startsWith(this.base)) {
                    path = path.slice(this.base.length);
                }
            }

            return path.startsWith('/') ? path : `/${path}`;
        }

        _handleLinkClick(event) {
            let target = event.target;
            while (target && target.tagName !== 'A') target = target.parentNode;
            if (!target) return;

            const href = target.getAttribute('href');
            if (!href || href.startsWith('http') || href.startsWith('//') ||
                target.getAttribute('target') === '_blank' ||
                target.getAttribute('rel') === 'external') return;

            event.preventDefault();
            this.push(href);
        }

        _handleRouteChange(path) {
            const matched = this._findRoute(path);
            if (!matched) {
                console.error(`[AtomicRouter] No match for ${path}`);
                return null;
            }

            if (matched.route.redirect) {
                this.replace(matched.route.redirect);
                return null;
            }

            this._activateRoute(matched);
            return matched;
        }

        _findRoute(path) {
            for (const entry of this._routes) {
                const match = path.match(entry.regex);
                if (!match) continue;

                const params = {};
                entry.keys.forEach((key, index) => {
                    params[key] = match[index + 1];
                });

                const query = {};
                const search = this.mode === 'hash'
                    ? window.location.hash.split('?')[1] || ''
                    : window.location.search.slice(1);
                new URLSearchParams(search).forEach((value, key) => {
                    query[key] = value;
                });

                return {
                    path,
                    route: entry.route,
                    params,
                    query,
                    fullPath: `${path}${search ? `?${search}` : ''}`
                };
            }

            return null;
        }

        _activateRoute(matched) {
            const previous = this.currentRoute;
            this.currentRoute = matched;

            const finish = () => {
                this._updateContent(matched);
                this._subscribers.forEach(callback => callback(matched, previous));
                if (this.afterEach) this.afterEach(matched, previous);
            };

            if (this.beforeEach) {
                this.beforeEach(matched, previous, finish);
            } else {
                finish();
            }
        }

        _updateContent(matched) {
            const target = matched.route.component;
            if (!target) return;

            if (typeof target === 'function') {
                target(matched);
                return;
            }

            if (!this.container) return;

            this.container.innerHTML = '';
            const component = typeof target === 'string'
                ? (typeof AtomicReact !== 'undefined' ? AtomicReact.getComponent(target) : null)
                : target;

            if (component && typeof component.mount === 'function') {
                component.mount(this.container);
            }
        }

        subscribe(callback) {
            this._subscribers.add(callback);
            return () => this._subscribers.delete(callback);
        }

        push(path) {
            if (typeof window === 'undefined') return this;
            if (this.mode === 'hash') {
                window.location.hash = path;
            } else {
                window.history.pushState({}, '', this.base + path);
                this._handleRouteChange(path);
            }
            return this;
        }

        navigate(path) {
            return this.push(path);
        }

        replace(path) {
            if (typeof window === 'undefined') return this;
            if (this.mode === 'hash') {
                const base = window.location.href.split('#')[0];
                window.location.replace(`${base}#${path}`);
            } else {
                window.history.replaceState({}, '', this.base + path);
                this._handleRouteChange(path);
            }
            return this;
        }

        back() {
            if (typeof window !== 'undefined') window.history.back();
            return this;
        }

        forward() {
            if (typeof window !== 'undefined') window.history.forward();
            return this;
        }

        go(step) {
            if (typeof window !== 'undefined') window.history.go(step);
            return this;
        }
    }

    function createRouter(options) {
        return new Router(options);
    }

    return { createRouter, Router };
})();
