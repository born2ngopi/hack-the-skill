import type { ApiErrorData, RuntimeState } from './apiTypes'
import {
  DOMAIN_LABELS,
  SUPPORTED_LOCALES,
  type LabDomain,
  type LabHint,
  type Locale,
  type ProgressStatus,
} from './labContract'

export { SUPPORTED_LOCALES, type Locale }

export function normalizeLocale(input: unknown): Locale {
  if (typeof input !== 'string') return 'en'
  const lower = input.trim().toLowerCase()
  if (lower === 'id' || lower.startsWith('id-') || lower.startsWith('id_')) {
    return 'id'
  }
  return 'en'
}

export const DOMAIN_LABELS_I18N: Record<Locale, Record<LabDomain, string>> = {
  en: { ...DOMAIN_LABELS },
  id: {
    'recon-enumeration': 'Rekognisi & Enumerasi',
    'web-exploitation': 'Eksploitasi Web',
    'auth-access-control': 'Autentikasi & Kontrol Akses',
    'linux-privesc': 'Eskalasi Hak Akses Linux',
    'network-services': 'Jaringan & Layanan',
    'forensics-crypto': 'Forensik & Kriptografi',
  },
}

export const PROGRESS_STATUS_LABELS_I18N: Record<Locale, Record<ProgressStatus, string>> = {
  en: {
    not_started: 'Not Started',
    in_progress: 'In Progress',
    solved: 'Solved',
    skipped: 'Skipped',
  },
  id: {
    not_started: 'Belum Dimulai',
    in_progress: 'Sedang Dikerjakan',
    solved: 'Selesai',
    skipped: 'Dilewati',
  },
}

export const RUNTIME_STATE_LABELS_I18N: Record<Locale, Record<RuntimeState, string>> = {
  en: {
    idle: 'IDLE',
    building: 'BUILDING',
    starting: 'STARTING',
    running: 'RUNNING',
    stopping: 'STOPPING',
    error: 'ERROR',
  },
  id: {
    idle: 'SIAGA',
    building: 'MEMBANGUN',
    starting: 'MENJALANKAN',
    running: 'BERJALAN',
    stopping: 'MENGHENTIKAN',
    error: 'GALAT',
  },
}

export const HINT_TIER_LABELS_I18N: Record<Locale, Record<LabHint['label'], string>> = {
  en: {
    Nudge: 'Nudge',
    Direction: 'Direction',
    Method: 'Method',
  },
  id: {
    Nudge: 'Petunjuk Awal',
    Direction: 'Arah',
    Method: 'Metode',
  },
}

