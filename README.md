# Gedung Sate Under Attack

FPS multiplayer 5 lawan 5 di Gedung Sate, Bandung. Berjalan di browser dengan Three.js, server Node.js + WebSocket. Tidak ada langkah build dan tidak ada aset unduhan: gedung, prajurit, senjata, tekstur, dan suara semuanya dibuat oleh kode.

*A browser-based 5v5 tactical FPS set in Gedung Sate, Bandung. Three.js client, authoritative Node.js + WebSocket server, bots included, fully procedural assets. `npm install && npm start`, then open http://localhost:3456.*

[![Gedung Sate Under Attack](docs/menu.jpg)](https://github.com/novrand/gedung-sate-under-attack/raw/main/teaser/teaser-gedung-sate-ringan.mp4)

Klik gambar di atas untuk mengunduh [video teaser](https://github.com/novrand/gedung-sate-under-attack/raw/main/teaser/teaser-gedung-sate-ringan.mp4) (35 detik, 14 MB).

| | |
|---|---|
| ![Permainan](docs/main.jpg) | ![Ledakan](docs/ledakan.jpg) |

## Pasang di komputer sendiri

Perlu [Node.js](https://nodejs.org) 18 ke atas dan browser terbaru (Chrome, Edge, atau Firefox).

1. Ambil kodenya: klik **Code → Download ZIP** di halaman ini lalu ekstrak, atau pakai git:

   ```bash
   git clone https://github.com/novrand/gedung-sate-under-attack.git
   ```

2. Buka terminal di folder proyek, lalu pasang dua pustaka yang dibutuhkan (`three` dan `ws`):

   ```bash
   npm install
   ```

3. Nyalakan server:

   ```bash
   npm start
   ```

4. Buka http://localhost:3456. Perlu mouse dan keyboard; belum ada kontrol sentuh.

Port 3456 sudah dipakai? Atur variabel `PORT` ke angka lain sebelum menyalakan server. Terasa berat? Pilih kualitas "Rendah" di Pengaturan.

## Main bersama teman

- **Satu Wi-Fi/LAN:** server mencetak alamat `Jaringan: http://192.168.x.x:3456` saat dijalankan. Teman membuka alamat itu. Izinkan Node.js bila Windows Firewall bertanya.
- **Undangan:** buat ruang, tekan `Esc`, lalu "Salin tautan undangan". Bentuknya `http://alamat/?room=KODE`. Kalau Anda membuka game lewat `localhost`, tautannya hanya berlaku di komputer Anda; buka lewat alamat Jaringan dulu.
- **Ruang privat** tidak muncul di daftar ruang dan hanya bisa dimasuki dengan kode.
- Slot kosong diisi bot (bisa dimatikan di Pengaturan sebelum membuat ruang). Bot keluar sendiri saat pemain masuk.

## Mode

| Mode | Aturan |
|---|---|
| Jinak Bom | Merah memasang bom di A (Museum, sayap barat) atau B (Kantor, sayap timur), Biru bertahan dan menjinakkan. Tim pertama yang meraih 8 ronde menang, tukar sisi setelah 7 ronde. |
| Deathmatch | Hidup lagi setelah 3 detik, semua senjata gratis. Tim pertama yang meraih 60 poin menang, atau skor tertinggi setelah 10 menit. |

## Kontrol

| Tombol | Fungsi |
|---|---|
| W A S D | Bergerak |
| Mouse, klik kiri | Membidik, menembak |
| Klik kanan | Teropong SPR-3 |
| Spasi / C / Shift | Lompat / jongkok / jalan senyap |
| R | Isi peluru |
| E (tahan) | Pasang atau jinakkan bom |
| 1–5, Q | Ganti senjata, senjata terakhir |
| B | Belanja (di area awal) |
| G | Jatuhkan bom |
| Tab | Papan skor |
| Enter / T | Obrolan semua / tim |
| Esc | Jeda, undangan, pindah tim |
| H | Buka atau tutup petunjuk tombol di layar |

## Memasang di internet

Pilihan gratis dan berbayar, beserta langkahnya, ada di [PASANG-ONLINE.md](PASANG-ONLINE.md). Game ini butuh server yang terus menyala dan mendukung WebSocket, jadi GitHub Pages, hosting statis, dan kebanyakan hosting bersama (cPanel dan sejenisnya) tidak cukup.

Untuk mencoba cepat dari komputer sendiri tanpa hosting, pasang [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) lalu jalankan perintah di bawah selagi server menyala. Siapa pun yang punya tautannya bisa masuk selama perintah itu berjalan.

```powershell
cloudflared tunnel --url http://localhost:3456
```

## Struktur

| Lokasi | Isi |
|---|---|
| `shared/` | Peta tabrakan, fisika, dan data senjata; dipakai server dan klien |
| `server/` | HTTP + WebSocket, aturan ronde, bot, navigasi |
| `public/js/` | Klien: gedung, dunia, prajurit, senjata, efek, suara, HUD |
| `public/assets/probes.bin` | Pencahayaan tak langsung hasil bake |
| `tools/` | `npm run bake` dan `npm test` |
| `teaser/` | Video teaser. Adegannya diatur di `public/js/teaser.js` dan direkam lewat `/teaser.html` |

Server yang menentukan gerak, peluru, dan kerusakan. Klien hanya mengirim input, lalu memprediksi hasilnya supaya terasa langsung. Tembakan dihitung dengan kompensasi lag.

Mengubah senjata: `shared/weapons.js`. Mengubah tembok atau lampu: `shared/map.js`, lalu jalankan `npm run bake` supaya cahaya di dalam gedung ikut berubah. Arah dan warna matahari (`SUN`, `SUNC`) ada di berkas yang sama dan juga perlu `npm run bake`. Awan dan gunung: `public/js/sky.js`. Potret dan ikon senjata di HUD difoto dari model 3D saat memuat: `public/js/icons.js`. Lama ronde, uang, dan jumlah pemain ada di bagian atas `server/room.js`.

Gerakan prajurit: `public/js/soldier.js` (langkah, bobot badan, reaksi tertembak), `public/js/ragdoll.js` (tubuh jatuh), dan `public/js/reload.js` (urutan isi peluru). Semuanya hanya tampilan di klien; area kena tembakan tetap dihitung server di `shared/physics.js`.

## Batasan

- Posisi semua pemain dikirim ke semua klien, jadi cheat tembus tembok masih mungkin. Speedhack dan kerusakan palsu ditolak server.
- Belum ada akun, peringkat, atau penyimpanan skor.
- Gedung dibuat dari referensi umum, bukan hasil pengukuran. Tata ruang dalam disesuaikan untuk permainan.

## Lisensi

[MIT](LICENSE). Bebas dipasang, diubah, dan dibagikan, asal pemberitahuan hak ciptanya tetap disertakan.
