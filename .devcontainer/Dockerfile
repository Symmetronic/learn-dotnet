FROM mcr.microsoft.com/dotnet/sdk:11.0.101-resolute AS dotnet

FROM node:26.15.1-trixie-slim AS node

FROM mcr.microsoft.com/playwright:v1.66.1-resolute AS chromium

RUN mv /ms-playwright/chromium-* /chromium

FROM mcr.microsoft.com/devcontainers/dotnet:3.0.1-11.0-resolute

ARG USERNAME="vscode"

ENV USERNAME="${USERNAME}"
ENV CLAUDE_CONFIG_DIR="/home/${USERNAME}/.claude"
ENV DO_NOT_TRACK="1"
ENV DOTNET_CLI_TELEMETRY_OPTOUT="1"
ENV DOTNET_NOLOGO="1"
ENV NPM_REGISTRY="https://registry.npmjs.org/"

USER root

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    aggregate \
    dnsutils \
    fonts-liberation \
    iproute2 \
    ipset \
    iptables \
    jq \
    libasound2t64 \
    libatk-bridge2.0-0t64 \
    libatk1.0-0t64 \
    libatspi2.0-0t64 \
    libcairo2 \
    libcups2t64 \
    libdbus-1-3 \
    libdrm2 \
    libgbm1 \
    libglib2.0-0t64 \
    libnspr4 \
    libnss3 \
    libpango-1.0-0 \
    libx11-6 \
    libxcb1 \
    libxcomposite1 \
    libxdamage1 \
    libxext6 \
    libxfixes3 \
    libxkbcommon0 \
    libxrandr2 \
    postgresql-client \
  && rm -rf /var/lib/apt/lists/* /usr/share/dotnet

COPY --from=dotnet /usr/share/dotnet /usr/share/dotnet
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/npm
COPY --from=chromium /chromium /opt/chromium
COPY scripts/init-firewall.sh /usr/local/bin/init-firewall.sh

RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
  && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
  && ln -s /opt/chromium/chrome-linux*/chrome /usr/bin/chromium \
  && chmod 755 /usr/local/bin/init-firewall.sh \
  && rm -f "/etc/sudoers.d/${USERNAME}" \
  && echo "${USERNAME} ALL=(root) NOPASSWD: /usr/local/bin/init-firewall.sh" > /etc/sudoers.d/init-firewall \
  && chmod 0440 /etc/sudoers.d/init-firewall \
  && install --directory --owner="${USERNAME}" --group="${USERNAME}" \
    /workspace/node_modules \
    "/home/${USERNAME}/.nuget" \
    "/home/${USERNAME}/.npm-global" \
  && git config --system --add safe.directory /workspace

USER ${USERNAME}

ENV NPM_CONFIG_PREFIX="/home/${USERNAME}/.npm-global"
ENV PATH="/home/${USERNAME}/.npm-global/bin:${PATH}"

RUN mkdir -p "$CLAUDE_CONFIG_DIR"
RUN npm install --global \
  "@anthropic-ai/claude-code@stable"
