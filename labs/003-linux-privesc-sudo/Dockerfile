FROM debian:bookworm-slim

RUN apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      openssh-server sudo iproute2 && \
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
    echo 'learner ALL=(root) NOPASSWD: /usr/bin/find' > /etc/sudoers.d/learner && \
    chmod 0440 /etc/sudoers.d/learner && \
    printf '%s\n' 'HTS{sud0_f1nd_1n_c0nt41n3r_r00t}' > /root/flag.txt && \
    chmod 0600 /root/flag.txt && \
    chmod 0755 /usr/local/bin/entrypoint.sh && \
    sed -i 's/^#\?PasswordAuthentication.*/PasswordAuthentication yes/' /etc/ssh/sshd_config && \
    sed -i 's/^#\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config

EXPOSE 22
CMD ["/usr/local/bin/entrypoint.sh"]
