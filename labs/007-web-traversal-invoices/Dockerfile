FROM node:22-alpine
WORKDIR /app
COPY server.mjs ./
RUN mkdir -p /app/data/invoices \
    && printf 'INVOICE 1001\nAccount: Acme Corp\nPeriod: 2026-11\nAmount: 48.00 EUR\n' > /app/data/invoices/invoice-1001.pdf \
    && printf 'INVOICE 1002\nAccount: Acme Corp\nPeriod: 2026-12\nAmount: 12.99 EUR\n' > /app/data/invoices/invoice-1002.pdf \
    && printf 'INVOICE 1003\nAccount: Globex Ltd\nPeriod: 2026-11\nAmount: 64.00 EUR\n' > /app/data/invoices/invoice-1003.pdf \
    && printf 'HTS{p4th_tr4v3rs4l_d0ubl3_d0t}\n' > /app/flag.txt \
    && chown -R node:node /app
USER node
EXPOSE 3000
CMD ["node", "server.mjs"]
