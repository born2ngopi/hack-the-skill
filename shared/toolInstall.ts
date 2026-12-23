import type { LabTool } from './labContract'

export const HOST_OS_OPTIONS = [
  { id: 'arch', label: 'Arch' },
  { id: 'debian', label: 'Debian / Ubuntu' },
  { id: 'fedora', label: 'Fedora' },
  { id: 'macos', label: 'macOS' },
] as const

export type HostOs = (typeof HOST_OS_OPTIONS)[number]['id']

const PACKAGE_OVERRIDES: Record<string, Partial<Record<Exclude<HostOs, 'arch'>, string>>> = {
  curl: {
    debian: 'sudo apt install -y curl',
    fedora: 'sudo dnf install -y curl',
    macos: 'brew install curl',
  },
  exiftool: {
    debian: 'sudo apt install -y libimage-exiftool-perl',
    fedora: 'sudo dnf install -y perl-Image-ExifTool',
    macos: 'brew install exiftool',
  },
  ffuf: {
    debian: 'sudo apt install -y ffuf',
    fedora: 'sudo dnf install -y ffuf',
    macos: 'brew install ffuf',
  },
  find: {
    debian: 'sudo apt install -y findutils',
    fedora: 'sudo dnf install -y findutils',
    macos: 'brew install findutils',
  },
  gobuster: {
    debian: 'sudo apt install -y gobuster',
    fedora: 'sudo dnf install -y gobuster',
    macos: 'brew install gobuster',
  },
  jq: {
    debian: 'sudo apt install -y jq',
    fedora: 'sudo dnf install -y jq',
    macos: 'brew install jq',
  },
  nc: {
    debian: 'sudo apt install -y netcat-openbsd',
    fedora: 'sudo dnf install -y nmap-ncat',
    macos: 'brew install netcat',
  },
  ncat: {
    debian: 'sudo apt install -y ncat',
    fedora: 'sudo dnf install -y nmap-ncat',
    macos: 'brew install nmap',
  },
  nmap: {
    debian: 'sudo apt install -y nmap',
    fedora: 'sudo dnf install -y nmap',
    macos: 'brew install nmap',
  },
  python3: {
    debian: 'sudo apt install -y python3',
    fedora: 'sudo dnf install -y python3',
    macos: 'brew install python',
  },
  'redis-cli': {
    debian: 'sudo apt install -y redis-tools',
    fedora: 'sudo dnf install -y redis',
    macos: 'brew install redis',
  },
  sha256sum: {
    debian: 'sudo apt install -y coreutils',
    fedora: 'sudo dnf install -y coreutils',
    macos: 'brew install coreutils',
  },
  sqlmap: {
    debian: 'sudo apt install -y sqlmap',
    fedora: 'sudo dnf install -y sqlmap',
    macos: 'brew install sqlmap',
  },
  ssh: {
    debian: 'sudo apt install -y openssh-client',
    fedora: 'sudo dnf install -y openssh-clients',
    macos: 'brew install openssh',
  },
  unzip: {
    debian: 'sudo apt install -y unzip',
    fedora: 'sudo dnf install -y unzip',
    macos: 'brew install unzip',
  },
}

export function resolveInstallCommand(tool: Pick<LabTool, 'binary' | 'install_arch'>, os: HostOs): string {
  if (os === 'arch') {
    return tool.install_arch
  }
  const override = PACKAGE_OVERRIDES[tool.binary]?.[os]
  if (override) {
    return override
  }
  if (os === 'debian') return `sudo apt install -y ${tool.binary}`
  if (os === 'fedora') return `sudo dnf install -y ${tool.binary}`
  return `brew install ${tool.binary}`
}
