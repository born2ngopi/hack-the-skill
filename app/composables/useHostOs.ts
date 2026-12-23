import { HOST_OS_OPTIONS, type HostOs } from '../../shared/toolInstall'

const STORAGE_KEY = 'hts-host-os'
const VALID_OS = new Set<string>(HOST_OS_OPTIONS.map((o) => o.id))

export function useHostOs() {
  const hostOs = useState<HostOs>('hts-host-os', () => 'arch')

  function setHostOs(next: HostOs) {
    hostOs.value = next
    if (import.meta.client) {
      try {
        localStorage.setItem(STORAGE_KEY, next)
      } catch {
        // Ignore storage errors
      }
    }
  }

  function initHostOs() {
    if (!import.meta.client) return
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved && VALID_OS.has(saved)) {
        hostOs.value = saved as HostOs
      }
    } catch {
      // Ignore storage errors
    }
  }

  return {
    hostOs,
    setHostOs,
    initHostOs,
  }
}
