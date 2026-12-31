MAKEFLAGS += --silent

# Installs what uv.lock says when it is missing, then runs in .venv: nothing to activate.
RUN := uv run --locked

export ALLURE_RESULTS ?= allure-results
ALLURE_REPORT ?= allure-report

# The same Allure as the CI's, whatever is installed on this machine.
ALLURE_DIR := .github/actions/allure-history
ALLURE := node $(ALLURE_DIR)/node_modules/allure/cli.js

.PHONY: all
all:
	$(error This Makefile is not for compilation)

.PHONY: ruff-check
ruff-check:
	$(RUN) ruff check .

.PHONY: ruff-format-check
ruff-format-check:
	$(RUN) ruff format --check .

.PHONY: mypy-check
mypy-check:
	$(RUN) mypy src/ tests/

.PHONY: update-snapshots
update-snapshots:
	@echo "Running tests (only to update snapshots)..."
	-$(RUN) pytest --snapshot-update

.PHONY: cram-test
cram-test:
ifeq ($(OS),Windows_NT)
	@echo "N A P O L E O N  D I S A P P R O V E S  W I N D O W S"
else
	@echo "Running cram tests..."
	PYTHON="$(CURDIR)/.venv/bin/python" $(RUN) prysk tests/cram/
endif

.PHONY: test
test: cram-test
	@echo "Running tests..."
	$(RUN) pytest --alluredir=$(ALLURE_RESULTS) -vv --hypothesis-show-statistics -n auto --maxprocesses 4 --dist loadfile

.PHONY: install-allure
install-allure:
	npm ci --ignore-scripts --no-audit --no-fund --prefix $(ALLURE_DIR)

.PHONY: generate-allure
generate-allure: install-allure
	@echo "Generating Allure report..."
	$(ALLURE) generate $(ALLURE_RESULTS) -o $(ALLURE_REPORT)
	@echo "Report generated in $(ALLURE_REPORT)/"

.PHONY: serve-allure
serve-allure: install-allure
	@echo "Opening Allure report..."
ifeq ($(OS),Windows_NT)
	@if exist $(ALLURE_REPORT) ( \
		$(ALLURE) open $(ALLURE_REPORT) \
	) else ( \
		echo No report found, generating from results... & \
		$(ALLURE) generate $(ALLURE_RESULTS) -o $(ALLURE_REPORT) --open \
	)
else
	@if [ -d $(ALLURE_REPORT) ]; then \
		$(ALLURE) open $(ALLURE_REPORT); \
	else \
		echo "No report found, generating from results..."; \
		$(ALLURE) generate $(ALLURE_RESULTS) -o $(ALLURE_REPORT) --open; \
	fi
endif

.PHONY: serve-htmlcov
serve-htmlcov:
	@echo "Opening coverage report..."
	-$(RUN) python -c "import webbrowser, pathlib; webbrowser.open(pathlib.Path('htmlcov/index.html').resolve().as_uri())"

.PHONY: test-ui
# The report is most useful when a test fails, so a failure does not stop it.
test-ui:
	-@$(MAKE) test
	@$(MAKE) generate-allure
	@$(MAKE) serve-htmlcov
	@$(MAKE) serve-allure

.PHONY: check-coding-style
check-coding-style: mypy-check ruff-check ruff-format-check

.PHONY: install
install:
	uv sync --locked
	$(RUN) pre-commit install

.PHONY: ruff-format
ruff-format:
	$(RUN) ruff format .

.PHONY: clean-allure
clean-allure:
	@echo "Cleaning Allure artifacts..."
ifeq ($(OS),Windows_NT)
	-cmd /c "if exist $(ALLURE_RESULTS) rmdir /s /q $(ALLURE_RESULTS)"
	-cmd /c "if exist $(ALLURE_REPORT) rmdir /s /q $(ALLURE_REPORT)"
else
	rm -rf $(ALLURE_RESULTS) $(ALLURE_REPORT)
endif

.PHONY: clean
clean: clean-allure
	@echo "Cleaning all artifacts..."
ifeq ($(OS),Windows_NT)
	if exist __pycache__ rmdir /s /q __pycache__
	if exist .pytest_cache rmdir /s /q .pytest_cache
	if exist .coverage del /q .coverage
	if exist coverage.xml del /q coverage.xml
	if exist htmlcov rmdir /s /q htmlcov
	if exist .hypothesis rmdir /s /q .hypothesis
	if exist .mypy_cache rmdir /s /q .mypy_cache
	if exist .ruff_cache rmdir /s /q .ruff_cache
	for /d /r . %%d in (__pycache__) do @if exist "%%d" rmdir /s /q "%%d"
	for /d /r . %%d in (*.egg-info) do @if exist "%%d" rmdir /s /q "%%d"
	if exist .venv rmdir /s /q .venv
else
	rm -rf .venv __pycache__ .pytest_cache .coverage coverage.xml htmlcov .hypothesis .mypy_cache .ruff_cache *.egg-info
	find . -type d -name "__pycache__" -exec rm -rf {} +
	find . -type d -name "*.egg-info" -exec rm -rf {} +
endif
