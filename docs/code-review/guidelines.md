# PR Review Guidelines

## PR title and description

- Use `type: Subject` or `type(scope): Subject`. Valid types are `build`,
  `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `style`,
  `test`, `meta`, `license`, and `revert`.
- Start the subject with a capitalized imperative verb, keep it within 70
  characters, and omit a trailing period.
- Explain what changed and why. Describe how the author verified the change
  and include affected platforms when behavior differs by operating system.
  Link a related issue and include screenshots when relevant.
- Treat a title that violates these rules, an empty description, or an
  unchanged description template as a merge blocker. Assess the PR title
  and description. Individual commit messages are outside this review scope.

## Electron and TypeScript

- Trace changes through the Electron entry point, window creation, and
  application lifecycle. Check startup, relaunch, child windows, and cleanup
  when the change affects them.
- Check window preferences, navigation, session or permission handling, and
  IPC boundaries where changed. Verify that remote content cannot gain
  privileged Electron or Node access and that sensitive data stays within
  its intended boundary.
- Check platform and architecture assumptions in paths, Electron binaries,
  packaging, signing, installers, and distribution workflows. Check existing
  configurations and installs when defaults or configuration keys change.
- Prefer readable, focused functions and existing helpers. Preserve useful
  TypeScript types at external boundaries and check error handling for failed
  asynchronous operations.
- Assess whether the change has verification that exercises the behavior,
  including relevant failure paths. Where verification requires a packaged app
  or a specific platform, identify the exact manual check and target.
