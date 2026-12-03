const AtomicStore = (function() {
    function clone(value) {
        if (typeof structuredClone === 'function') {
            try {
                return structuredClone(value);
            } catch (error) {
                // Fall through to JSON clone for values structuredClone rejects.
            }
        }
        return JSON.parse(JSON.stringify(value));
    }

    function createStore(options = {}) {
        const mutations = options.mutations || {};
        const actions = options.actions || {};
        const subscribers = new Set();
        let state = clone(options.state || {});

        function notify() {
            subscribers.forEach(callback => callback(state));
        }

        function commit(type, payload) {
            const mutation = mutations[type];
            if (typeof mutation !== 'function') {
                throw new Error(`Unknown mutation: ${type}`);
            }
            mutation(state, payload);
            notify();
        }

        function dispatch(type, payload) {
            const action = actions[type];
            if (typeof action !== 'function') {
                return Promise.reject(new Error(`Unknown action: ${type}`));
            }
            return Promise.resolve(action({
                state,
                commit,
                dispatch
            }, payload));
        }

        function subscribe(callback) {
            subscribers.add(callback);
            return () => subscribers.delete(callback);
        }

        function replaceState(nextState) {
            state = clone(nextState);
            notify();
        }

        function getState() {
            return state;
        }

        return {
            getState,
            commit,
            dispatch,
            subscribe,
            replaceState
        };
    }

    function connectStore(component, store, mapStateToProps, mapActionsToProps) {
        const update = () => {
            if (mapStateToProps) {
                Object.assign(component.state, mapStateToProps(store.getState()));
            }
        };

        if (mapActionsToProps) {
            Object.assign(component.methods, mapActionsToProps(store));
        }

        component._storeUnsubscribe = store.subscribe(update);
        update();
        return component;
    }

    return {
        createStore,
        connectStore
    };
})();
