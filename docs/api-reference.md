# API reference

This reference covers the public surface that is exercised by the test suite. It is not a stability promise. The project is educational and the API may change.

## AtomicReact

### Component creation

```js
AtomicReact.defineComponent(options);
```

Options:

| Key | Type | Notes |
|---|---|---|
| `id` | string | Generated if omitted |
| `template` | string | Single root node |
| `data` | object or function | Function is called once per definition |
| `props` | object | Plain object, not reactive |
| `methods` | object | Bound to the component instance |
| `computed` | object | Requires `component-lifecycle.js` |
| `lifecycle` | object | Lifecycle hooks |

```js
AtomicReact.createComponent(id, initialState, methods);
AtomicReact.createComponent(id, template, state, methods, lifecycle, computed);
```

The first form uses existing DOM with the given id. The second form creates a template component and reuses an existing element if present.

### Registry and mounting

```js
AtomicReact.getComponent(id);
AtomicReact.getComponents();
AtomicReact.mount(componentOrId, target);
```

`getComponent` returns `null` for an unknown id. `mount` returns the component or `null`.

### State updates

```js
AtomicReact.updateComponent(id, newState);
AtomicReact.updateComponentHTML(id, html);
```

`updateComponent` calls `setState`. `updateComponentHTML` patches the component with new HTML.

### Store and router

```js
AtomicReact.createStore(options);
AtomicReact.getStore();
AtomicReact.setStore(store);

AtomicReact.createRouter(options);
AtomicReact.getRouter();
AtomicReact.setRouter(router);
```

`createStore` and `createRouter` return `null` if the optional module is not loaded.

### Server calls

```js
AtomicReact.sendToServer(componentId, action, params);
AtomicReact.sendBatchToServer(requests);
AtomicReact.getCsrfToken();
```

`sendToServer` returns a promise for parsed JSON. It rejects on HTTP errors.

`getCsrfToken` reads `meta[name="csrf-token"]` or `input[name="csrf_token"]`.

### Events and plugins

```js
AtomicReact.bindEvents(componentId);

AtomicReact.directives.add(name, directive);
AtomicReact.directives.get(name);

AtomicReact.use(plugin, options);
```

A plugin is a function or an object with an `install(AtomicReact, options)` method.

### Module references

```js
AtomicReact.VDom;
AtomicReact.Renderer;
AtomicReact.Lifecycle;
AtomicReact.Store;
AtomicReact.Router;
```

These are snapshots taken when `atomic.js` loads. They are `null` when the module is absent.

## Component instance

```js
component.id;
component.template;
component.state;
component.props;
component.methods;
component.computed;
component.element;
component.lifecycle;

component.render();
component.mount(target);
component.setState(newState);
component.destroy();
component.connectToStore(mapState, mapActions);
```

`render` returns the component. `destroy` returns `null`. `setState` returns the component.

## AtomicReactive

```js
AtomicReactive.reactive(target);
AtomicReactive.ref(value);
AtomicReactive.computed(getter);
AtomicReactive.watch(source, callback, options);
AtomicReactive.effectWrap(fn, options);
```

`computed` returns an object with a `value` getter.

`watch` returns a stop function. The supported option is `immediate`.

`effectWrap` returns an effect with `active`, `deps`, `scheduler`, and `stop()`.

## AtomicLifecycle

```js
AtomicLifecycle.createLifecycle(hooks);
AtomicLifecycle.initComponent(component);
AtomicLifecycle.scheduleRender(component);
AtomicLifecycle.destroyComponent(component);
```

Lifecycle hooks:

```text
beforeCreate
created
beforeMount
mounted
beforeUpdate
updated
beforeRender
afterRender
beforeDestroy
destroyed
```

## AtomicVDom

```js
AtomicVDom.createVNode(source);
AtomicVDom.domToVNode(node);
AtomicVDom.createDOMElement(vNode, parentIsSvg);
AtomicVDom.updateDOM(parent, oldVNode, newVNode, index, parentIsSvg);
```

`createVNode` accepts a DOM node or an HTML string. It returns `null` for empty input and throws for multiple roots.

## AtomicRenderer

```js
AtomicRenderer.renderComponent(component);
AtomicRenderer.renderTemplate(templateString, data);
AtomicRenderer.createTemplateFunction(templateString, scopeKeys);
AtomicRenderer.preprocessDirectives(templateString);
AtomicRenderer.escapeHtml(value);
```

`renderTemplate` returns an HTML string. `renderComponent` patches the component element and returns HTML.

## AtomicStore

```js
AtomicStore.createStore(options);
AtomicStore.connectStore(component, store, mapState, mapActions);

store.getState();
store.commit(type, payload);
store.dispatch(type, payload);
store.subscribe(callback);
store.replaceState(nextState);
```

`commit` is synchronous. `dispatch` returns a promise. `subscribe` returns an unsubscribe function.

## AtomicRouter

```js
AtomicRouter.createRouter(options);
AtomicRouter.Router;

router.start(container);
router.stop();
router.push(path);
router.navigate(path);
router.replace(path);
router.back();
router.forward();
router.go(step);
router.subscribe(callback);
router.getCurrentPath();
router.currentRoute;
```

Route options: `path`, `component`, `redirect`.

Router options: `mode`, `base`, `routes`, `beforeEach`, `afterEach`.

## AtomicForms

```js
AtomicForms.createBinding(component, formSelector);
AtomicForms.createForm(component, options);
AtomicForms.validateForm(form, formData);
AtomicForms.displayFormErrors(form, errors);
AtomicForms.clearFormErrors(form);
```

