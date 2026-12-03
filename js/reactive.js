const AtomicReactive = (function() {
    const ITERATE_KEY = Symbol('iterate');
    const targetMap = new WeakMap();
    const proxyCache = new WeakMap();
    const pendingLength = new WeakSet();
    let activeEffect = null;
    let shouldTrack = true;

    function isObject(value) {
        return value !== null && typeof value === 'object';
    }

    function canObserve(value) {
        if (!isObject(value)) return false;
        if (Array.isArray(value)) return true;
        const tag = Object.prototype.toString.call(value);
        return tag === '[object Object]';
    }

    function track(target, key) {
        if (!activeEffect || !shouldTrack) return;

        let depsMap = targetMap.get(target);
        if (!depsMap) {
            targetMap.set(target, (depsMap = new Map()));
        }

        let deps = depsMap.get(key);
        if (!deps) {
            depsMap.set(key, (deps = new Set()));
        }

        deps.add(activeEffect);
        activeEffect.deps.push(deps);
    }

    function trigger(target, key, type = 'set') {
        if (key === 'length' && pendingLength.has(target)) {
            pendingLength.delete(target);
            return;
        }

        const depsMap = targetMap.get(target);
        if (!depsMap) return;

        const effects = new Set();
        const addEffects = (deps) => {
            if (!deps) return;
            deps.forEach(effect => effects.add(effect));
        };

        addEffects(depsMap.get(key));

        if (type === 'add' || type === 'delete') {
            addEffects(depsMap.get(ITERATE_KEY));
        }

        if (Array.isArray(target) && key !== 'length' && isIndex(key)) {
            addEffects(depsMap.get('length'));
        }

        effects.forEach(effect => {
            if (!effect.active) return;
            if (effect.scheduler) {
                effect.scheduler();
            } else {
                effect();
            }
        });
    }

    function isIndex(key) {
        return typeof key === 'string' && /^(0|[1-9]\d*)$/.test(key);
    }

    function reactive(target) {
        if (!canObserve(target) || target.__isReactive) {
            return target;
        }

        const cached = proxyCache.get(target);
        if (cached) return cached;

        const proxy = new Proxy(target, {
            get(raw, key, receiver) {
                if (key === '__isReactive') return true;

                if (Array.isArray(raw) && key === 'length') {
                    track(raw, 'length');
                } else {
                    track(raw, key);
                }

                const result = Reflect.get(raw, key, receiver);
                return canObserve(result) ? reactive(result) : result;
            },

            set(raw, key, value, receiver) {
                const isArray = Array.isArray(raw);
                const hadKey = isArray
                    ? isIndex(key) && Number(key) < raw.length
                    : Object.prototype.hasOwnProperty.call(raw, key);
                const oldValue = raw[key];
                const oldLength = isArray ? raw.length : 0;
                const result = Reflect.set(raw, key, value, receiver);
                const changed = !Object.is(oldValue, value) || !hadKey;

                if (changed) {
                    if (isArray && isIndex(key) && Number(key) >= oldLength && key !== 'length') {
                        pendingLength.add(raw);
                        queueMicrotask(() => pendingLength.delete(raw));
                    }

                    trigger(raw, key, hadKey ? 'set' : 'add');
                }

                return result;
            },

            deleteProperty(raw, key) {
                const hadKey = Object.prototype.hasOwnProperty.call(raw, key);
                const result = Reflect.deleteProperty(raw, key);
                if (hadKey && result) {
                    trigger(raw, key, 'delete');
                }
                return result;
            },

            has(raw, key) {
                track(raw, key);
                return Reflect.has(raw, key);
            },

            ownKeys(raw) {
                track(raw, Array.isArray(raw) ? 'length' : ITERATE_KEY);
                return Reflect.ownKeys(raw);
            }
        });

        proxyCache.set(target, proxy);
        return proxy;
    }

    function effectWrap(fn, options = {}) {
        const effect = function() {
            if (!effect.active) return undefined;

            const previousEffect = activeEffect;
            const previousTrack = shouldTrack;

            activeEffect = effect;
            shouldTrack = true;
            effect.deps.length = 0;

            try {
                return fn();
            } finally {
                activeEffect = previousEffect;
                shouldTrack = previousTrack;
            }
        };

        effect.active = true;
        effect.deps = [];
        effect.scheduler = options.scheduler;

        effect.stop = function() {
            effect.active = false;
            effect.deps.forEach(deps => deps.delete(effect));
            effect.deps.length = 0;
        };

        if (!options.lazy) {
            effect();
        }

        return effect;
    }

    function computed(getter) {
        let value;
        let dirty = true;
        let computedObject = null;

        const effect = effectWrap(() => {
            value = getter();
            dirty = false;
        }, {
            lazy: true,
            scheduler: () => {
                if (dirty) return;
                dirty = true;
                if (computedObject) {
                    trigger(computedObject, 'value');
                }
            }
        });

        computedObject = {
            get value() {
                if (dirty) {
                    effect();
                }
                track(computedObject, 'value');
                return value;
            }
        };

        return computedObject;
    }

    function ref(value) {
        const refObject = {
            get value() {
                track(refObject, 'value');
                return value;
            },
            set value(newValue) {
                if (Object.is(value, newValue)) return;
                value = newValue;
                trigger(refObject, 'value');
            }
        };

        return refObject;
    }

    function traverse(value, seen = new Set()) {
        if (!isObject(value) || seen.has(value)) {
            return value;
        }

        seen.add(value);

        if (Array.isArray(value)) {
            for (let i = 0; i < value.length; i++) {
                traverse(value[i], seen);
            }
        } else {
            for (const key of Object.keys(value)) {
                traverse(value[key], seen);
            }
        }

        return value;
    }

    function watch(source, callback, options = {}) {
        const getter = typeof source === 'function'
            ? source
            : () => traverse(source);

        let oldValue;
        let cleanup = null;
        let job = null;

        const onCleanup = (fn) => {
            cleanup = fn;
        };

        const effect = effectWrap(() => getter(), {
            lazy: true,
            scheduler: () => {
                if (job) job();
            }
        });

        const run = () => {
            const newValue = getter();

            if (cleanup) {
                cleanup();
                cleanup = null;
            }

            callback(newValue, oldValue, onCleanup);
            oldValue = newValue;
        };

        job = run;
        oldValue = effect();

        if (options.immediate) {
            run();
        }

        return () => {
            effect.stop();
            if (cleanup) {
                cleanup();
                cleanup = null;
            }
        };
    }

    return {
        reactive,
        ref,
        computed,
        watch,
        effectWrap
    };
})();
