FROM python:3.12-slim
WORKDIR /app
COPY server.py ./
RUN useradd --no-create-home --uid 10001 app \
    && mkdir -p /app/data \
    && chown -R app:app /app
USER app
EXPOSE 3000
CMD ["python3", "server.py"]
