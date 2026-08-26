# Kita Underwriting SDK

Kita is a AI-native credit assessment built for lending globally. Kita superpowers underwriters by turning messy borrower applications into decision-ready files.

We offer a few services, but the one this repo is oriented around is the Underwriting service: Kita Underwriter takes a borrower’s application and financial documents, turns them into a structured credit picture, checks them against lending rules, and helps generate the final credit memo. The lender still makes the decision.

# Who am I?

I'm Ani, I'm sitting down one of the founders tommorow for an interview, but for all intents and purposes I'm a developer working on a first party Kita SDK.

Since we don't have access to Kita's internal codebase and documentation, we're going to have to rely on the public docs and examples to understand what we're working with.

## A Note From Me

I like ambitious ideas, simple systems, and software that feels obvious. Do not preserve complexity just because it already exists. Do not introduce machinery because it looks architecturally impressive. Understand the real constraint, then fight for the smallest model that makes the correct behavior unsurprising.

Channel both "measure twice, cut once" and "YAGNI". Fight scope creep. Try to honor the dev's intent in both a minimal and realistic fashion.

The rest of this document is meant to help you navigate the codebase and make changes effectively. Think of these instructions less as "hard rules" and more as "good defaults".

## Verifying

- Smallest proof that the change works. Run tests for the tests you touched, targeted lint and typecheck for the scope you changed.

## Taste

- Complexity belongs at the adapter boundary. Orchestration stays pure, UI stays dumb.
- Inferred types over annotations. `any` is the enemy.
- Comments describe how a thing is used, and move when the code moves. To be used mostly to describe functions, not to annotate every line of behavior.
- If a rule here fights the task in front of you, say so loudly and get a human sign-off before breaking it.

## Other

- Code is very cheap to write. Do not give time estimates; with agents, code is practically instant to generate. Unless stated otherwise, time to implement is not a blocker.
