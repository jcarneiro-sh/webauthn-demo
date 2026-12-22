.DEFAULT_GOAL := help
.PHONY: help up down restart reset logs

help: ## Show the commands
	@grep -E '^[a-z]+:.*##' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "make %-9s %s\n", $$1, $$2}'

up: ## Build and start the demo on http://localhost:3000 (Ctrl+C stops it)
	docker compose up --build

down: ## Stop and remove the container (keeps the data)
	docker compose down

restart: down up ## Start again with the same data

reset: ## Stop and delete all users and passkeys
	docker compose down --volumes

logs: ## Follow the server logs from another terminal
	docker compose logs --follow
