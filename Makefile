# Frontend-only targets. The full workflow (frontend + backend) lives in ../Makefile.
#
#   make run        Vite dev server on :5173 (start the backend first: cd ../back && make run)
#   make build      typecheck + production build into ../back/web/dist
#   make typecheck  TypeScript check
#   make e2e        browser end-to-end test (backend must be running)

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