const EN_MESSAGES = {
  'meta.title': 'Hack The Skill: Local Security Workbench',
  'meta.description': 'Local single-user Docker cybersecurity practice workbench.',
  'header.skipToMain': 'Skip to main content',
  'header.primaryNavAria': 'Primary',
  'header.workbench': 'Workbench',
  'header.languageGroup': 'Language selection',
  'header.langEnAria': 'Switch language to English',
  'header.langIdAria': 'Switch language to Bahasa Indonesia',
  'footer.summary': 'Local single-user cybersecurity lab workbench (Docker Compose on 127.0.0.1:18000-18999).',
  'activeBar.badge': 'ACTIVE TARGET',
  'activeBar.copied': 'Copied',
  'activeBar.copyTarget': 'Copy Target',
  'activeBar.stopping': 'Stopping...',
  'activeBar.stopAll': 'Stop All Labs',
  'activeBar.stopErrorFallback': 'Failed to stop labs.',
  'index.title': 'Security Lab Workbench',
  'index.subtitle': 'Start a pre-validated local container, attack from your Arch terminal, and verify the flag.',
  'index.refreshing': 'Refreshing...',
  'index.refreshLabs': 'Refresh Labs',
  'index.dockerUnavailable': 'Docker unavailable:',
  'index.loadFailed': 'Failed to load labs:',
  'index.loading': 'Loading labs and live container status...',
  'index.availableLabs': 'Available Labs ({count})',
  'index.zeroLabs': '0 labs',
  'index.showingRange': 'Showing {start}-{end} of {total} labs',
  'index.filterDomain': 'Domain',
  'index.allDomains': 'All Domains',
  'index.filterLevel': 'Level',
  'index.allLevels': 'All Levels',
  'index.levelOption': 'Level {level}',
  'index.filterStatus': 'Status',
  'index.allStatuses': 'All Statuses',
  'index.emptyFiltered': 'No labs match the current filter.',
  'index.resetFilters': 'Reset Filters',
  'index.paginationAria': 'Labs pagination',
  'index.previous': 'Previous',
  'index.next': 'Next',
  'matrix.title': 'Skill Progression Matrix',
  'matrix.showAllDomains': 'Show All Domains',
  'matrix.domainCol': 'Domain',
  'matrix.levelCol': 'Level {level}',
  'card.running': 'Running',
  'card.hintsStat': 'Hints {used}/3',
  'card.triesStat': 'Tries {attempts}',
  'card.openLab': 'Open Lab',
  'detail.backToWorkbench': '<- Back to Workbench',
  'detail.loadFailed': 'Failed to load lab:',
  'detail.loading': 'Loading lab briefing and tool readiness...',
  'detail.levelBadge': 'Level {level}',
  'detail.scenarioBriefing': 'Scenario Briefing',
  'detail.objectives': 'Objectives',
  'detail.controlsAria': 'Lab Controls',
  'controls.title': 'Target Container',
  'controls.copied': 'Copied',
  'controls.copy': 'Copy',
  'controls.starting': 'Starting...',
  'controls.startLab': 'Start Lab',
  'controls.stopping': 'Stopping...',
  'controls.stop': 'Stop',
  'controls.resetting': 'Resetting...',
  'controls.reset': 'Reset',
  'controls.purgeImage': 'Purge Image',
  'controls.hideLogs': 'Hide Docker Logs',
  'controls.showLogs': 'Show Docker Logs ({count})',
  'controls.actionFailed': 'Failed to run lab action.',
  'tools.title': 'Tool Readiness (Arch Host)',
  'tools.empty': 'No external tools listed for this lab.',
  'tools.installed': 'Installed',
  'tools.notInstalled': 'Not Installed',
  'tools.copied': 'Copied',
  'tools.copyInstall': 'Copy Install',
  'flag.title': 'Submit Flag',
  'flag.attempts': 'Attempts: {count}',
  'flag.fieldLabel': 'Flag value (format: HTS{...})',
  'flag.verifying': 'Verifying...',
  'flag.reverify': 'Re-verify Flag',
  'flag.verify': 'Verify Flag',
  'flag.emptyError': 'Enter a flag before submitting.',
  'flag.verifiedSuccess': 'Flag verified. Defensive debrief unlocked below.',
  'flag.incorrectError': 'Incorrect flag (Attempt #{count}).',
  'flag.submitFailed': 'Submission failed.',
  'hints.title': 'Progressive Hint Ladder',
  'hints.empty': 'No hints unlocked yet. Unlock Tier 1 only if you get stuck.',
  'hints.tierHeading': 'Tier {tier}: {label}',
  'hints.unlocking': 'Unlocking...',
  'hints.unlockBtn': 'Unlock {tierLabel}',
  'hints.skipAndReveal': 'Skip & Reveal Debrief',
  'hints.confirmPrompt': 'Mark skipped and reveal debrief?',
  'hints.skipping': 'Skipping...',
  'hints.confirmSkip': 'Confirm Skip',
  'hints.cancel': 'Cancel',
  'hints.unlockFailed': 'Failed to unlock hint.',
  'hints.skipFailed': 'Failed to skip lab.',
  'debrief.title': 'Defensive Debrief & Study Notes',
  'debrief.rootCause': 'Root Cause (Offensive View)',
  'debrief.remediation': 'Production Remediation (Defensive Fix)',
  'debrief.references': 'References',
  'debrief.locked': 'Solve the lab (or skip it) to unlock the root cause analysis and defensive production fix.',
  'debrief.notesLabel': 'Personal Markdown Notes (data/notes/{id}.md)',
  'debrief.notesPlaceholder': 'Record commands, payloads, and takeaways...',
  'debrief.saving': 'Saving...',
  'debrief.saveNotes': 'Save Notes',
  'debrief.savedTo': 'Saved to data/notes/{id}.md',
  'debrief.saveFailed': 'Failed to save notes.',
} as const

export type UiMessageKey = keyof typeof EN_MESSAGES

