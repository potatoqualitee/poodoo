FROM mcr.microsoft.com/devcontainers/javascript-node:24-bookworm

# Chromium binaries are installed as the workspace user by npm run setup.
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 ffmpeg \
    && npx --yes playwright@1.66.1 install-deps chromium \
    && rm -rf /var/lib/apt/lists/*

ENV PYTHONDONTWRITEBYTECODE=1
