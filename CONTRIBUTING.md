# Contributing

AtomicReact is an educational project. Contributions are welcome when they improve the code, the tests, or the teaching material.

## Before you start

- Read [README.md](README.md) and [docs/README.md](docs/README.md).
- Check existing issues and pull requests.
- For a large change, open an issue first and describe the learning goal.
- Keep the project small. A smaller implementation is usually a better teacher.

## Ground rules

- No build step, bundler, ESM entry point, or TypeScript.
- No runtime npm dependencies.
- Browser modules remain classic scripts.
- Modules load before `atomic.js`.
- Public API changes need documentation and tests.
- PHP changes need PHPUnit coverage.
- JavaScript changes need Node test runner coverage.
- No CI pipeline is configured by request. Run checks locally.
- No em dashes in prose, comments, or documentation. Use plain hyphens.

## Local checks

```bash
npm install
npm test

composer install
npm run test:php
```

The JavaScript suite enforces 100% line and function coverage for `js/**/*.js`. The PHP suite reports 100% line and method coverage. Do not lower the thresholds to make a change pass.

Syntax checks:

```bash
php -l AtomicReact.php
php -l auth.php
php -l php-handlers.php
```

## Style

JavaScript:

- 4 spaces, single quotes, semicolons.
- `const` and `let`, never `var`.
- Keep modules as IIFEs that return a public object.
- Use `console.error` for recoverable errors.
- Prefer explicit names over abbreviations.
- Keep functions small enough to read on one screen.

PHP:

- 4 spaces.
- `camelCase` for methods, `PascalCase` for classes.
- Escape output at the boundary.
- Throw exceptions for invalid input.
- Do not add a framework or a dependency for a small task.

Docs:

- Prefer short paragraphs and runnable snippets.
- Name tradeoffs explicitly.
- Do not present educational code as production ready.
- Link to the relevant test or source file.
- No em dashes.

Tests:

- One behaviour per test.
- A test name should state the contract.
- Prefer a failing test before the fix.
- Use jsdom only where a DOM is required.
- Clean up timers, DOM nodes, and subscriptions.

## Adding a module

1. Create `js/your-module.js` as an IIFE with a top-level `const`.
2. Export only the public functions.
3. Add a CommonJS export only if the module is useful in Node.js tests or SSR.
4. Add a test file in `tests/js/`.
5. Document the module in `README.md`, `docs/api-reference.md`, and the relevant lesson.
6. Load it before `atomic.js` in examples.
7. Do not add it to the facade unless the facade needs it.

## Changing the template compiler

Template changes affect security and compatibility. Include:

- the exact syntax added or changed;
- how the compiler represents it;
- escaping behaviour;
- a test for malformed input;
- a note about CSP impact;
- a note about `v-for` and nested markup.

## Changing PHP endpoints

Include:

- request shape;
- response shape;
- authentication and CSRF behaviour;
- error behaviour;
- a test for invalid JSON, missing fields, and unauthorized access;
- a note in [docs/06-php-backend.md](docs/06-php-backend.md).

## Commit messages

Use clear imperative subjects:

```text
Add checkbox support to v-model
Fix keyed diff when moving the last child
Document the PHP session registry
```

Avoid vague subjects such as `fixes` or `update`.

## Pull request checklist

- [ ] The change has a single purpose.
- [ ] Tests fail before the change and pass after it.
- [ ] Coverage thresholds still pass.
- [ ] Documentation is updated.
- [ ] The security impact is stated, even when it is "none".
- [ ] No new runtime dependency.
- [ ] No build step.
- [ ] No em dashes.
- [ ] No generated files or editor settings.

## Reporting bugs

Include:

- browser and version;
- Node.js and PHP versions;
- the smallest template or PHP component that reproduces the issue;
- the expected result;
- the actual result;
- console output and stack trace.

## License

By contributing, you agree that your contribution is licensed under the MIT License.
