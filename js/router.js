const AtomicRouter = (function() {
    // Класс роутера
    class Router {
        constructor(options = {}) {
            this.mode = options.mode || 'hash';
            this.base = options.base || '';
            this.routes = options.routes || [];
            this.currentRoute = null;
            this.beforeEach = options.beforeEach;
            this.afterEach = options.afterEach;
            
            // Маппинг путей к компонентам
            this._pathMap = new Map();
            this._paramRegex = /:\w+/g;
            
            // Инициализация маппинга путей
            this._createRouteMap();
        }
        
        // Инициализация маппинга путей к компонентам
        _createRouteMap() {
            this.routes.forEach(route => {
                const { path, component, redirect } = route;
                // Преобразуем путь с параметрами в регулярное выражение
                const regexPath = path === '*' 
                    ? '.*' 
                    : path.replace(this._paramRegex, param => `([^/]+)`);
                
                this._pathMap.set(new RegExp(`^${regexPath}$`), { component, redirect, originalPath: path });
            });
        }
        
        // Запуск роутера
        start(container) {
            if (typeof window === 'undefined') return;
            
            this.container = typeof container === 'string'
                ? document.querySelector(container)
                : container;
                
            // Обработка первоначального URL
            this._handleInitialUrl();
            
            // Установка слушателей событий в зависимости от режима
            if (this.mode === 'hash') {
                window.addEventListener('hashchange', this._handleHashChange.bind(this));
                window.addEventListener('load', this._handleHashChange.bind(this));
            } else if (this.mode === 'history') {
                // Перехват кликов по ссылкам для использования History API
                document.addEventListener('click', this._handleLinkClick.bind(this));
                window.addEventListener('popstate', this._handlePopState.bind(this));
            }
            
            return this;
        }
        
        // Обработка начального URL при инициализации
        _handleInitialUrl() {
            const currentPath = this.getCurrentPath();
            this.push(currentPath);
        }
        
        // Обработка изменения хеша в URL
        _handleHashChange() {
            const currentPath = this.getCurrentPath();
            this._handleRouteChange(currentPath);
        }
        
        // Обработка изменения URL при использовании History API
        _handlePopState() {
            const currentPath = this.getCurrentPath();
            this._handleRouteChange(currentPath);
        }
        
        // Перехват кликов по ссылкам для использования History API
        _handleLinkClick(e) {
            // Находим ближайший элемент A
            let target = e.target;
            while (target && target.tagName !== 'A') {
                target = target.parentNode;
            }
            
            // Если это не ссылка или внешняя ссылка, не обрабатываем
            if (!target || 
                target.getAttribute('target') === '_blank' || 
                target.getAttribute('rel') === 'external' ||
                target.getAttribute('href').startsWith('http')) {
                return;
            }
            
            // Предотвращаем стандартное действие браузера
            e.preventDefault();
            
            // Получаем путь из ссылки
            const path = target.getAttribute('href');
            this.push(path);
        }
        
        // Получение текущего пути в зависимости от режима
        getCurrentPath() {
            if (typeof window === 'undefined') return '/';
            
            let path;
            if (this.mode === 'hash') {
                // В hash-режиме убираем # из URL
                path = window.location.hash.slice(1);
            } else {
                // В history-режиме используем pathname
                path = window.location.pathname.replace(this.base, '');
            }
            
            // Убедимся, что путь начинается с /
            return path.startsWith('/') ? path : `/${path}`;
        }
        
        // Обработка изменения маршрута
        _handleRouteChange(path) {
            // Находим совпадающий маршрут
            const matchedRoute = this._findRoute(path);
            
            if (!matchedRoute) {
                console.error(`[AtomicRouter] No match found for path: ${path}`);
                // Если есть маршрут для 404, используем его
                const notFoundRoute = this._findRoute('*');
                if (notFoundRoute) {
                    this._activateRoute(notFoundRoute);
                }
                return;
            }
            
            // Если маршрут содержит redirect, выполняем перенаправление
            if (matchedRoute.route.redirect) {
                this.replace(matchedRoute.route.redirect);
                return;
            }
            
            this._activateRoute(matchedRoute);
        }
        
        // Поиск маршрута, соответствующего пути
        _findRoute(path) {
            for (const [regex, route] of this._pathMap.entries()) {
                const matches = path.match(regex);
                
                if (matches) {
                    // Извлекаем параметры из пути
                    const params = {};
                    const pathParams = route.originalPath.match(this._paramRegex) || [];
                    
                    // Заполняем объект params значениями из пути
                    pathParams.forEach((param, index) => {
                        const paramName = param.slice(1); // удаляем : из начала
                        params[paramName] = matches[index + 1]; // индекс + 1, т.к. первое совпадение - весь путь
                    });
                    
                    // Извлекаем параметры запроса из URL
                    const query = {};
                    const searchParams = new URLSearchParams(window.location.search);
                    for (const [key, value] of searchParams.entries()) {
                        query[key] = value;
                    }
                    
                    return {
                        path,
                        route,
                        params,
                        query,
                        fullPath: `${path}${window.location.search}`
                    };
                }
            }
            
            return null;
        }
        
        // Активация маршрута
        _activateRoute(matchedRoute) {
            const previousRoute = this.currentRoute;
            this.currentRoute = matchedRoute;
            
            // Хук перед переходом
            if (this.beforeEach) {
                this.beforeEach(matchedRoute, previousRoute, () => {
                    this._updateContent(matchedRoute);
                    
                    // Хук после перехода
                    if (this.afterEach) {
                        this.afterEach(matchedRoute, previousRoute);
                    }
                });
            } else {
                this._updateContent(matchedRoute);
                
                // Хук после перехода
                if (this.afterEach) {
                    this.afterEach(matchedRoute, previousRoute);
                }
            }
        }
        
        // Обновление содержимого при переходе на новый маршрут
        _updateContent(route) {
            // Вызываем компонент маршрута или функцию рендеринга
            if (route.route.component) {
                if (typeof route.route.component === 'function') {
                    // Если компонент - функция, вызываем её
                    route.route.component(route);
                } else {
                    // Иначе предполагаем, что это компонент AtomicReact
                    if (this.container) {
                        // Очищаем контейнер
                        this.container.innerHTML = '';
                        // Монтируем компонент
                        route.route.component.mount(this.container);
                    }
                }
            }
        }
        
        // Переход по указанному пути
        push(path) {
            if (typeof window === 'undefined') return;
            
            if (this.mode === 'hash') {
                window.location.hash = path;
            } else {
                window.history.pushState({}, '', this.base + path);
                this._handleRouteChange(path);
            }
        }
        
        // Замена текущего маршрута
        replace(path) {
            if (typeof window === 'undefined') return;
            
            if (this.mode === 'hash') {
                const i = window.location.href.indexOf('#');
                window.location.replace(
                    window.location.href.slice(0, i >= 0 ? i : 0) + '#' + path
                );
            } else {
                window.history.replaceState({}, '', this.base + path);
                this._handleRouteChange(path);
            }
        }
        
        // Переход назад
        back() {
            window.history.back();
        }
        
        // Переход вперед
        forward() {
            window.history.forward();
        }
        
        // Переход на определенное количество шагов
        go(n) {
            window.history.go(n);
        }
    }
    
    // Функция для создания роутера
    function createRouter(options) {
        return new Router(options);
    }
    
    return {
        createRouter
    };
})();
