# Virtual DOM

The virtual DOM lives in `js/virtual-dom.js`. It is intentionally small: parse HTML into a tree, create DOM nodes, and patch an old tree into a new tree.

## VNode shape

```js
{
    type: 'div',
    props: { class: 'card' },
    children: [
        { type: 'text', value: 'Hello', dom: TextNode },
        { type: 'button', props: { 'data-id': '1' }, children: [], key: '1', dom: HTMLButtonElement }
    ],
    key: null,
    dom: HTMLDivElement
}
```

Fields:

- `type`: tag name, or `text` for text nodes.
- `props`: attribute map. Event handlers appear as `onclick` style keys when created programmatically.
- `children`: child VNodes.
- `key`: explicit stable identity.
- `dom`: the actual DOM node attached to this VNode.

`dom` is mutable state. It lets the patcher reuse nodes without a separate lookup table.

## Parsing HTML

```js
const vnode = AtomicVDom.createVNode('<div class="x">Hello</div>');
```

`createVNode`:

1. Accepts a DOM node directly or an HTML string.
2. Parses strings with a `<template>` element.
3. Ignores whitespace-only text nodes.
4. Requires exactly one root element.
5. Converts the root with `domToVNode`.

Errors:

- no root returns `null`;
- more than one root throws `Template must have exactly one root node`.

This is why every component template must have one root element.

## DOM to VNode

`domToVNode` walks the DOM recursively:

- text nodes become `{ type: 'text', value, dom }`;
- element nodes become `{ type: tag, props, children, key, dom }`;
- `key` is removed from props and stored separately;
- comments and other node types are ignored.

This function is used for server-rendered markup and for components created over existing DOM.

## Creating elements

```js
const element = AtomicVDom.createDOMElement(vnode);
```

The function:

1. Creates a text node or an element.
2. Chooses `createElementNS` for SVG tags.
3. Applies attributes.
4. Recursively creates children.
5. Stores the DOM node on the VNode.

SVG detection covers common tags such as `svg`, `path`, `rect`, `circle`, `g`, `defs`, and `linearGradient`. It is a fixed list, not a full namespace-aware parser.

## Attributes and events

`setAttribute` handles:

- event keys starting with `on` and holding functions;
- boolean attributes such as `disabled` and `checked`;
- `value`, `checked`, and `selected` properties;
- `xlink:` attributes in SVG;
- `true` as an empty attribute;
- `false`, `null`, and `undefined` as removal.

`updateAttributes` removes old attributes and listeners that are absent from the new props, then applies changed values.

Event listeners are compared by function identity. A new inline function on each render removes the old listener and adds the new one.

## Patching

```js
const root = AtomicVDom.updateDOM(parent, oldVNode, newVNode, index);
```

Cases:

### No new VNode

Remove the old DOM node.

### No old VNode

Create a new DOM node and insert it at `index`.

### Different type or key

Create a new DOM node and replace the old one. No attempt is made to reuse the subtree.

### Text node

Update `nodeValue` when the value differs.

### Same element

1. Reuse the DOM node.
2. Patch attributes.
3. Reconcile children.

## Child reconciliation

```js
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
```

Key points:

- keyed children are matched by `String(key)`;
- identity also requires the same tag name through `sameNode`;
- unkeyed children are matched by order;
- unused old children are removed;
- moved keyed nodes are inserted before the node currently at the target index.

This is not the longest increasing subsequence algorithm used by production frameworks. It is simpler and can move more nodes than necessary.

## Keyed versus unkeyed

Keyed:

```html
<li v-for="item in state.items" :key="item.id">{{ item.text }}</li>
```

Stable identity follows the item. Reordering reuses nodes.

Unkeyed:

```html
<li v-for="item in state.items">{{ item.text }}</li>
```

Identity follows position. Inserting at the front changes every node's content and can lose input state.

Use keys for lists that can reorder, insert, or delete.

## Events after patching

The renderer calls `AtomicReact.bindEvents(component.id)` after a patch. `bindEvents` walks the new DOM and attaches handlers from `data-atomic-*` attributes.

The event binder stores one handler per event type per element and removes the previous one before adding a new one. This prevents duplicate listeners after repeated renders.

## Known limits

- One root node per template.
- No fragments.
- No component VNodes inside the diff. Components own their own host elements.
- No async rendering or concurrent mode.
- No transition hooks inside the diff.
- The SVG tag list is fixed.
- The diff is not optimised for large lists.
- Text nodes are compared by value, not by identity.
- Some attributes have property special cases; most are plain attributes.

## Exercise

Open `tests/js/virtual-dom.test.js` and find the keyed reconciliation test. Draw the old and new child arrays, then trace:

1. which old nodes enter the keyed map;
2. which new nodes find a match;
3. which nodes are moved;
4. which nodes are removed;
5. which nodes are created.

Repeat for the unkeyed test and compare the number of DOM operations.

## Next step

Read [PHP backend](06-php-backend.md) to see how the same rendered markup can come from a server.
