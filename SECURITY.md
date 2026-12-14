# Security Policy

## Reporting a Vulnerability

If you discover a security issue, abuse vector, or vulnerability in **Tiboverse**, please **do not** disclose it in a public GitHub issue or pull request.

Instead, report it privately via **GitHub Security Advisories** (`Security` tab → `Report a vulnerability` on this repository) or by contacting the maintainer directly.

Please include:

- A clear description of the vulnerability and potential impact
- Steps to reproduce or a minimal proof of concept
- Any suggested remediation

## Scope & Safeguards

Tiboverse uses:

- GitHub OAuth (`read:user`) with HMAC-SHA256 signed `HttpOnly` session cookies
- Strict same-origin (`Origin` / `Referer` / `Sec-Fetch-Site`) CSRF checks
- Server-side `sharp` WebP decoding, dimension bounds, alpha flattening, and EXIF/metadata stripping
- Rate limiting, per-user open PR caps, global queue caps, and optional Cloudflare Turnstile + Upstash Redis protection

Thank you for helping keep Tiboverse safe for everyone.
