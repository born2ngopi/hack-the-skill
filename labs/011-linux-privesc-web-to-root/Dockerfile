FROM python:3.12-slim

RUN apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends sudo && \
    rm -rf /var/lib/apt/lists/* && \
    useradd --create-home --uid 10001 app && \
    mkdir -p /app /var/log/app && \
    printf '%s\n' '#!/bin/sh' 'set -eu' 'mkdir -p /var/log/app' 'rm -f /var/log/app/*.old' > /usr/local/bin/rotate.sh && \
    chmod 0777 /usr/local/bin/rotate.sh && \
    printf '%s\n' 'app ALL=(root) NOPASSWD: /usr/local/bin/rotate.sh' > /etc/sudoers.d/app && \
    chmod 0440 /etc/sudoers.d/app && \
    printf '%s\n' 'HTS{ch41n3d_rc3_t0_r00t_v14_sud0}' > /root/flag.txt && \
    chmod 0600 /root/flag.txt

WORKDIR /app
COPY server.py ./
RUN chown -R app:app /app

USER app
EXPOSE 3000
CMD ["python3", "server.py"]