`createForm` options: `formSelector`, `fields`, `onSubmit`, `onValidate`.

## AtomicI18n

```js
AtomicI18n.t(key, params);
AtomicI18n.translate(key, params);
AtomicI18n.setLocale(locale, options);
AtomicI18n.getLocale();
AtomicI18n.setFallbackLocale(locale);
AtomicI18n.loadLocaleMessages(locale, path);
AtomicI18n.addLocaleMessages(locale, data);
AtomicI18n.plural(count, key, params);
AtomicI18n.formatDate(value, options);
AtomicI18n.formatNumber(value, options);
AtomicI18n.formatCurrency(value, currency, options);
```

`setLocale` returns a promise. `loadLocaleMessages` fetches `${path}/${locale}.json`.

## AtomicStyles

```js
AtomicStyles.createStyles(componentId, styles);
AtomicStyles.removeStyles(componentId);
AtomicStyles.applyStyles(element, componentId);
AtomicStyles.objectToCss(object, selector);
AtomicStyles.css(strings, ...values);
AtomicStyles.addGlobalStyles(styles);
AtomicStyles.generateClassName(componentId, localName);
AtomicStyles.style(object);
AtomicStyles.mergeStyles(...objects);
```

`createStyles` returns `{ styleElement, getClassName }`.

## AtomicAnimate

```js
AtomicAnimate.animations;
AtomicAnimate.enter(element, animation, done);
AtomicAnimate.leave(element, animation, done);
AtomicAnimate.createTransition(options);
AtomicAnimate.animateSwitch(oldElement, newElement, animation, container, callback);
AtomicAnimate.registerAnimation(name, enterFn, leaveFn);
AtomicAnimate.animateList(container, items, template, animation, keyFn);
```

Built-in presets: `fade`, `slide`, `zoom`, `bounceIn`.

## AtomicHydration

```js
AtomicHydration.serializeState(state);
AtomicHydration.deserializeState(element);
AtomicHydration.hydrateComponent(id, options);
AtomicHydration.hydrateAll(options);
```

`hydrateComponent` options: `template`, `methods`, `lifecycle`.

## AtomicSSR

```js
AtomicSSR.renderToString(component, options);
AtomicSSR.renderAppToString(app);
AtomicSSR.expressMiddleware();
AtomicSSR.getRenderer(loader);
AtomicSSR.getHydration(loader);
```

`renderToString` options: `hydrate`, `loadRenderer`, `loadHydration`.

## PHP: AtomicComponent

```php
new AtomicComponent($props = [], $initialState = []);
$component->render();
$component->setState($newState);
$component->getState();
$component->getId();
$component->getProps();
$component->setTemplate($template);
$component->getTemplate();
$component->getJSMethods();
$component->toHTML();
```

## PHP: AtomicReact

```php
AtomicReact::init($config = null);
AtomicReact::setBasePath($path);
AtomicReact::getBasePath();
AtomicReact::setBaseUrl($url);
AtomicReact::getBaseUrl();
AtomicReact::registerComponent($component);
AtomicReact::getComponent($id);
AtomicReact::syncComponent($component);
AtomicReact::handleAjaxRequest($data = null);
AtomicReact::verifyCsrfToken($data);
AtomicReact::getAllHeaders();
AtomicReact::generateCsrfToken();
AtomicReact::checkPhpCompatibility();
AtomicReact::renderClientLib();
AtomicReact::renderFullLib();
AtomicReact::renderModules($modules = []);
```

`renderModules` keys:

```text
store
router
i18n
styles
animations
forms
hydration
```

## PHP: AtomicPHPHandler

```php
AtomicPHPHandler::executeMethod($componentId, $method, $params = [], $context = null);
AtomicPHPHandler::executeBatch($batch, $batchLimit = 20, $timeLimit = 30);
```

## PHP: AtomicComponentWithHandlers

Extends `AtomicComponent`. Overrides `generateJS()` to wrap methods that have a matching `handle<Method>` PHP method.

## PHP: AtomicAuth

```php
AtomicAuth::init($options = []);
AtomicAuth::login($username, $password);
AtomicAuth::logout($token);
AtomicAuth::validateToken($token);
AtomicAuth::checkPermission($permission, $token = null);
AtomicAuth::protectHandler($handler, $permission = null);
AtomicAuth::hashPassword($password);
AtomicAuth::addUser($username, $password, $roles = [], $tokenTTL = 3600);
AtomicAuth::saveUsersToFile($filePath);
AtomicAuth::loadUsersFromFile($filePath);
AtomicAuth::createAuthHandler();
```

## PHP: AtomicReactConfig

```php
AtomicReactConfig::getBaseUrl();
AtomicReactConfig::autodetectBasePath();
AtomicReactConfig::getConfig();
```

## Constants

`ATOMIC_DISABLE_CSRF` disables CSRF verification when defined and truthy.

## Return conventions

- JavaScript constructors and mutators usually return the component, store, or router.
- `destroy` returns `null`.
- Missing modules return `null` from facade factories.
- PHP AJAX errors are returned as JSON, not thrown to the browser.
- PHP methods throw `Exception` on invalid input or missing components.

## Compatibility

- Node.js 20 or newer for tests and SSR.
- PHP 7.2 or newer.
- Modern browsers with `Proxy`, `fetch`, and `queueMicrotask`.
- No IE support.
- No ESM import support for browser modules.
