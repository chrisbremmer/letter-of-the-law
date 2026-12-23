# Decisions

- Phases 0 and 1 run together: they do not depend on each other until the contracts are written.
- Commits use a GitHub no-reply address, so no personal email appears in a public repo.
- three 0.187.0, not 0.188.0: the newer one was two days old.
- Performance runs take a GPU lock, so parallel agents do not distort each other's numbers.
