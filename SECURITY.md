# Security policy

AtomicReact is an educational project. It is not audited and is not intended for production use.

## Supported versions

There is no production support window. The `main` branch is the only maintained version. Security fixes are applied when they improve the teaching value or protect people running the examples.

## Reporting a vulnerability

Report defects privately:

- Open a GitHub security advisory on the repository.
- Or contact GLOBUS.studio through https://globus.studio.

Include:

- affected file and version;
- steps to reproduce;
- expected and actual behaviour;
- impact;
- a suggested fix if you have one.

Do not publish working exploit details before the maintainers respond.

## Scope

In scope:

- code execution through the template compiler;
- cross-site scripting in rendering paths;
- CSRF bypasses;
- authentication bypasses;
- session handling defects;
- path traversal or unsafe file access;
- denial of service in the batch endpoint;
- hydration state tampering with a security impact.

Out of scope:

- missing production features;
- missing rate limiting in a local demo;
- hardcoded demo credentials;
- browser support gaps;
- issues that require an already compromised server;
- social engineering.

## Known limitations

The repository documents its own weaknesses:

- templates compile through `new Function`, which requires `unsafe-eval`;
- `v-if` hides nodes but leaves them in the DOM;
- `v-model` does not cover checkbox and radio inputs;
- the PHP auth module is not production hardened;
- brute-force counters are session-scoped;
- login timing can reveal whether a username exists;
- tokens are stored in the session and compared as strings;
- the batch endpoint skips CSRF when authentication is required;
- state scripts are visible to the client.

Read [docs/08-security.md](docs/08-security.md) for the full discussion.

## Safe use

- Run examples on localhost.
- Use throwaway credentials.
- Never commit `config/users.json`.
- Never expose the endpoints on the public internet without an independent review.
- Never serialize secrets for hydration.
- Treat every template as trusted code.

## Disclosure

The maintainers will acknowledge a report, investigate it, and publish a fix or a written explanation. There is no bug bounty.
