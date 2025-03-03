module.exports = {
    "env": {
        "browser": true,
        "es2021": true,
        "node": true
    },
    "extends": "eslint:recommended",
    "parserOptions": {
        "ecmaVersion": 2021,
        "sourceType": "module"
    },
    "rules": {
        "indent": [
            "error",
            4,
            { "SwitchCase": 1 }
        ],
        "linebreak-style": [
            "error",
            "unix"
        ],
        "quotes": [
            "error",
            "single",
            { "allowTemplateLiterals": true }
        ],
        "semi": [
            "error",
            "always"
        ],
        "no-unused-vars": [
            "warn",
            { 
                "vars": "all", 
                "args": "after-used",
                "ignoreRestSiblings": true
            }
        ],
        "no-console": [
            "warn",
            { "allow": ["warn", "error", "info"] }
        ],
        "no-var": "error",
        "prefer-const": "warn",
        "arrow-spacing": "error",
        "no-multiple-empty-lines": [
            "error", 
            { "max": 2, "maxEOF": 1, "maxBOF": 0 }
        ],
        "space-before-function-paren": [
            "error", 
            { 
                "anonymous": "always", 
                "named": "never", 
                "asyncArrow": "always" 
            }
        ],
        "object-curly-spacing": ["error", "always"],
        "array-bracket-spacing": ["error", "never"],
        "comma-dangle": ["error", "never"]
    },
    "globals": {
        "AtomicReact": "readonly",
        "AtomicVDom": "readonly",
        "AtomicStore": "readonly",
        "AtomicRouter": "readonly",
        "AtomicI18n": "readonly",
        "AtomicStyles": "readonly",
        "AtomicForms": "readonly",
        "AtomicAnimate": "readonly",
        "AtomicLifecycle": "readonly",
        "AtomicRenderer": "readonly",
        "AtomicDevTools": "readonly",
        "AtomicHydration": "readonly"
    }
};
