# Third-party notices and licenses

Runtime frontend dependencies (`frontend/package.json`):

- React / React DOM 19 — MIT
- hls.js ^1.7.5 — Apache-2.0
- lucide-react ^0.468.0 — ISC
- zod ^4.1.0 — MIT
- @react-three/fiber, @react-three/drei, three, gsap — MIT / Apache-2.0 as declared by their packages
- @fontsource/barlow-condensed and @fontsource/dm-sans — SIL Open Font License 1.1; full license texts are shipped in `frontend/public/licenses/` and served at `/licenses/`

Runtime backend dependencies (`requirements-render.txt` / `pyproject.toml`):

- FastAPI, Starlette, Pydantic, Uvicorn, httpx, python-multipart — MIT / BSD-3-Clause as declared by their distributions
- psycopg 3 — LGPL-3.0 (used as a library)
- Pillow — HPND
- NumPy — BSD-3-Clause
- OpenCV (opencv-python-headless) — Apache-2.0
- scikit-learn — BSD-3-Clause
- pandas — BSD-3-Clause

Development/test tooling: pytest, ruff, Vitest, Playwright, TypeScript, Vite,
Prettier, jsdom, Testing Library, axe-core — MIT / Apache-2.0 / BSD as declared
by their packages.

This repository's own code is MIT (see root `LICENSE`). No new dependency was
added in this cycle. Dependency license texts are available from the installed
packages; no license obligations were removed. Verify transitive licenses with
your standard SBOM tooling before distribution.