const ID_MESSAGES: Record<UiMessageKey, string> = {
  'meta.title': 'Hack The Skill: Workbench Keamanan Lokal',
  'meta.description': 'Workbench latihan keamanan siber Docker lokal untuk satu pengguna.',
  'header.skipToMain': 'Lewati ke konten utama',
  'header.primaryNavAria': 'Navigasi utama',
  'header.workbench': 'Workbench',
  'header.languageGroup': 'Pilihan bahasa',
  'header.langEnAria': 'Ganti bahasa ke Bahasa Inggris',
  'header.langIdAria': 'Ganti bahasa ke Bahasa Indonesia',
  'footer.summary': 'Workbench lab keamanan siber lokal satu pengguna (Docker Compose di 127.0.0.1:18000-18999).',
  'activeBar.badge': 'TARGET AKTIF',
  'activeBar.copied': 'Tersalin',
  'activeBar.copyTarget': 'Salin Target',
  'activeBar.stopping': 'Menghentikan...',
  'activeBar.stopAll': 'Hentikan Semua Lab',
  'activeBar.stopErrorFallback': 'Gagal menghentikan lab.',
  'index.title': 'Workbench Lab Keamanan',
  'index.subtitle': 'Jalankan container lokal tervalidasi, uji dari terminal Arch Anda, lalu verifikasi flag.',
  'index.refreshing': 'Memuat ulang...',
  'index.refreshLabs': 'Muat Ulang Lab',
  'index.dockerUnavailable': 'Docker tidak tersedia:',
  'index.loadFailed': 'Gagal memuat daftar lab:',
  'index.loading': 'Memuat daftar lab dan status container aktif...',
  'index.availableLabs': 'Lab Tersedia ({count})',
  'index.zeroLabs': '0 lab',
  'index.showingRange': 'Menampilkan {start}-{end} dari {total} lab',
  'index.filterDomain': 'Domain',
  'index.allDomains': 'Semua Domain',
  'index.filterLevel': 'Level',
  'index.allLevels': 'Semua Level',
  'index.levelOption': 'Level {level}',
  'index.filterStatus': 'Status',
  'index.allStatuses': 'Semua Status',
  'index.emptyFiltered': 'Tidak ada lab yang cocok dengan filter saat ini.',
  'index.resetFilters': 'Atur Ulang Filter',
  'index.paginationAria': 'Navigasi halaman lab',
  'index.previous': 'Sebelumnya',
  'index.next': 'Berikutnya',
  'matrix.title': 'Matriks Progres Keahlian',
  'matrix.showAllDomains': 'Tampilkan Semua Domain',
  'matrix.domainCol': 'Domain',
  'matrix.levelCol': 'Level {level}',
  'card.running': 'Berjalan',
  'card.hintsStat': 'Petunjuk {used}/3',
  'card.triesStat': 'Percobaan {attempts}',
  'card.openLab': 'Buka Lab',
  'detail.backToWorkbench': '<- Kembali ke Workbench',
  'detail.loadFailed': 'Gagal memuat lab:',
  'detail.loading': 'Memuat ringkasan skenario dan kesiapan alat...',
  'detail.levelBadge': 'Level {level}',
  'detail.scenarioBriefing': 'Ringkasan Skenario',
  'detail.objectives': 'Tujuan',
  'detail.controlsAria': 'Kontrol Lab',
  'controls.title': 'Container Target',
  'controls.copied': 'Tersalin',
  'controls.copy': 'Salin',
  'controls.starting': 'Menjalankan...',
  'controls.startLab': 'Mulai Lab',
  'controls.stopping': 'Menghentikan...',
  'controls.stop': 'Hentikan',
  'controls.resetting': 'Mengatur ulang...',
  'controls.reset': 'Atur Ulang',
  'controls.purgeImage': 'Hapus Image',
  'controls.hideLogs': 'Sembunyikan Log Docker',
  'controls.showLogs': 'Tampilkan Log Docker ({count})',
  'controls.actionFailed': 'Gagal menjalankan aksi lab.',
  'tools.title': 'Kesiapan Alat (Host Arch)',
  'tools.empty': 'Tidak ada alat eksternal yang terdaftar untuk lab ini.',
  'tools.installed': 'Terpasang',
  'tools.notInstalled': 'Belum Terpasang',
  'tools.copied': 'Tersalin',
  'tools.copyInstall': 'Salin Perintah Pasang',
  'flag.title': 'Kirim Flag',
  'flag.attempts': 'Percobaan: {count}',
  'flag.fieldLabel': 'Nilai flag (format: HTS{...})',
  'flag.verifying': 'Memverifikasi...',
  'flag.reverify': 'Verifikasi Ulang Flag',
  'flag.verify': 'Verifikasi Flag',
  'flag.emptyError': 'Masukkan flag terlebih dahulu sebelum mengirim.',
  'flag.verifiedSuccess': 'Flag terverifikasi. Pembahasan defensif telah dibuka di bawah.',
  'flag.incorrectError': 'Flag salah (Percobaan #{count}).',
  'flag.submitFailed': 'Pengiriman gagal.',
  'hints.title': 'Petunjuk Bertahap',
  'hints.empty': 'Belum ada petunjuk yang dibuka. Buka Tahap 1 hanya jika Anda menemui jalan buntu.',
  'hints.tierHeading': 'Tahap {tier}: {label}',
  'hints.unlocking': 'Membuka...',
  'hints.unlockBtn': 'Buka {tierLabel}',
  'hints.skipAndReveal': 'Lewati & Buka Pembahasan',
  'hints.confirmPrompt': 'Tandai dilewati dan buka pembahasan?',
  'hints.skipping': 'Melewati...',
  'hints.confirmSkip': 'Konfirmasi Lewati',
  'hints.cancel': 'Batal',
  'hints.unlockFailed': 'Gagal membuka petunjuk.',
  'hints.skipFailed': 'Gagal melewati lab.',
  'debrief.title': 'Pembahasan Defensif & Catatan Belajar',
  'debrief.rootCause': 'Akar Masalah (Sudut Pandang Ofensif)',
  'debrief.remediation': 'Perbaikan Produksi (Mitigasi Defensif)',
  'debrief.references': 'Referensi',
  'debrief.locked': 'Selesaikan lab (atau lewati) untuk membuka analisis akar masalah dan perbaikan defensif produksi.',
  'debrief.notesLabel': 'Catatan Markdown Pribadi (data/notes/{id}.md)',
  'debrief.notesPlaceholder': 'Catat perintah, temuan, dan poin pembelajaran...',
  'debrief.saving': 'Menyimpan...',
  'debrief.saveNotes': 'Simpan Catatan',
  'debrief.savedTo': 'Tersimpan ke data/notes/{id}.md',
  'debrief.saveFailed': 'Gagal menyimpan catatan.',
}

