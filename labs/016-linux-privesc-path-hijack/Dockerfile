FROM debian:bookworm-slim

RUN apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      openssh-server sudo iproute2 tar && \
    rm -rf /var/lib/apt/lists/* && \
    mkdir -p /run/sshd && \
    useradd -m -s /bin/bash learner && \
    echo 'learner:learner123' | chpasswd && \
    mkdir -p /home/learner/.ssh && \
    chmod 700 /home/learner/.ssh

COPY learner_ed25519.pub /home/learner/.ssh/authorized_keys
COPY entrypoint.sh /usr/local/bin/entrypoint.sh

RUN chown -R learner:learner /home/learner/.ssh && \
    chmod 600 /home/learner/.ssh/authorized_keys && \
    printf '%s\n' '#!/bin/sh' 'set -eu' 'mkdir -p /var/backups' 'tar -czf /var/backups/home.tgz /home/learner' > /usr/local/bin/backup.sh && \
    chmod 0755 /usr/local/bin/backup.sh && \
    printf '%s\n' 'learner ALL=(root) NOPASSWD: /usr/local/bin/backup.sh' > /etc/sudoers.d/learner && \
    printf '%s\n' 'Defaults secure_path="/home/learner/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"' > /etc/sudoers.d/secure-path && \
    chmod 0440 /etc/sudoers.d/learner /etc/sudoers.d/secure-path && \
    printf '%s\n' 'HTS{s3cur3_p4th_p4th_h1j4ck}' > /root/flag.txt && \
    chmod 0600 /root/flag.txt && \
    chmod 0755 /usr/local/bin/entrypoint.sh && \
    sed -i 's/^#\?PasswordAuthentication.*/PasswordAuthentication yes/' /etc/ssh/sshd_config && \
    sed -i 's/^#\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config

EXPOSE 22
CMD ["/usr/local/bin/entrypoint.sh"]
