<script setup lang="ts">
import type { LabDomain } from '../../shared/labContract'

defineProps<{
  domain: LabDomain
  size?: number
}>()
</script>

<template>
  <span :class="['domain-emblem', `emblem-${domain}`]" aria-hidden="true">
    <!-- Recon & Enumeration: Radar Sweep -->
    <svg v-if="domain === 'recon-enumeration'" :width="size || 44" :height="size || 44" viewBox="0 0 48 48" fill="none">
      <circle cx="24" cy="24" r="18" stroke="currentColor" stroke-width="2" opacity="0.3" />
      <circle cx="24" cy="24" r="11" stroke="currentColor" stroke-width="2" opacity="0.6" />
      <circle cx="24" cy="24" r="3.5" fill="currentColor" />
      <path d="M24 24L37 11" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
      <circle cx="33" cy="18" r="2.2" fill="currentColor" />
    </svg>

    <!-- Web Exploitation: Layered Browser & Request Frame -->
    <svg v-else-if="domain === 'web-exploitation'" :width="size || 44" :height="size || 44" viewBox="0 0 48 48" fill="none">
      <rect x="6" y="10" width="36" height="28" rx="5" stroke="currentColor" stroke-width="2.2" />
      <path d="M6 18h36" stroke="currentColor" stroke-width="2" opacity="0.5" />
      <circle cx="12" cy="14" r="1.5" fill="currentColor" />
      <circle cx="17" cy="14" r="1.5" fill="currentColor" />
      <path d="M18 25l-4 4 4 4m12-8 4 4-4 4m-4-9-4 10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>

    <!-- Auth & Access Control: Shield + Keyhole -->
    <svg v-else-if="domain === 'auth-access-control'" :width="size || 44" :height="size || 44" viewBox="0 0 48 48" fill="none">
      <path
        d="M24 6 39 12v11c0 9.6-6.4 16.5-15 19-8.6-2.5-15-9.4-15-19V12L24 6Z"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linejoin="round"
      />
      <circle cx="24" cy="22" r="4" stroke="currentColor" stroke-width="2.2" />
      <path d="M24 26v6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
    </svg>

    <!-- Linux PrivEsc: Root Shell Escalation -->
    <svg v-else-if="domain === 'linux-privesc'" :width="size || 44" :height="size || 44" viewBox="0 0 48 48" fill="none">
      <rect x="7" y="9" width="34" height="30" rx="5" stroke="currentColor" stroke-width="2.2" />
      <path d="M14 20l6 5-6 5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M24 30h10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
      <path d="M31 15l3-3 3 3m-3-3v8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>

    <!-- Network & Services: Connected Nodes -->
    <svg v-else :width="size || 44" :height="size || 44" viewBox="0 0 48 48" fill="none">
      <path d="M14 16l10 8m10-8-10 8m0 0v12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" opacity="0.65" />
      <circle cx="14" cy="14" r="4.5" stroke="currentColor" stroke-width="2.2" />
      <circle cx="34" cy="14" r="4.5" stroke="currentColor" stroke-width="2.2" />
      <circle cx="24" cy="24" r="4" fill="currentColor" />
      <circle cx="24" cy="36" r="4.5" stroke="currentColor" stroke-width="2.2" />
    </svg>
  </span>
</template>

<style scoped>
.domain-emblem {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.emblem-recon-enumeration {
  color: var(--domain-recon);
}

.emblem-web-exploitation {
  color: var(--domain-web);
}

.emblem-auth-access-control {
  color: var(--domain-auth);
}

.emblem-linux-privesc {
  color: var(--domain-privesc);
}

.emblem-network-services {
  color: var(--domain-network);
}
</style>
