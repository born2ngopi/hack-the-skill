FROM redis:7-alpine
COPY entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod 0755 /usr/local/bin/entrypoint.sh
EXPOSE 6379
CMD ["/usr/local/bin/entrypoint.sh"]
