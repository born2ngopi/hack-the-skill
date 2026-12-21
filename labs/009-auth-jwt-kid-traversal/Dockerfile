FROM node:22-alpine
WORKDIR /app
COPY server.mjs ./
RUN mkdir -p /app/keys \
    && printf '%s' 'gst_hmac_9f2a4c6e8b0d1f3a5c7e9b2d4f6a8c0e' > /app/keys/key-1 \
    && chown -R node:node /app
USER node
EXPOSE 3000
CMD ["node", "server.mjs"]
