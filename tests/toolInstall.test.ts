import { describe, expect, it } from 'vitest'
import { resolveInstallCommand } from '../shared/toolInstall'

describe('resolveInstallCommand', () => {
  it('returns install_arch unchanged for Arch', () => {
    expect(resolveInstallCommand({ binary: 'exiftool', install_arch: 'sudo pacman -S perl-image-exiftool' }, 'arch')).toBe(
      'sudo pacman -S perl-image-exiftool',
    )
  })

  it('maps known packages accurately for Debian, Fedora, and macOS', () => {
    const tool = { binary: 'exiftool', install_arch: 'sudo pacman -S perl-image-exiftool' }
    expect(resolveInstallCommand(tool, 'debian')).toBe('sudo apt install -y libimage-exiftool-perl')
    expect(resolveInstallCommand(tool, 'fedora')).toBe('sudo dnf install -y perl-Image-ExifTool')
    expect(resolveInstallCommand(tool, 'macos')).toBe('brew install exiftool')
  })

  it('falls back cleanly for newly generated lab binaries', () => {
    const tool = { binary: 'nikto', install_arch: 'sudo pacman -S nikto' }
    expect(resolveInstallCommand(tool, 'debian')).toBe('sudo apt install -y nikto')
    expect(resolveInstallCommand(tool, 'fedora')).toBe('sudo dnf install -y nikto')
    expect(resolveInstallCommand(tool, 'macos')).toBe('brew install nikto')
  })
})
