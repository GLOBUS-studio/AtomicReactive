# Security notes

AtomicReact contains security examples. It is not a security product.

**Do not deploy this repository as is. Do not treat the PHP auth module as a reference implementation for production.**

This page lists the known weaknesses so students can study them instead of copying them.

## Scope

The project demonstrates:

- CSRF tokens and header checks;
- password hashing with `password_hash`;
- session-based bearer tokens;
- role checks;
- brute-force counters;
- HTML escaping in templates;
- state serialization with script-safe JSON escaping.

The project does not provide:

- a threat model for a real deployment;
- a database or user management system;
- secure session storage;
- rate limiting at the edge;
- audit logging;
- secret management;
- content security policy support;
- accessibility guarantees.

## Template code execution

Templates compile through `new Function`. This means:

```js
new Function('state', 'return `...`;');
```

Consequences:

- a strict Content Security Policy without `unsafe-eval` blocks the renderer;
- template source must be trusted;
- expressions are not sandboxed;
- a compromised template can execute arbitrary code in the page;
- server-side rendering also needs dynamic code generation.

If a deployment requires strict CSP, replace the renderer with a parser-based or precompiled renderer.

## XSS

Text interpolation escapes HTML:

```js
escapeHtml(value);
```

But:

- PHP components return raw HTML from `render()`;
- several examples concatenate state into markup without escaping;
- event argument expressions are compiled as code;
- `v-if` hides markup but leaves it in the DOM;
- `innerHTML` is used in fallback rendering paths.

Rules for students:

1. Escape every value that reaches HTML unless it is trusted markup.
2. Prefer `textContent` for user data in JavaScript helpers.
3. Treat component state as untrusted input.
4. Do not put secrets in state that is serialized for hydration.
5. Review every `innerHTML` assignment.

## CSRF

`AtomicReact::verifyCsrfToken` uses `hash_equals` and accepts a body field or header. The token is stored in the session and emitted by `toHTML()`.

Weak points:

- `batch_handler.php` skips CSRF when authentication is required, relying on a bearer token instead;
- `ATOMIC_DISABLE_CSRF` disables the check entirely;
- a token leaked into HTML, logs, or a URL is no longer secret;
- the secure example prints the token in an HTML comment, which is a bad habit even in a demo.

CSRF protection does not replace authentication, authorization, or input validation.

## Authentication

`auth.php` uses bcrypt with cost 12. That part is sound. The surrounding flow has weaknesses:

- brute-force counters are stored in the session, so clearing cookies resets them;
- the login flow returns early for unknown users before `password_verify`, which can leak username existence through timing;
- tokens are stored in the session and compared as plain strings;
- the session id is not regenerated after login;
- tokens include IP and user agent but those values are not enforced on validation;
- there is no token revocation list beyond the session;
- there is no account lockout across sessions or processes;
- `config/users.json` is a flat file with no locking.

The secure example also uses a hardcoded `admin` / `password` pair. Never do that outside a classroom.

## Session and component registry

`registerComponent` writes component class names, props, and state to `$_SESSION`.

Risks:

- state may contain sensitive data;
- the client receives state through AJAX and hydration scripts;
- a session shared across tabs shares component state;
- class names are restored from session data, so the bootstrap file must be trusted;
- there is no expiry or cleanup for component descriptors.

## Batch endpoint

`batch_handler.php`:

- requires POST;
- requires a bearer token by default;
- enforces a count limit;
- enforces a wall-clock time limit inside the batch executor.

It does not:

- limit request body size;
- limit per-user rate;
- isolate failures per tenant;
- validate every action before execution;
- provide idempotency keys.

`setState` trusts params. In a real application, every action needs a validation layer.

## SSR and hydration

- State scripts are visible to the client.
- Hydration does not compare server and client markup.
- A tampered state script becomes component state.
- Serialization escapes script-breaking characters, but it does not encrypt or sign state.
- Do not hydrate data that the user is not allowed to see.

## Denial of service

Potential vectors:

- large templates compiled with `new Function`;
- deeply nested state traversed by `watch`;
- large `v-for` lists reconciled without an optimized diff;
- batch requests that consume the time limit;
- repeated login attempts spread across sessions.

The project does not include production rate limiting.

## Reporting

This is an educational repository. If you find a defect that could affect people who run the examples, report it privately through [GLOBUS.studio](https://globus.studio) or open a GitHub security advisory on the repository.

Do not publish working exploit details before the maintainers respond.

## Classroom checklist

Before using the backend in a class:

1. Run it on localhost only.
2. Use throwaway credentials.
3. Never expose `config/users.json`.
4. Keep `batch_handler.php` authenticated.
5. Explain why the auth module is not production ready.
6. Ask students to write a threat model for one endpoint.
7. Ask students to fix one weakness and add a test.

## Next step

Read [Exercises](09-exercises.md) for implementation tasks, including security-focused ones.
