# Security Policy

## Scope

Tools and Agent Skills in this repository execute local CLI workflows on your machine under your own accounts and permissions.

## Safety Principles

- **No secrets in repositories or chat**: Never commit API keys, session cookies, tokens, or personal credentials.
- **Least-privilege execution**: Skills should default to read-only or workspace-scoped sandboxes and escalate permissions only when explicitly needed and approved by the user.
- **Human-in-the-loop redlines**: Paid/metered external runs, external writes/publishing, and irreversible operations (`git push`, bulk deletes, system changes) require explicit user approval.

## Reporting a Vulnerability

If you discover a security issue (such as command injection, unsafe default permissions, or accidental credential exposure), please do not post exploit details in a public issue. Use GitHub's private vulnerability reporting on this repository or contact the maintainer via GitHub.
