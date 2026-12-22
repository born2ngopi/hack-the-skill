# Hack The Skill

Proyek ini dibuat untuk kebutuhan belajar cybersecurity saya secara pribadi melalui praktik langsung di environment sandbox lokal (berbasis Docker Compose dan capture-the-flag seperti Hack The Box), berjalan sepenuhnya di `127.0.0.1` tanpa subscription berbayar.

> **Catatan Keamanan:** Seluruh lab di dalam repositori ini sengaja dibuat rentan khusus untuk latihan lokal terisolasi di `127.0.0.1:18000-18999`. Jangan pernah deploy lab-lab ini ke server publik atau jaringan terbuka.

## Fitur Utama

- **Nuxt 4 Lab Workbench (`127.0.0.1:3000`):** Antarmuka lokal untuk menjalankan, menghentikan, me-reset, dan menghapus image container lab (maksimal 1 lab aktif dalam satu waktu).
- **Peta Progres & Filter:** Matriks progres lintas 6 domain (Recon & Enumeration, Web Exploitation, Auth & Access Control, Linux PrivEsc, Network & Services, Forensics & Crypto) untuk Level 0 sampai Level 3, dilengkapi filter Domain, Level, Status, dan pagination.
- **Alur Latihan Nyata:** Menyerang target langsung dari terminal lokal, dibantu Tool Readiness Card (cek binary otomatis + perintah install), Progressive Hint 3 tingkat, verifikasi flag server-side (SHA-256), Defensive Debrief pasca-solved, dan catatan Markdown pribadi.
- **Portable AI Skill (`skills/create-new-labs/SKILL.md`):** Skill standar lintas AI coding agent (Gemini, OpenCode, Claude Code, Codex) yang membaca progres di `data/progress.csv`, membuat lab baru sesuai domain/level yang dibutuhkan, memvalidasi keamanan Compose, dan menjalankan uji eksploitasi otomatis (`verify.sh`) sebelum lab siap dimainkan.
- **Keamanan Host by Default:** Static Docker Compose linter menolak port non-`127.0.0.1`, `privileged: true`, `cap_add`, host namespace, symlink escape, serta mewajibkan batas `mem_limit`, `pids_limit`, `cpus`, dan `healthcheck`.

## Prasyarat

- Linux (dikembangkan dan diuji di Arch Linux)
- `mise` (mengelola versi Node 22 dan pnpm 10 dari `mise.toml`)
- Docker Engine + Docker Compose

## Cara Menjalankan

```bash
# 1. Install Node 22 dan pnpm 10 sesuai mise.toml
mise install

# 2. Install dependensi proyek
pnpm install

# 3. Validasi seluruh lab (schema + static Compose security linter + unik port)
pnpm validate:labs

# 4. Jalankan workbench lokal di http://127.0.0.1:3000
pnpm dev
```

Buka `http://127.0.0.1:3000` di browser, pilih lab yang ingin dikerjakan, cek ketersediaan tools, klik **Start Lab**, lalu serang target `127.0.0.1:18xxx` dari terminal kamu.

## Daftar Perintah

- `pnpm dev`: Menjalankan workbench dalam mode development di `127.0.0.1:3000` (bisa diubah lewat `PORT=3001 pnpm dev`).
- `pnpm build` / `pnpm start`: Build dan menjalankan server produksi di `127.0.0.1:3000`.
- `pnpm test`: Menjalankan seluruh unit test Vitest.
- `pnpm schema:generate`: Menghasilkan ulang `schemas/lab.schema.json` dari `shared/labContract.ts`.
- `pnpm validate:labs`: Memvalidasi seluruh folder di `labs/`.
- `pnpm verify:lab labs/<id>`: Build, nyalakan container, jalankan `verify.sh` di direktori terisolasi, lalu teardown otomatis (`down -v`).

## Menambah Lab Baru dengan AI

Arahkan AI coding agent pilihan kamu ke `skills/create-new-labs/SKILL.md`:

1. Agent membaca `data/progress.csv` (file lokal, di-ignore oleh git) dan `skills/create-new-labs/references/rubric.md`.
2. Agent membuat folder lab baru di `labs/<id>/` sesuai kontrak `schemas/lab.schema.json`.
3. Agent menjalankan `pnpm validate:labs` dan `pnpm verify:lab labs/<id>` untuk memastikan lab berjalan dan flag bisa didapat lewat celah yang dimaksud.
4. Agent menampilkan ringkasan tanpa spoiler, lalu lab baru langsung muncul di workbench setelah di-refresh.
