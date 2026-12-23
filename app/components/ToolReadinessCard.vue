<script setup lang="ts">
import type { ToolAvailability } from '../../shared/apiTypes'
import { HOST_OS_OPTIONS, resolveInstallCommand } from '../../shared/toolInstall'

defineProps<{
  tools: ToolAvailability[]
}>()

const copiedBinary = ref<string | null>(null)
const { t } = useLocale()
const { hostOs, setHostOs, initHostOs } = useHostOs()

onMounted(() => {
  initHostOs()
})

function installCmdFor(tool: ToolAvailability): string {
  return resolveInstallCommand(tool, hostOs.value)
}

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
    <div class="tools-head">
      <h2 id="tools-heading" class="panel-title">Tool Readiness</h2>
      <div class="os-switch" role="group" aria-label="Host OS">
        <button
          v-for="opt in HOST_OS_OPTIONS"
          :key="opt.id"
          type="button"
          :class="['os-btn', { 'os-btn-active': hostOs === opt.id }]"
          :aria-pressed="hostOs === opt.id"
          @click="setHostOs(opt.id)"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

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
          <code class="mono install-cmd">{{ installCmdFor(tool) }}</code>
          <button type="button" class="btn btn-sm" @click="copyInstall(installCmdFor(tool), tool.binary)">
            {{ copiedBinary === tool.binary ? t('tools.copied') : t('tools.copyInstall') }}
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.tools-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  margin-bottom: 0.85rem;
}

.tools-head .panel-title {
  margin: 0;
}

.os-switch {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px;
  padding: 3px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-hairline);
  background: var(--bg-inset);
}

.os-btn {
  min-height: 34px;
  padding: 0.25rem 0.6rem;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--text-muted);
  font-family: var(--font-sans);
  font-size: 0.78rem;
  font-weight: 600;
  transition: background-color 120ms ease, color 120ms ease;
}

.os-btn:hover {
  color: var(--text-primary);
}

.os-btn-active {
  background: var(--bg-surface-elevated);
  color: var(--accent-primary);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.16);
}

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
  background: var(--bg-inset);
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
