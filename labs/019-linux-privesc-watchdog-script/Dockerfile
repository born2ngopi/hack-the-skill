FROM debian:bookworm-slim

RUN apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      openssh-server iproute2 procps && \
    rm -rf /var/lib/apt/lists/* && \
    mkdir -p /run/sshd && \
    useradd -m -s /bin/bash learner && \
    echo 'learner:learner123' | chpasswd && \
    mkdir -p /home/learner/.ssh && \
    chmod 700 /home/learner/.ssh && \
    mkdir -p /opt/ops && \
    printf '%s\n' '#!/bin/sh' 'uptime >/dev/null 2>&1 || true' > /opt/ops/healthcheck.sh && \
    chmod 0777 /opt/ops/healthcheck.sh

COPY learner_ed25519.pub /home/learner/.ssh/authorized_keys
COPY entrypoint.sh /usr/local/bin/entrypoint.sh

RUN chown -R learner:learner /home/learner/.ssh && \
    chmod 600 /home/learner/.ssh/authorized_keys && \
    printf '%s\n' 'HTS{wr1t4bl3_r00t_w4tchd0g_pwn}' > /root/flag.txt && \
    chmod 0600 /root/flag.txt && \
    chmod 0755 /usr/local/bin/entrypoint.sh && \
    sed -i 's/^#\?PasswordAuthentication.*/PasswordAuthentication yes/' /etc/ssh/sshd_config && \
    sed -i 's/^#\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config

EXPOSE 22
CMD ["/usr/local/bin/entrypoint.sh"]