export const UI_MESSAGES: Record<Locale, Record<UiMessageKey, string>> = {
  en: EN_MESSAGES,
  id: ID_MESSAGES,
}

export function translateUi(
  locale: Locale,
  key: UiMessageKey,
  params?: Record<string, string | number>,
): string {
  const dict = UI_MESSAGES[locale] ?? UI_MESSAGES.en
  let template = dict[key] ?? UI_MESSAGES.en[key] ?? key
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      template = template.replaceAll(`{${k}}`, String(v))
    }
  }
  return template
}

const ID_ERROR_OVERRIDES: Partial<Record<ApiErrorData['code'], { message: string; hint?: string }>> = {
  docker_permission_denied: {
    message: 'Izin ditolak saat mengakses soket daemon Docker.',
    hint: 'Tambahkan akun Anda ke grup docker: sudo usermod -aG docker $USER && newgrp docker',
  },
  docker_unavailable: {
    message: 'Daemon Docker tidak berjalan atau tidak dapat dihubungi.',
    hint: 'Jalankan Docker di Arch Linux: sudo systemctl start docker',
  },
  port_in_use: {
    message: 'Port localhost target sedang digunakan oleh proses lain.',
    hint: 'Periksa proses yang mendengarkan dengan: ss -tlnp | grep 180',
  },
  lifecycle_busy: {
    message: 'Operasi container lain sedang berlangsung. Tunggu sebentar lalu coba lagi.',
  },
}

export function formatApiError(err: ApiErrorData, locale: Locale): ApiErrorData {
  if (locale !== 'id') return err
  const override = ID_ERROR_OVERRIDES[err.code]
  if (!override) return err
  return {
    ...err,
    message: override.message,
    hint: override.hint ?? err.hint,
  }
}
