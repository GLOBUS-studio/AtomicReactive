# Exercises

These exercises are ordered by difficulty. Each one has a goal, a starting point, and acceptance criteria. The repository enforces 100% line and function coverage for JavaScript and 100% line and method coverage for PHP, so new code needs tests.

Run the full suite before and after each exercise:

```bash
npm test
npm run test:php
```

## 1. Trace a reactive update

**Goal:** explain the full path from a state write to a DOM update.

**Starting point:** `tests/js/atomic.test.js`, `js/reactive.js`, `js/component-lifecycle.js`, `js/client-renderer.js`.

**Task:** add a comment block to `docs/architecture.md` or to your notes with the exact call chain for:

```js
component.state.count++;
```

Include `track`, `trigger`, scheduler, `render`, `createVNode`, `updateDOM`, and `bindEvents`.

**Acceptance:** the chain names every function and explains why the render is asynchronous.

## 2. Add a computed value

**Goal:** practice explicit computed values.

**Starting point:** `examples/simple-counter.js`.

**Task:** add a computed `parity` value that returns `even` or `odd`. Render it in the template. Add a test in `tests/js/atomic.test.js` that reads `component.computed.parity.value` or the rendered text.

**Acceptance:** the computed value updates after `setState`, and the test covers both branches.

## 3. Make `v-if` remove nodes

**Goal:** compare hiding and unmounting.

**Starting point:** `js/client-renderer.js`, `js/virtual-dom.js`.

**Task:** add a `v-remove` directive or an option that removes the node instead of setting `display: none`. Keep `v-if` behaviour unchanged for compatibility. Add tests for:

- node removed when the condition is false;
- node recreated when the condition becomes true;
- event bindings still work after recreation.

**Acceptance:** the new behaviour has tests and documentation. Existing tests still pass.

This is a design exercise. A removal-based directive interacts with the current HTML-to-VNode compiler. Expect to change more than one line.

## 4. Add checkbox support to `v-model`

**Goal:** extend the compiler and event handler.

**Starting point:** `js/client-renderer.js`, `js/atomic.js` (`__atomic_update`).

**Task:** support:

```html
<input type="checkbox" v-model="state.accepted">
```

The update handler must read `checked` and write a boolean. Add a test with jsdom.

**Acceptance:** text input behaviour is unchanged, checkbox behaviour is covered, and the limitation note in the README is updated.

## 5. Fix a keyed list bug

**Goal:** understand reconciliation.

**Starting point:** `js/virtual-dom.js`, `tests/js/virtual-dom.test.js`.

**Task:** write a failing test for this sequence:

1. Render `[A, B, C]`.
2. Render `[C, A, B]`.
3. Check node identity and text content.

If the current implementation passes, add a case that fails, such as moving a keyed node while inserting a new node at the front. Then fix the algorithm without breaking existing tests.

**Acceptance:** the new test fails before the fix and passes after it. Explain the number of DOM moves in a comment.

## 6. Add `v-else`

**Goal:** extend the template compiler.

**Starting point:** `js/client-renderer.js`.

**Task:** support:

```html
<p v-if="state.ok">OK</p>
<p v-else>Not OK</p>
```

Decide how the compiler finds the sibling. Document the limitation if the pair must be adjacent. Add tests for both branches and for a non-adjacent sibling.

**Acceptance:** the implementation is documented, tested, and does not break `v-if`.

## 7. Add a route 404 fallback

**Goal:** improve the router.

**Starting point:** `js/router.js`.

**Task:** when no route matches, activate a configurable fallback component instead of logging an error. Add tests for:

- wildcard route present;
- wildcard route absent;
- redirect loop protection.

**Acceptance:** no infinite redirect. The fallback is documented in `docs/04-state-and-routing.md`.

## 8. Add request cancellation

**Goal:** handle stale AJAX responses.

**Starting point:** `js/atomic.js`, `sendToServer`.

**Task:** allow a caller to pass an `AbortSignal`. Reject with a clear error on abort. Add a test using a stubbed `fetch`.

**Acceptance:** the test covers success, HTTP error, and abort. The API reference is updated.

## 9. Harden the login flow

**Goal:** apply the security notes.

**Starting point:** `auth.php`, `tests/php/AuthTest.php`.

**Task:** implement at least three improvements:

- regenerate the session id after successful login;
- rate limit across sessions using a file or cache;
- compare token hashes instead of raw tokens;
- reduce username timing differences;
- add a maximum token lifetime.

Add PHPUnit tests for each change. Do not weaken existing tests.

**Acceptance:** tests prove the new behaviour. The security notes list what remains unsafe.

## 10. Add input validation to `setState`

**Goal:** prevent arbitrary state writes from the client.

**Starting point:** `AtomicReact.php`, `php-handlers.php`.

**Task:** introduce an allowlist of writable state keys per component, or a validation method on `AtomicComponent`. Reject unknown keys. Add tests for allowed and rejected writes.

**Acceptance:** existing examples still work after adding explicit allowlists. The behaviour is documented in `docs/06-php-backend.md`.

## 11. Replace `new Function` with a tiny parser

**Goal:** understand the cost of CSP-safe templates.

**Starting point:** `js/client-renderer.js`.

**Task:** implement a minimal parser for text interpolation only. Keep directives out of scope. Add a feature flag so the old compiler remains available for comparison.

**Acceptance:** the parser handles escaped text, malformed expressions, and nested braces. The README and template docs explain the tradeoff.

This is the hardest exercise. A correct answer is a small parser with a clear grammar, not a second regex pile.

## 12. Add a teaching example

**Goal:** explain one concept end to end.

**Starting point:** `examples/`.

**Task:** create a new runnable example for one topic:

- computed values;
- keyed lists;
- store actions;
- route guards;
- hydration;
- CSRF flow.

Include a short `README` in the example folder or a section in the docs. The example must run with `npm run dev` or `php -S localhost:8000`.

**Acceptance:** the example is linked from the README, has a clear learning goal, and does not require new dependencies.

## Review checklist

For any exercise:

- [ ] The change is small and focused.
- [ ] A test fails before the change.
- [ ] The test passes after the change.
- [ ] Coverage stays at the enforced threshold.
- [ ] The docs describe the new behaviour.
- [ ] The tradeoff is named, not hidden.
- [ ] No em dashes in prose. Use plain hyphens.
- [ ] No new runtime dependency without a strong reason.

## Suggested course assessment

Ask students to submit:

1. A one-page design note with the problem and the chosen tradeoff.
2. A failing test and the fix.
3. A short demo.
4. A review of one other student's change.

This catches understanding better than a multiple-choice quiz.
