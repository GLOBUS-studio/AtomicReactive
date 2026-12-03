/**
 * Модуль для серверного рендеринга компонентов AtomicReact
 * Используется с Node.js
 */
const AtomicSSR = (function() {
    // Зависимости от окружения Node.js
    let jsdom, virtualConsole;
    
    try {
        jsdom = require('jsdom');
        const { JSDOM } = jsdom;
        virtualConsole = new jsdom.VirtualConsole();
    } catch (e) {
        console.error('AtomicSSR требует jsdom. Установите модуль: npm install jsdom');
    }
    
    // Функция для создания симуляции DOM для серверного рендеринга
    function createDOMEnvironment(options = {}) {
        const { url = 'http://localhost', referrer = 'http://localhost', contentType = 'text/html' } = options;
        
        const dom = new jsdom.JSDOM(`<!DOCTYPE html><html><head></head><body></body></html>`, {
            url,
            referrer,
            contentType,
            pretendToBeVisual: true,
            runScripts: 'dangerously',
            virtualConsole
        });
        
        const { window } = dom;
        
        // Устанавливаем глобальные переменные для имитации браузера
        global.window = window;
        global.document = window.document;
        global.navigator = window.navigator;
        global.location = window.location;
        
        // Имитация XMLHttpRequest и fetch
        global.XMLHttpRequest = window.XMLHttpRequest;
        if (!global.fetch) {
            global.fetch = require('node-fetch');
        }
        
        return dom;
    }
    
    // Регистрация компонентов в виртуальном DOM
    function registerComponent(component, container) {
        if (!window || !document) {
            throw new Error('Виртуальный DOM не создан. Вызовите createDOMEnvironment()');
        }
        
        // Создаем контейнер, если его не существует
        const targetElement = container 
            ? (typeof container === 'string' ? document.querySelector(container) : container) 
            : document.body;
            
        if (!targetElement) {
            throw new Error(`Не найден элемент контейнера ${container}`);
        }
        
        // Рендер компонента в виртуальный DOM
        const element = document.createElement('div');
        element.id = component.id || `atomic-ssr-${Date.now()}`;
        targetElement.appendChild(element);
        
        // Монтируем компонент в DOM
        component.mount(element);
        
        return component;
    }
    
    // Рендеринг HTML и сериализация данных
    function renderToString(component) {
        if (!component || !component.element) {
            throw new Error('Недопустимый компонент или компонент не смонтирован');
        }
        
        // Сериализуем состояние компонента для гидратации на клиенте
        const stateScript = AtomicHydration.serializeState(component.state);
        
        // Получаем отрендеренный HTML
        const html = component.element.outerHTML;
        
        // Встраиваем сериализованное состояние
        const result = html.replace('</div>', `${stateScript}</div>`);
        
        return {
            html: result,
            state: component.state
        };
    }
    
    // Рендеринг всего приложения к строке HTML
    function renderAppToString(app, options = {}) {
        const { includeDocType = true, includeHtml = true } = options;
        
        if (!window || !document) {
            throw new Error('Виртуальный DOM не создан. Вызовите createDOMEnvironment()');
        }
        
        // Получаем HTML содержимое страницы
        let html = document.documentElement.outerHTML;
        
        // Добавляем DOCTYPE, если требуется
        if (includeDocType) {
            html = `<!DOCTYPE html>${html}`;
        }
        
        return {
            html: includeHtml ? html : document.body.innerHTML,
            state: app.state
        };
    }
    
    // Очистка после рендеринга
    function cleanup() {
        // Очищаем глобальные объекты
        delete global.window;
        delete global.document;
        delete global.navigator;
        delete global.location;
        delete global.XMLHttpRequest;
    }
    
    // Рендеринг шаблонной строки с данными (упрощенная версия)
    function renderTemplate(template, data) {
        try {
            const keys = Object.keys(data || {}).filter(key => 
                /^[A-Za-z_$][\w$]*$/.test(key)
            );
            const declarations = keys
                .map(key => `const ${key} = data[${JSON.stringify(key)}];`)
                .join('\n');
            const fn = new Function('data', `
                ${declarations}
                return \`${template}\`;
            `);
            return fn(data);
        } catch (e) {
            console.error('Ошибка рендеринга шаблона:', e);
            return '';
        }
    }
    
    // Пример использования с Express.js
    function expressMiddleware(options = {}) {
        return function(req, res, next) {
            res.renderAtomic = function(componentPath, props = {}, renderOptions = {}) {
                try {
                    // Создаем виртуальный DOM
                    const dom = createDOMEnvironment({
                        url: `http://${req.headers.host}${req.url}`,
                        ...options
                    });
                    
                    // Загружаем компонент
                    const Component = require(componentPath);
                    
                    // Создаем экземпляр компонента с данными запроса
                    const component = new Component({
                        ...props,
                        req,
                        res,
                        url: req.url,
                        query: req.query,
                        params: req.params
                    });
                    
                    // Регистрируем и рендерим компонент
                    registerComponent(component);
                    
                    // Получаем HTML для ответа
                    const { html } = renderToString(component);
                    
                    // Отправляем HTML клиенту
                    res.send(html);
                    
                    // Очищаем ресурсы
                    cleanup();
                    
                } catch (error) {
                    // В случае ошибки передаем управление следующему middleware
                    console.error('Ошибка рендеринга:', error);
                    next(error);
                }
            };
            
            next();
        };
    }
    
    return {
        createDOMEnvironment,
        registerComponent,
        renderToString,
        renderAppToString,
        cleanup,
        renderTemplate,
        expressMiddleware
    };
})();

// Экспорт для Node.js
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AtomicSSR;
}
