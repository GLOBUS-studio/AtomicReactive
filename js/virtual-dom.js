const AtomicVDom = (function() {
    // Создание виртуального узла из html строки или DOM узла
    function createVNode(nodeOrHtml) {
        if (typeof nodeOrHtml === 'string') {
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = nodeOrHtml;
            // Шаблон может начинаться с пробелов/переводов строк
            const first = Array.from(tempDiv.childNodes).find(node =>
                node.nodeType === 1 || (node.nodeType === 3 && node.nodeValue.trim() !== '')
            );
            return domToVNode(first || tempDiv.firstChild);
        } else {
            return domToVNode(nodeOrHtml);
        }
    }
    
    // Преобразование DOM узла в виртуальный узел
    function domToVNode(domNode) {
        if (!domNode) return null;
        if (domNode.nodeType !== 1 && domNode.nodeType !== 3) return null;
        
        if (domNode.nodeType === 3) {
            return { type: 'text', value: domNode.nodeValue, dom: domNode };
        }
        
        const vNode = {
            type: domNode.nodeName.toLowerCase(),
            props: {},
            children: [],
            dom: domNode,
            key: null
        };
        
        // Копирование атрибутов
        Array.from(domNode.attributes || []).forEach(attr => {
            if (attr.name === 'key') {
                vNode.key = attr.value;
            } else {
                vNode.props[attr.name] = attr.value;
            }
        });
        
        // Рекурсивное создание дочерних vNode
        Array.from(domNode.childNodes || []).forEach(child => {
            const childVNode = domToVNode(child);
            if (childVNode) {
                vNode.children.push(childVNode);
            }
        });
        
        return vNode;
    }
    
    // Создание DOM элемента из виртуального узла с поддержкой SVG
    function createDOMElement(vNode) {
        if (vNode.type === 'text') {
            const textNode = document.createTextNode(vNode.value);
            vNode.dom = textNode;
            return textNode;
        }
        
        // Проверяем, является ли узел SVG элементом
        const isSvg = vNode.isSvg === true ||
                      vNode.type === 'svg' || 
                      (typeof AtomicSVGSupport !== 'undefined' && 
                       AtomicSVGSupport.isSVGTag(vNode.type));
                       
        let element;
        
        if (isSvg) {
            // Создаем элемент с SVG-неймспейсом
            element = document.createElementNS('http://www.w3.org/2000/svg', vNode.type);
            
            // Применяем атрибуты с учетом особенностей SVG
            for (const [key, value] of Object.entries(vNode.props || {})) {
                if (key === 'key') continue; // Пропускаем служебный атрибут key
                
                // Обработка SVG-специфичных атрибутов
                if (key.startsWith('xlink:')) {
                    element.setAttributeNS('http://www.w3.org/1999/xlink', key, value);
                } else {
                    // Некоторые атрибуты в SVG должны быть в camelCase
                    const adjustedKey = key.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
                    element.setAttribute(adjustedKey, value);
                }
            }
        } else {
            // Создаем обычный HTML элемент
            element = document.createElement(vNode.type);
            
            // Применяем атрибуты
            for (const [key, value] of Object.entries(vNode.props || {})) {
                if (key.startsWith('on') && typeof value === 'function') {
                    const eventName = key.substring(2).toLowerCase();
                    element.addEventListener(eventName, value);
                } else if (key === 'key') {
                    // Пропускаем служебный атрибут key
                    continue;
                } else if (value === false || value === null || value === undefined) {
                    // Пропускаем false/null/undefined атрибуты
                    continue;
                } else if (value === true) {
                    // Булевы атрибуты без значения
                    element.setAttribute(key, '');
                } else {
                    element.setAttribute(key, value);
                }
            }
        }
        
        // Создание дочерних элементов с учетом SVG-контекста
        (vNode.children || []).forEach(childVNode => {
            // Если родитель - SVG, то и дочерние элементы тоже SVG
            if (isSvg && childVNode.type !== 'text') {
                childVNode.isSvg = true;
            }
            
            const childElement = createDOMElement(childVNode);
            element.appendChild(childElement);
        });
        
        vNode.dom = element;
        return element;
    }
    
    // Основной алгоритм согласования (diff)
    function updateDOM(parent, oldVNode, newVNode, index = 0) {
        // Если новый узел отсутствует - удаляем старый
        if (!newVNode) {
            if (oldVNode && oldVNode.dom && oldVNode.dom.parentNode === parent) {
                parent.removeChild(oldVNode.dom);
            }
            return;
        }
        
        // Если старый узел отсутствует - добавляем новый
        if (!oldVNode) {
            const newElement = createDOMElement(newVNode);
            if (parent.childNodes[index]) {
                parent.insertBefore(newElement, parent.childNodes[index]);
            } else {
                parent.appendChild(newElement);
            }
            return;
        }
        
        // Если узлы разных типов - заменяем старый на новый
        if (oldVNode.type !== newVNode.type) {
            const newElement = createDOMElement(newVNode);
            parent.replaceChild(newElement, oldVNode.dom);
            return;
        }
        
        // Для текстовых узлов просто обновляем содержимое
        if (newVNode.type === 'text') {
            if (oldVNode.value !== newVNode.value) {
                oldVNode.dom.nodeValue = newVNode.value;
            }
            newVNode.dom = oldVNode.dom;
            return;
        }
        
        // Обновляем DOM-элемент для нового узла
        newVNode.dom = oldVNode.dom;
        
        // Обновляем атрибуты
        updateAttributes(oldVNode.dom, oldVNode.props || {}, newVNode.props || {});
        
        const oldChildren = oldVNode.children || [];
        const newChildren = newVNode.children || [];
        const container = oldVNode.dom;
        const used = new Set();
        
        newChildren.forEach((newChild, i) => {
            let oldChild = null;
            
            if (newChild.key !== null && newChild.key !== undefined) {
                oldChild = oldChildren.find(child => 
                    !used.has(child) && String(child.key) === String(newChild.key)
                ) || null;
            } else if (oldChildren[i] && !used.has(oldChildren[i]) &&
                       (oldChildren[i].key === null || oldChildren[i].key === undefined)) {
                oldChild = oldChildren[i];
            }
            
            if (oldChild) {
                used.add(oldChild);
                updateDOM(container, oldChild, newChild, i);
                
                // Восстанавливаем порядок после перестановки
                const reference = container.childNodes[i] || null;
                if (oldChild.dom !== reference) {
                    container.insertBefore(oldChild.dom, reference);
                }
            } else {
                const newElement = createDOMElement(newChild);
                const reference = container.childNodes[i] || null;
                container.insertBefore(newElement, reference);
            }
        });
        
        // Удаляем старые узлы, которых нет в новом дереве
        oldChildren.forEach(oldChild => {
            if (!used.has(oldChild) && oldChild.dom && oldChild.dom.parentNode === container) {
                container.removeChild(oldChild.dom);
            }
        });
    }
    
    // Обновление атрибутов DOM элемента с учетом SVG
    function updateAttributes(element, oldProps, newProps) {
        // Проверка на SVG-элемент
        const isSvg = element.namespaceURI === 'http://www.w3.org/2000/svg';
        
        // Удаляем старые атрибуты, которых нет в новом узле
        for (const [key, value] of Object.entries(oldProps)) {
            if (!(key in newProps)) {
                if (key.startsWith('on') && typeof value === 'function') {
                    const eventName = key.substring(2).toLowerCase();
                    element.removeEventListener(eventName, value);
                } else if (isSvg && key.startsWith('xlink:')) {
                    element.removeAttributeNS('http://www.w3.org/1999/xlink', key.replace('xlink:', ''));
                } else {
                    element.removeAttribute(key);
                }
            }
        }
        
        // Добавляем/обновляем новые атрибуты
        for (const [key, value] of Object.entries(newProps)) {
            // Пропускаем "key" атрибут, это специальное свойство для алгоритма
            if (key === 'key') continue;
            
            if (oldProps[key] !== value) {
                if (key.startsWith('on')) {
                    const eventName = key.substring(2).toLowerCase();
                    if (typeof value !== 'function') {
                        element.setAttribute(key, value);
                    } else {
                        if (typeof oldProps[key] === 'function') {
                            element.removeEventListener(eventName, oldProps[key]);
                        }
                        element.addEventListener(eventName, value);
                    }
                } else if (isSvg && key.startsWith('xlink:')) {
                    // SVG-специфичные атрибуты с неймспейсом
                    element.setAttributeNS('http://www.w3.org/1999/xlink', key, value);
                } else {
                    // Обработка булевых атрибутов
                    if (value === true) {
                        element.setAttribute(key, '');
                    } else if (value === false || value === null || value === undefined) {
                        element.removeAttribute(key);
                    } else {
                        element.setAttribute(key, value);
                    }
                }
            }
        }
    }
    
    return {
        createVNode,
        domToVNode,
        createDOMElement,
        updateDOM
    };
})();
