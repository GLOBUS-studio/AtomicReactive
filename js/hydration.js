const AtomicHydration = (function() {
    // Список гидратированных компонентов
    const hydratedComponents = new Set();
    
    // Сериализация состояния для передачи с сервера на клиент
    function serializeState(state) {
        try {
            const serializedState = JSON.stringify(state);
            return `<script type="application/json" data-atomic-state>${serializedState}</script>`;
        } catch (error) {
            console.error('Error serializing component state:', error);
            return '';
        }
    }
    
    // Десериализация состояния из DOM
    function deserializeState(componentElement) {
        try {
            const stateScript = componentElement.querySelector('script[data-atomic-state]');
            if (!stateScript) return null;
            
            const serializedState = stateScript.textContent;
            
            // После получения состояния удаляем скрипт из DOM
            stateScript.parentNode.removeChild(stateScript);
            
            return JSON.parse(serializedState);
        } catch (error) {
            console.error('Error deserializing component state:', error);
            return null;
        }
    }
    
    // Гидратация одного компонента
    function hydrateComponent(componentId, options = {}) {
        // Проверяем, не был ли компонент уже гидратирован
        if (hydratedComponents.has(componentId)) {
            return null;
        }
        
        const componentElement = document.getElementById(componentId);
        if (!componentElement) {
            console.error(`[AtomicHydration] Component element not found: ${componentId}`);
            return null;
        }
        
        // Получаем сериализованное состояние из DOM
        const state = deserializeState(componentElement) || {};
        
        // Создаем клиентский компонент с тем же ID и состоянием
        const component = AtomicReact.createComponent(
            componentId,
            options.template || componentElement.innerHTML,
            state,
            options.methods || {},
            options.lifecycle || {}
        );
        
        // Отмечаем компонент как гидратированный
        hydratedComponents.add(componentId);
        
        // Если компонент уже имеет другой экземпляр, уничтожаем его
        const existingComponent = AtomicReact.getComponent(componentId);
        if (existingComponent && existingComponent !== component) {
            existingComponent.destroy();
        }
        
        // Делаем компонент реактивным, но не перерендериваем его,
        // так как он уже отрендерен на сервере
        component.element = componentElement;
        component._vNode = AtomicVDom.domToVNode(componentElement);
        
        // Привязываем события
        AtomicReact.bindEvents(componentId);
        
        // Вызываем хук mounted
        if (component.lifecycle && component.lifecycle.mounted) {
            component.lifecycle.mounted.call(component);
        }
        
        return component;
    }
    
    // Гидратация всех компонентов на странице
    function hydrateAll(options = {}) {
        const componentElements = document.querySelectorAll('[data-atomic-component]');
        const components = [];
        
        componentElements.forEach(element => {
            const componentId = element.id;
            if (!componentId) return;
            
            const component = hydrateComponent(componentId, options);
            if (component) {
                components.push(component);
            }
        });
        
        return components;
    }
    
    // API гидратации
    return {
        serializeState,
        deserializeState,
        hydrateComponent,
        hydrateAll
    };
})();
