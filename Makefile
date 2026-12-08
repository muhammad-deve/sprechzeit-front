# Frontend-only targets. The full workflow (frontend + backend) lives in ../Makefile.
#
#   make run        Vite dev server on :8081 (start the backend first: cd ../back && make run)
#   make build      typecheck + production build into ../back/web/dist
#   make typecheck  TypeScript check
#   make e2e        browser end-to-end test against :8081 (both servers running)
#
# The dev server proxies /api, /voices and /ws to the backend on :8080
# (set BACKEND_URL to point elsewhere).

.PHONY: run build typecheck e2e

node_modules: package.json package-lock.json
	npm ci

run: node_modules
	npx vite

build: node_modules
	npm run build

typecheck: node_modules
	npm run typecheck

e2e: node_modules
	npm run test:e2e
