const AtomicDevTools = (function() {
    // Флаг включения инструментов разработчика
    let enabled = false;
    let panelContainer = null;
    let selectedComponentId = null;
    let componentHistory = {};
    
    // Ограничение количества записей в истории каждого компонента
    const MAX_HISTORY_LENGTH = 20;
    
    // Инициализация инструментов разработчика
    function init() {
        if (enabled) return;
        enabled = true;
        
        // Создаем панель инструментов
        createDevPanel();
        
        // Перехватываем обновления компонентов
        patchComponentUpdates();
        
        console.info('[AtomicDevTools] Developer tools initialized');
    }
    
    // Создание панели инструментов разработчика
    function createDevPanel() {
        // Создаем контейнер панели
        panelContainer = document.createElement('div');
        panelContainer.className = 'atomic-devtools';
        panelContainer.style.cssText = `
            position: fixed;
            bottom: 0;
            right: 0;
            width: 400px;
            height: 400px;
            background: rgba(30, 30, 30, 0.95);
            color: #fff;
            border-top-left-radius: 8px;
            box-shadow: 0 0 10px rgba(0,0,0,0.5);
            z-index: 999999;
            display: flex;
            flex-direction: column;
            font-family: monospace;
            font-size: 12px;
            overflow: hidden;
            transition: height 0.3s, width 0.3s;
        `;
        
        // Создаем заголовок
        const header = document.createElement('div');
        header.className = 'atomic-devtools-header';
        header.style.cssText = `
            padding: 8px;
            background: #333;
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-top-left-radius: 8px;
            cursor: move;
            user-select: none;
        `;
        
        header.innerHTML = `
            <div style="font-weight: bold;">AtomicReact DevTools</div>
            <div>
                <button class="atomic-devtools-btn atomic-devtools-minimize">_</button>
                <button class="atomic-devtools-btn atomic-devtools-close">×</button>
            </div>
        `;
        
        // Содержимое
        const content = document.createElement('div');
        content.className = 'atomic-devtools-content';
        content.style.cssText = `
            display: flex;
            flex: 1;
            overflow: hidden;
        `;
        
        // Список компонентов
        const componentList = document.createElement('div');
        componentList.className = 'atomic-devtools-components';
        componentList.style.cssText = `
            width: 150px;
            border-right: 1px solid #444;
            overflow-y: auto;
            padding: 8px;
        `;
        
        // Панель с информацией о компоненте
        const componentInfo = document.createElement('div');
        componentInfo.className = 'atomic-devtools-info';
        componentInfo.style.cssText = `
            flex: 1;
            overflow-y: auto;
            display: flex;
            flex-direction: column;
        `;
        
        const componentTabs = document.createElement('div');
        componentTabs.className = 'atomic-devtools-tabs';
        componentTabs.style.cssText = `
            display: flex;
            background: #2a2a2a;
        `;
        componentTabs.innerHTML = `
            <div class="atomic-devtools-tab active" data-tab="state">State</div>
            <div class="atomic-devtools-tab" data-tab="props">Props</div>
            <div class="atomic-devtools-tab" data-tab="events">Events</div>
            <div class="atomic-devtools-tab" data-tab="history">History</div>
        `;
        
        const tabContent = document.createElement('div');
        tabContent.className = 'atomic-devtools-tab-content';
        tabContent.style.cssText = `
            flex: 1;
            padding: 8px;
            overflow-y: auto;
        `;
        
        componentInfo.appendChild(componentTabs);
        componentInfo.appendChild(tabContent);
        
        content.appendChild(componentList);
        content.appendChild(componentInfo);
        
        // Стили для кнопок
        const style = document.createElement('style');
        style.textContent = `
            .atomic-devtools-btn {
                background: none;
                border: none;
                color: #fff;
                cursor: pointer;
                padding: 0 5px;
                font-size: 14px;
                line-height: 1;
                border-radius: 3px;
            }
            .atomic-devtools-btn:hover {
                background: rgba(255,255,255,0.2);
            }
            .atomic-devtools-tab {
                padding: 8px 12px;
                cursor: pointer;
                border-right: 1px solid #444;
            }
            .atomic-devtools-tab:hover {
                background: rgba(255,255,255,0.1);
            }
            .atomic-devtools-tab.active {
                background: #444;
                font-weight: bold;
            }
            .atomic-devtools-component-item {
                padding: 5px;
                cursor: pointer;
                border-radius: 3px;
                margin-bottom: 2px;
            }
            .atomic-devtools-component-item:hover {
                background: rgba(255,255,255,0.1);
            }
            .atomic-devtools-component-item.active {
                background: #444;
                font-weight: bold;
            }
            .atomic-devtools-property {
                margin: 2px 0;
            }
            .atomic-devtools-property-key {
                color: #88c0ff;
            }
            .atomic-devtools-property-value {
                color: #ffcc88;
            }
            .atomic-devtools-history-item {
                padding: 5px;
                border-bottom: 1px solid #444;
            }
            .atomic-devtools-timestamp {
                font-size: 10px;
                color: #999;
            }
            .atomic-devtools-diff-add {
                color: #4caf50;
            }
            .atomic-devtools-diff-delete {
                color: #f44336;
            }
            .atomic-devtools-time-travel {
                background: #2196f3;
                border: none;
                color: white;
                padding: 2px 5px;
                font-size: 10px;
                border-radius: 3px;
                cursor: pointer;
                margin-left: 5px;
            }
        `;
        
        panelContainer.appendChild(style);
        panelContainer.appendChild(header);
        panelContainer.appendChild(content);
        
        document.body.appendChild(panelContainer);
        
        // Реализация перетаскивания панели
        let isDragging = false;
        let offsetX, offsetY;
        
        header.addEventListener('mousedown', (e) => {
            isDragging = true;
            offsetX = e.clientX - panelContainer.offsetLeft;
            offsetY = e.clientY - panelContainer.offsetTop;
            
            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
        });
        
        function onMouseMove(e) {
            if (isDragging) {
                panelContainer.style.right = 'auto';
                panelContainer.style.bottom = 'auto';
                panelContainer.style.left = (e.clientX - offsetX) + 'px';
                panelContainer.style.top = (e.clientY - offsetY) + 'px';
            }
        }
        
        function onMouseUp() {
            isDragging = false;
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
        }
        
        // Обработка кликов на кнопках и вкладках
        const minimizeBtn = header.querySelector('.atomic-devtools-minimize');
        const closeBtn = header.querySelector('.atomic-devtools-close');
        
        minimizeBtn.addEventListener('click', () => {
            if (panelContainer.style.height === '32px') {
                panelContainer.style.height = '400px';
                minimizeBtn.textContent = '_';
            } else {
                panelContainer.style.height = '32px';
                minimizeBtn.textContent = '□';
            }
        });
        
        closeBtn.addEventListener('click', () => {
            document.body.removeChild(panelContainer);
            panelContainer = null;
            enabled = false;
        });
        
        // Обработка вкладок
        componentTabs.addEventListener('click', (e) => {
            if (e.target.classList.contains('atomic-devtools-tab')) {
                const activeTab = componentTabs.querySelector('.active');
                if (activeTab) activeTab.classList.remove('active');
                
                e.target.classList.add('active');
                const tabName = e.target.getAttribute('data-tab');
                updateTabContent(tabName);
            }
        });
        
        // Обновляем список компонентов
        updateComponentList();
        
        // Функции для обновления UI
        function updateComponentList() {
            componentList.innerHTML = '';
            
            const components = typeof AtomicReact !== 'undefined' && typeof AtomicReact.getComponents === 'function' 
                ? AtomicReact.getComponents() 
                : {};
                
            if (!components || Object.keys(components).length === 0) {
                componentList.innerHTML = '<div style="color: #888; padding: 10px;">Нет активных компонентов</div>';
                return;
            }
            
            Object.entries(components).forEach(([id, component]) => {
                const item = document.createElement('div');
                item.className = 'atomic-devtools-component-item';
                if (id === selectedComponentId) {
                    item.classList.add('active');
                }
                
                item.textContent = id;
                item.addEventListener('click', () => {
                    selectedComponentId = id;
                    updateComponentList();
                    updateComponentInfo();
                });
                
                componentList.appendChild(item);
            });
        }
        
        function updateComponentInfo() {
            if (!selectedComponentId) return;
            
            const component = typeof AtomicReact !== 'undefined' && typeof AtomicReact.getComponent === 'function' 
                ? AtomicReact.getComponent(selectedComponentId) 
                : null;
                
            if (!component) return;
            
            // Обновляем содержимое активной вкладки
            const activeTab = componentTabs.querySelector('.active');
            if (activeTab) {
                updateTabContent(activeTab.getAttribute('data-tab'));
            }
        }
        
        function updateTabContent(tabName) {
            if (!selectedComponentId) {
                tabContent.innerHTML = '<div style="padding: 20px; text-align: center; color: #888;">Выберите компонент слева</div>';
                return;
            }
            
            const component = typeof AtomicReact !== 'undefined' && typeof AtomicReact.getComponent === 'function' 
                ? AtomicReact.getComponent(selectedComponentId) 
                : null;
                
            if (!component) {
                tabContent.innerHTML = '<div style="padding: 20px; text-align: center; color: #888;">Компонент не найден</div>';
                return;
            }
            
            switch (tabName) {
                case 'state':
                    renderObjectTree(component.state || {}, tabContent);
                    break;
                case 'props':
                    renderObjectTree(component.props || {}, tabContent);
                    break;
                case 'events':
                    renderEvents(component, tabContent);
                    break;
                case 'history':
                    renderHistory(selectedComponentId, tabContent);
                    break;
            }
        }
        
        // Показать информацию о методах компонента
        function renderEvents(component, container) {
            container.innerHTML = '';
            
            if (!component.methods || Object.keys(component.methods).length === 0) {
                container.innerHTML = '<div style="color: #888; padding: 10px;">Нет методов</div>';
                return;
            }
            
            const list = document.createElement('div');
            
            Object.entries(component.methods).forEach(([name, method]) => {
                const item = document.createElement('div');
                item.style.margin = '5px 0';
                item.style.padding = '5px';
                item.style.borderRadius = '3px';
                item.style.cursor = 'pointer';
                
                item.innerHTML = `<span style="color: #8bc34a">${name}</span>`;
                
                item.addEventListener('click', () => {
                    console.log(`[DevTools] Method ${name} of ${selectedComponentId}:`, method);
                    alert(`Метод "${name}" выведен в консоль`);
                });
                
                list.appendChild(item);
            });
            
            container.appendChild(list);
        }
        
        // Отображение истории изменений состояния
        function renderHistory(componentId, container) {
            container.innerHTML = '';
            
            const history = componentHistory[componentId] || [];
            
            if (history.length === 0) {
                container.innerHTML = '<div style="color: #888; padding: 10px;">История изменений пуста</div>';
                return;
            }
            
            const list = document.createElement('div');
            
            history.forEach((entry, index) => {
                const item = document.createElement('div');
                item.className = 'atomic-devtools-history-item';
                
                const timestamp = document.createElement('div');
                timestamp.className = 'atomic-devtools-timestamp';
                timestamp.textContent = new Date(entry.timestamp).toLocaleTimeString();
                
                const diff = document.createElement('div');
                diff.innerHTML = formatStateDiff(entry.prevState, entry.newState);
                
                const timeTravel = document.createElement('button');
                timeTravel.className = 'atomic-devtools-time-travel';
                timeTravel.textContent = 'Вернуться';
                timeTravel.addEventListener('click', () => {
                    const component = AtomicReact.getComponent(componentId);
                    if (component) {
                        component.setState(JSON.parse(JSON.stringify(entry.newState)));
                        alert(`Состояние компонента ${componentId} восстановлено!`);
                    }
                });
                
                timestamp.appendChild(timeTravel);
                
                item.appendChild(timestamp);
                item.appendChild(diff);
                list.appendChild(item);
            });
            
            container.appendChild(list);
        }
        
        // Форматирование различий между состояниями
        function formatStateDiff(prev, curr) {
            const result = [];
            
            // Проверяем изменения в текущем состоянии
            for (const key in curr) {
                if (!(key in prev)) {
                    // Новое свойство
                    result.push(`<div class="atomic-devtools-diff-add">+ ${key}: ${formatValue(curr[key])}</div>`);
                } else if (JSON.stringify(prev[key]) !== JSON.stringify(curr[key])) {
                    // Измененное свойство
                    result.push(`<div class="atomic-devtools-diff-delete">- ${key}: ${formatValue(prev[key])}</div>`);
                    result.push(`<div class="atomic-devtools-diff-add">+ ${key}: ${formatValue(curr[key])}</div>`);
                }
            }
            
            // Проверяем удаленные свойства
            for (const key in prev) {
                if (!(key in curr)) {
                    result.push(`<div class="atomic-devtools-diff-delete">- ${key}: ${formatValue(prev[key])}</div>`);
                }
            }
            
            return result.join('');
        }
        
        // Форматирование значения для отображения
        function formatValue(value) {
            if (value === null) return 'null';
            if (value === undefined) return 'undefined';
            if (typeof value === 'string') return `"${value}"`;
            if (typeof value === 'object') {
                try {
                    return JSON.stringify(value);
                } catch (e) {
                    return '{...}';
                }
            }
            return String(value);
        }
        
        // Рендеринг объекта в виде дерева
        function renderObjectTree(obj, container) {
            container.innerHTML = '';
            
            if (!obj || Object.keys(obj).length === 0) {
                container.innerHTML = '<div style="color: #888; padding: 10px;">Пустой объект</div>';
                return;
            }
            
            const tree = document.createElement('div');
            
            for (const [key, value] of Object.entries(obj)) {
                const row = document.createElement('div');
                row.className = 'atomic-devtools-property';
                
                const valueType = typeof value;
                let displayValue = '';
                
                if (value === null) {
                    displayValue = 'null';
                } else if (value === undefined) {
                    displayValue = 'undefined';
                } else if (valueType === 'object') {
                    displayValue = Array.isArray(value) ? `Array(${value.length})` : '{...}';
                } else if (valueType === 'string') {
                    displayValue = `"${value}"`;
                } else {
                    displayValue = String(value);
                }
                
                row.innerHTML = `
                    <span class="atomic-devtools-property-key">${key}:</span>
                    <span class="atomic-devtools-property-value">${displayValue}</span>
                `;
                
                // Возможность изменять примитивные значения
                if (['string', 'number', 'boolean'].includes(valueType)) {
                    row.style.cursor = 'pointer';
                    row.title = 'Нажмите, чтобы изменить';
                    row.addEventListener('click', () => {
                        const newValue = prompt(`Изменить ${key}:`, value);
                        if (newValue !== null) {
                            try {
                                // Преобразуем введенное значение в правильный тип
                                let typedValue;
                                if (valueType === 'number') {
                                    typedValue = Number(newValue);
                                } else if (valueType === 'boolean') {
                                    typedValue = newValue.toLowerCase() === 'true';
                                } else {
                                    typedValue = newValue;
                                }
                                
                                const component = AtomicReact.getComponent(selectedComponentId);
                                if (component && component.state) {
                                    component.state[key] = typedValue;
                                    updateTabContent('state');
                                }
                            } catch (e) {
                                console.error('Error updating value:', e);
                            }
                        }
                    });
                }
                
                tree.appendChild(row);
                
                // Рекурсивно отображаем вложенные объекты и массивы
                if (valueType === 'object' && value !== null) {
                    row.style.cursor = 'pointer';
                    
                    const nestedContainer = document.createElement('div');
                    nestedContainer.style.paddingLeft = '20px';
                    nestedContainer.style.display = 'none';
                    
                    let isExpanded = false;
                    
                    row.addEventListener('click', (e) => {
                        e.stopPropagation();
                        isExpanded = !isExpanded;
                        
                        if (isExpanded) {
                            nestedContainer.style.display = 'block';
                            renderObjectTree(value, nestedContainer);
                        } else {
                            nestedContainer.style.display = 'none';
                        }
                    });
                    
                    tree.appendChild(nestedContainer);
                }
            }
            
            container.appendChild(tree);
        }
    }
    
    // Перехватываем обновления компонентов для отслеживания изменений
    function patchComponentUpdates() {
        if (typeof AtomicReact === 'undefined') return;
        
        // Сохраняем оригинальный метод setState
        const originalSetState = AtomicReact.Component.prototype.setState;
        
        // Перехватываем метод setState для отслеживания изменений
        AtomicReact.Component.prototype.setState = function(newState) {
            // Сохраняем предыдущее состояние
            const prevState = JSON.parse(JSON.stringify(this.state || {}));
            
            // Вызываем оригинальный метод
            const result = originalSetState.call(this, newState);
            
            // Сохраняем историю изменений
            saveStateHistory(this.id, prevState, this.state);
            
            // Обновляем панель DevTools, если она открыта и выбран этот компонент
            if (enabled && selectedComponentId === this.id && panelContainer) {
                updateComponentInfo();
            }
            
            return result;
        };
    }
    
    // Сохранение истории изменений состояния
    function saveStateHistory(componentId, prevState, newState) {
        if (!componentHistory[componentId]) {
            componentHistory[componentId] = [];
        }
        
        // Добавляем новую запись в историю
        componentHistory[componentId].unshift({
            timestamp: Date.now(),
            prevState,
            newState: JSON.parse(JSON.stringify(newState))
        });
        
        // Ограничиваем размер истории
        if (componentHistory[componentId].length > MAX_HISTORY_LENGTH) {
            componentHistory[componentId] = componentHistory[componentId].slice(0, MAX_HISTORY_LENGTH);
        }
    }
    
    // Публичное API
    return {
        init,
        getHistory: (componentId) => componentHistory[componentId] || []
    };
})();

// Автоматическая инициализация в режиме разработки
if (typeof process === 'undefined' || process.env.NODE_ENV !== 'production') {
    document.addEventListener('DOMContentLoaded', () => {
        AtomicDevTools.init();
    });
}
