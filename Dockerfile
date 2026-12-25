FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

FROM node:24-alpine
LABEL io.modelcontextprotocol.server.name="io.github.elalmy/abdelhamed-commerce-mcp" \
      org.opencontainers.image.title="Abdelhamed Commerce MCP" \
      org.opencontainers.image.description="Phone, city, ad match data, tafqeet and COD profit tools for stores in Egypt and the GCC" \
      org.opencontainers.image.authors="Ahmed Abdelhamed" \
      org.opencontainers.image.url="https://ahmed-abdelhamed.com/en/" \
      org.opencontainers.image.source="https://github.com/elalmy/abdelhamed-commerce-mcp" \
      org.opencontainers.image.licenses="MIT AND CC-BY-4.0"
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json LICENSE NOTICE ./
COPY src ./src
COPY data ./data
USER node
ENTRYPOINT ["node", "src/index.js"]
