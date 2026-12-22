<script setup lang="ts">
import type { ToolAvailability } from '../../shared/apiTypes'

defineProps<{
  tools: ToolAvailability[]
}>()

const copiedBinary = ref<string | null>(null)
const { t } = useLocale()

async function copyInstall(cmd: string, binary: string) {
  try {
    await navigator.clipboard.writeText(cmd)
    copiedBinary.value = binary
    setTimeout(() => {
      copiedBinary.value = null
    }, 1500)
  } catch {
    copiedBinary.value = null
  }
}
</script>

<template>
  <section class="panel" aria-labelledby="tools-heading">
    <h2 id="tools-heading" class="panel-title">{{ t('tools.title') }}</h2>
    <p v-if="tools.length === 0" class="muted">{{ t('tools.empty') }}</p>
    <ul v-else class="tool-list">
      <li v-for="tool in tools" :key="tool.binary" class="tool-item">
        <div class="tool-top">
          <div class="tool-name-wrap">
            <strong class="mono">{{ tool.name }}</strong>
            <span :class="['status-label', tool.installed ? 'status-solved' : 'status-running']">
              {{ tool.installed ? t('tools.installed') : t('tools.notInstalled') }}
            </span>
          </div>
        </div>
        <p class="muted tool-why">{{ tool.why }}</p>
        <div class="install-row">
          <code class="mono install-cmd">{{ tool.install_arch }}</code>
          <button type="button" class="btn btn-sm" @click="copyInstall(tool.install_arch, tool.binary)">
            {{ copiedBinary === tool.binary ? t('tools.copied') : t('tools.copyInstall') }}
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.tool-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.tool-item {
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-sm);
  padding: 0.75rem 0.85rem;
  background: var(--bg-canvas);
}

.tool-name-wrap {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.tool-why {
  margin: 0.35rem 0 0.55rem;
  font-size: 0.88rem;
}

.install-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.install-cmd {
  font-size: 0.83rem;
  color: var(--text-primary);
  word-break: break-all;
}
</style>
