# Coding Standards

These standards apply to everyone who changes this repository — humans and LLM agents alike.

They contain only what needs judgment. Every rule that is always true is checked by a machine, and the check explains itself when it fails.

## Principles

- **Enforced by tooling, not discipline.** A rule that holds without exceptions belongs in a check, not in this document. Unenforced rules are hopes.
- **Conventional tools, uncompromising configuration.** Prefer mainstream tools and set them as strict as possible. Close every way around them.
- **Shift-left.** Catch every error as early as possible. Prefer checks that need no execution over tests, and tests over failures at runtime.
- **One environment.** Development, checks and production use the same pinned versions, so that a result in one place holds in all of them.
- **As few dependencies as possible.** Every dependency needs updates and can be compromised. Write small, self-contained logic yourself and test it. Add a dependency only when writing it would cost quality, e.g. for frameworks, compilers, database drivers and security-critical code.

## Code design

- **Deep modules.** One module per domain, hiding a lot of logic behind a small interface that covers every caller's needs. Everything behind it, including its data, is private. A module publishes as little as possible: its registration and, if other modules need it, an interface with its result types. Entities and implementations stay internal.
- **One slice per use case.** Keep what changes together in one place, and name it after the use case.
- **Business rules in the domain model.** They live with the data they protect, not in the code that handles requests, storage or display.
- **Expected errors are return values.** The type system then forces callers to handle them. Exceptions are for bugs and failures nobody can handle on the spot.
- **Adapters for tool libraries.** Wrap each production dependency that provides a self-contained, replaceable capability. The interface uses only the project's own concepts and offers only what the project uses today. Test it against the real library, so that breaking changes surface before an update is merged. Frameworks that dictate the code's structure stay unwrapped.
- **Ubiquitous language.** One concept, one term, everywhere: code, tests, docs. No synonyms.

## Tests

- **Test the interface.** Assert observable effects — return values, outputs, state visible to callers — never how they come about.
- **Readability first.** A check may be relaxed for tests when that makes them easier to read. Give the reason in the commit message.

## Changes

- **Fix the code, not the checks.** Never weaken or work around a check to get a green result.
- **One change per pull request.** Pull requests are squashed, so its description becomes the commit message on the default branch. It explains why, because the code already shows what.
