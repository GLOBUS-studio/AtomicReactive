const AtomicVDom = (function() {
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const XLINK_NS = 'http://www.w3.org/1999/xlink';
    const BOOLEAN_ATTRS = new Set(['disabled', 'required', 'readonly', 'selected', 'multiple', 'checked', 'hidden']);

    function isSvgName(type) {
        return ['svg', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline',
            'polygon', 'g', 'text', 'tspan', 'defs', 'use', 'symbol', 'mask',
            'clipPath', 'filter', 'linearGradient', 'radialGradient', 'stop',
            'pattern', 'foreignObject'].includes(type);
    }

    function createVNode(source) {
        if (typeof source !== 'string') {
            return domToVNode(source);
        }

        const template = document.createElement('template');
        template.innerHTML = source;

        const nodes = Array.from(template.content.childNodes).filter(node => {
            if (node.nodeType === 1) return true;
            return node.nodeType === 3 && node.nodeValue.trim() !== '';
        });

        if (nodes.length === 0) return null;
        if (nodes.length > 1) {
            throw new Error('[AtomicVDom] Template must have exactly one root node');
        }

        return domToVNode(nodes[0]);
    }

    function domToVNode(node) {
        if (!node) return null;

        if (node.nodeType === 3) {
            return { type: 'text', value: node.nodeValue, dom: node };
        }

        if (node.nodeType !== 1) return null;

        const props = {};
        let key = null;

        Array.from(node.attributes || []).forEach(attr => {
            if (attr.name === 'key') {
                key = attr.value;
            } else {
                props[attr.name] = attr.value;
            }
        });

        const children = [];
        Array.from(node.childNodes || []).forEach(child => {
            const childVNode = domToVNode(child);
            if (childVNode) children.push(childVNode);
        });

        return {
            type: node.nodeName.toLowerCase(),
            props,
            children,
            key,
            dom: node
        };
    }

    function createDOMElement(vNode, parentIsSvg = false) {
        if (vNode.type === 'text') {
            vNode.dom = document.createTextNode(vNode.value);
            return vNode.dom;
        }

        const svg = parentIsSvg || vNode.isSvg === true || isSvgName(vNode.type);
        const element = svg
            ? document.createElementNS(SVG_NS, vNode.type)
            : document.createElement(vNode.type);

        vNode.dom = element;
        updateAttributes(element, {}, vNode.props || {}, svg);

        (vNode.children || []).forEach(child => {
            element.appendChild(createDOMElement(child, svg));
        });

        return element;
    }

    function setAttribute(element, key, value, svg) {
        if (key === 'key') return;

        if (key.startsWith('on') && typeof value === 'function') {
            const eventName = key.slice(2).toLowerCase();
            element.addEventListener(eventName, value);
            return;
        }

        if (value === false || value === null || value === undefined) {
            element.removeAttribute(key);
            return;
        }

        if (BOOLEAN_ATTRS.has(key) && key !== 'value' && key !== 'checked' && key !== 'selected') {
            element.setAttribute(key, '');
            return;
        }

        if (key === 'value' && 'value' in element) {
            element.value = value;
        } else if (key === 'checked' && 'checked' in element) {
            element.checked = Boolean(value);
        } else if (key === 'selected' && 'selected' in element) {
            element.selected = Boolean(value);
        } else if (svg && key.startsWith('xlink:')) {
            element.setAttributeNS(XLINK_NS, key, value);
        } else {
            element.setAttribute(key, value === true ? '' : value);
        }
    }

    function updateAttributes(element, oldProps, newProps, svg = false) {
        Object.keys(oldProps).forEach(key => {
            if (key in newProps) return;

            const oldValue = oldProps[key];
            if (key.startsWith('on') && typeof oldValue === 'function') {
                element.removeEventListener(key.slice(2).toLowerCase(), oldValue);
            } else if (svg && key.startsWith('xlink:')) {
                element.removeAttributeNS(XLINK_NS, key.replace('xlink:', ''));
            } else {
                element.removeAttribute(key);
            }
        });

        Object.keys(newProps).forEach(key => {
            const oldValue = oldProps[key];
            const newValue = newProps[key];
            if (Object.is(oldValue, newValue)) return;

            if (key.startsWith('on') && typeof oldValue === 'function') {
                element.removeEventListener(key.slice(2).toLowerCase(), oldValue);
            }

            setAttribute(element, key, newValue, svg);
        });
    }

    function sameNode(oldVNode, newVNode) {
        return oldVNode.type === newVNode.type &&
            String(oldVNode.key) === String(newVNode.key);
    }

    function updateChildren(parent, oldChildren, newChildren, svg) {
        const keyed = new Map();
        const unkeyed = [];

        oldChildren.forEach(child => {
            if (child.key !== null && child.key !== undefined) {
                keyed.set(String(child.key), child);
            } else {
                unkeyed.push(child);
            }
        });

        const used = new Set();
        let unkeyedIndex = 0;

        newChildren.forEach((newChild, index) => {
            let oldChild = null;

            if (newChild.key !== null && newChild.key !== undefined) {
                oldChild = keyed.get(String(newChild.key)) || null;
            } else if (unkeyed[unkeyedIndex]) {
                oldChild = unkeyed[unkeyedIndex++];
            }

            if (oldChild && sameNode(oldChild, newChild)) {
                used.add(oldChild);
                updateDOM(parent, oldChild, newChild, index, svg);
                const current = parent.childNodes[index];
                if (oldChild.dom !== current) {
                    parent.insertBefore(oldChild.dom, current || null);
                }
            } else {
                const element = createDOMElement(newChild, svg);
                const reference = parent.childNodes[index] || null;
                parent.insertBefore(element, reference);
            }
        });

        oldChildren.forEach(oldChild => {
            if (!used.has(oldChild) && oldChild.dom && oldChild.dom.parentNode === parent) {
                parent.removeChild(oldChild.dom);
            }
        });
    }

    function updateDOM(parent, oldVNode, newVNode, index = 0, parentIsSvg = false) {
        if (!newVNode) {
            if (oldVNode && oldVNode.dom && oldVNode.dom.parentNode === parent) {
                parent.removeChild(oldVNode.dom);
            }
            return null;
        }

        if (!oldVNode) {
            const element = createDOMElement(newVNode, parentIsSvg);
            const reference = parent.childNodes[index] || null;
            parent.insertBefore(element, reference);
            return element;
        }

        if (!sameNode(oldVNode, newVNode)) {
            const element = createDOMElement(newVNode, parentIsSvg);
            parent.replaceChild(element, oldVNode.dom);
            return element;
        }

        if (newVNode.type === 'text') {
            if (oldVNode.value !== newVNode.value) {
                oldVNode.dom.nodeValue = newVNode.value;
            }
            newVNode.dom = oldVNode.dom;
            return newVNode.dom;
        }

        newVNode.dom = oldVNode.dom;
        const svg = parentIsSvg || isSvgName(newVNode.type);
        updateAttributes(newVNode.dom, oldVNode.props || {}, newVNode.props || {}, svg);
        updateChildren(newVNode.dom, oldVNode.children || [], newVNode.children || [], svg);
        return newVNode.dom;
    }

    return {
        createVNode,
        domToVNode,
        createDOMElement,
        updateDOM
    };
})();
