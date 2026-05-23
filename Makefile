# ── Identity ──────────────────────────────────────────────────────────────────
APP     := dart-scorer
# Strip the "version-" prefix from the nearest annotated/lightweight git tag.
# Falls back to "0.0.0-dev" when git is unavailable or the repo has no tags.
VERSION := $(shell git describe --tags --abbrev=0 2>/dev/null \
             | sed 's/^version-//' \
             || echo "0.0.0-dev")

# ── Deploy credentials ────────────────────────────────────────────────────────
# NOT stored here — copy deploy.local.mk.example → deploy.local.mk and fill in
# your values. That file is gitignored and never committed.
DEPLOY_USER   ?= your-ssh-username
DEPLOY_HOST   ?= your-server.example.com
DEPLOY_PATH   ?= public_html/dart
DEPLOY_DOMAIN ?= $(DEPLOY_HOST)
-include deploy.local.mk

# ── Paths ─────────────────────────────────────────────────────────────────────
DIST    := dist
STAGE   := $(DIST)/$(APP)-$(VERSION)
ARCHIVE := $(DIST)/$(APP)-$(VERSION).tar.gz
SHAFILE := $(ARCHIVE).sha256

# ── Source sets ───────────────────────────────────────────────────────────────
# Files that must be present on the web server to run the app.
WEB_ROOT := index.html style.css apple-touch-icon.png
WEB_JS   := js/app.js js/game.js js/ui.js js/storage.js js/stats.js js/checkouts.js

# Human-readable docs bundled alongside the web files.
DOCS     := README.md CHANGELOG.md

SOURCES  := $(WEB_ROOT) $(WEB_JS) $(DOCS)

# ── Phony targets ─────────────────────────────────────────────────────────────
.PHONY: all dist clean serve deploy icon help

all: dist

## icon   — regenerate apple-touch-icon.png from icon.svg (requires macOS sips)
icon:
	sips -s format png icon.svg --out apple-touch-icon.png
	@echo "Generated apple-touch-icon.png ($(shell sips -g pixelWidth apple-touch-icon.png | awk '/pixelWidth/{print $$2}')×$(shell sips -g pixelHeight apple-touch-icon.png | awk '/pixelHeight/{print $$2}') px)"

## dist   — build the release tarball + SHA-256 checksum in dist/
dist: $(ARCHIVE) $(SHAFILE)
	@echo ""
	@echo "Release artifacts:"
	@echo "  $(ARCHIVE)"
	@echo "  $(SHAFILE)"
	@echo ""
	@cat $(SHAFILE)

## deploy — rsync web files to the live server (requires SSH access)
deploy:
	@echo "Deploying $(APP)-$(VERSION) → $(DEPLOY_USER)@$(DEPLOY_HOST):$(DEPLOY_PATH)"
	rsync -avz --delete \
	  --chmod=Du=rwx,Dgo=rx,Fu=rw,Fgo=r \
	  $(WEB_ROOT) js \
	  $(DEPLOY_USER)@$(DEPLOY_HOST):$(DEPLOY_PATH)/
	@echo ""
	@echo "Live at: https://$(DEPLOY_DOMAIN)/dart/"

## clean  — remove the dist/ directory
clean:
	rm -rf $(DIST)

## serve  — run a local static server (requires npx)
serve:
	npx serve -p 3000 .

## help   — list available targets
help:
	@echo "Usage: make <target>"
	@echo ""
	@grep -E '^## ' Makefile | sed 's/^## /  /'
	@echo ""
	@echo "Version : $(VERSION)"
	@echo "Archive : $(ARCHIVE)"

# ── Build rules ───────────────────────────────────────────────────────────────

# Stage → tar → remove staging dir.
# Using a staging directory is portable across BSD tar (macOS) and GNU tar
# (Linux) without needing --transform or -s flags.
$(ARCHIVE): $(SOURCES)
	@echo "Staging $(STAGE) ..."
	@rm -rf $(STAGE)
	@mkdir -p $(STAGE)/js $(DIST)
	@cp $(WEB_ROOT) $(DOCS) $(STAGE)/
	@cp $(WEB_JS)          $(STAGE)/js/
	@# Set web-safe permissions: 755 for dirs, 644 for files
	@chmod 755 $(STAGE) $(STAGE)/js
	@chmod 644 $(STAGE)/*.html $(STAGE)/*.css $(STAGE)/*.png $(STAGE)/*.md $(STAGE)/js/*.js
	@echo "Creating $(ARCHIVE) ..."
	@# COPYFILE_DISABLE suppresses macOS ._* resource-fork files in the tarball
	COPYFILE_DISABLE=1 tar -czf $(ARCHIVE) -C $(DIST) $(APP)-$(VERSION)
	@rm -rf $(STAGE)

# Write a sidecar SHA-256 file next to the archive.
# shasum is available on macOS and most Linux distros (via Perl).
$(SHAFILE): $(ARCHIVE)
	@echo "Computing checksum ..."
	cd $(DIST) && shasum -a 256 $(notdir $(ARCHIVE)) > $(notdir $(SHAFILE))
