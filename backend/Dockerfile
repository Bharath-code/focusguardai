# ── Stage 1: Build ─────────────────────────────────────────────────────── #
FROM python:3.12-slim AS builder

WORKDIR /app

# Install uv for fast dependency resolution
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

# Copy dependency files first (cache layer)
COPY pyproject.toml uv.lock ./

# Install dependencies (no dev group)
RUN uv sync --frozen --no-dev --no-install-project

# Copy source
COPY main.py processors.py ./


# ── Stage 2: Runtime ───────────────────────────────────────────────────── #
FROM python:3.12-slim AS runtime

WORKDIR /app

# OpenCV headless needs libgl + libglib
RUN apt-get update && \
    apt-get install -y --no-install-recommends libgl1 libglib2.0-0 && \
    rm -rf /var/lib/apt/lists/*

# Copy virtualenv + source from builder
COPY --from=builder /app/.venv /app/.venv
COPY --from=builder /app/main.py /app/processors.py ./

# Put venv on PATH
ENV PATH="/app/.venv/bin:$PATH"

# YOLO will download model on first run; cache it
ENV YOLO_CONFIG_DIR="/app/.yolo"

EXPOSE 8000

HEALTHCHECK --interval=10s --timeout=3s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')" || exit 1

# Default: local mode. Override with "agent" for Vision-Agents mode.
ENTRYPOINT ["python", "main.py"]
CMD ["local"]
