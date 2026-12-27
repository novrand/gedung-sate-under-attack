# Memasang game di internet

Game ini butuh server Node.js yang terus menyala dan menerima WebSocket. Hosting bersama seperti SiteGround dan hosting statis seperti GitHub Pages tidak bisa menjalankannya. Kalau Anda sudah punya domain di sana, domain dan situs utama tetap di tempatnya; hanya subdomain, misalnya `game.domainanda.com`, yang diarahkan ke server game.

| | Render | VPS |
|---|---|---|
| Cocok untuk | Paling mudah, tanpa mengurus server | Bebas memilih lokasi, termasuk Jakarta |
| Lokasi terdekat | Singapura | Tergantung penyedia |
| HTTPS | Otomatis | Otomatis lewat Caddy |
| Biaya | $7 per bulan untuk paket di `render.yaml` (harga Desember 2026) | Tergantung penyedia |

Mulailah dengan Render kalau belum terbiasa mengurus server.

## Pilihan gratis

Dicek Desember 2026. Ketentuan gratis sering berubah, jadi periksa lagi sebelum mendaftar.

| | Biaya | Batasan utama |
|---|---|---|
| Komputer sendiri + Cloudflare Tunnel | Gratis, tanpa akun | Hanya hidup selama komputer menyala; alamat berganti setiap dijalankan; tanpa jaminan aktif terus |
| [Oracle Cloud Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm) | Gratis | VPS yang diurus sendiri (pakai Pilihan 2); server yang menganggur 7 hari bisa diambil kembali; kuota server gratis kadang habis |
| [Northflank Sandbox](https://northflank.com/pricing) | Gratis | Tidak tidur, tetapi wajib mendaftarkan metode pembayaran; batas trafik gratis tidak disebutkan |
| [Render Free](https://render.com/docs/free) | Gratis | Tidur setelah 15 menit sepi, CPU 0,1 inti, bisa tersendat |

Google Cloud gratis tidak cocok: jatah kirim datanya hanya 1 GB per bulan dan lokasinya di Amerika. Satu pemain memakai sekitar 40 MB per jam.

Untuk main bareng teman lewat komputer sendiri, biarkan server menyala lalu jalankan:

```bash
cloudflared tunnel --url http://localhost:3456
```

Bagikan alamat `https://….trycloudflare.com` yang muncul. Tekan Ctrl+C untuk menutupnya.

## Pilihan 1: Render

1. Klik **Fork** di halaman GitHub proyek ini supaya Anda punya salinan sendiri.
2. Buat akun di [render.com](https://render.com) dan hubungkan GitHub Anda.
3. Pilih **New → Blueprint**, lalu pilih repositori tadi. Render membaca `render.yaml` dan mengisi semua pengaturan.
4. Periksa paket dan harganya, lalu setujui. Setelah selesai, game bisa dibuka di alamat `https://….onrender.com`.
5. Di layanan itu buka **Settings → Custom Domains** dan tambahkan `game.domainanda.com`.
6. Atur DNS domain Anda (lihat di bawah) dengan data **CNAME** ke alamat `….onrender.com` tadi.

Ingin mencoba gratis dulu? Ganti `plan: 0.5c-512mb` menjadi `plan: free`. Server gratis tertidur setelah 15 menit tanpa pemain, perlu sekitar satu menit untuk bangun, dan CPU-nya hanya 0,1 inti, jadi permainan bisa tersendat.

Setiap kali kode baru diunggah ke GitHub, Render memasangnya otomatis dan pertandingan yang sedang berjalan terputus. Pemain tersambung lagi sendiri ke kode ruang yang sama, tapi skornya mulai dari awal. Unggah saat sepi.

## Pilihan 2: VPS

Perlu VPS Linux dengan Docker dan Docker Compose, serta port 80 dan 443 terbuka.

1. Atur DNS domain Anda dulu (lihat di bawah) dengan data **A** ke alamat IP VPS. Sertifikat HTTPS baru bisa dibuat setelah domain mengarah ke VPS.
2. Di VPS, ambil kodenya: `git clone https://github.com/novrand/gedung-sate-under-attack.git`
3. Di folder hasilnya, buat pengaturan dan isi nama domainnya:

   ```bash
   cp .env.contoh .env && nano .env
   ```

4. Jalankan:

   ```bash
   docker compose up -d --build
   ```

5. Buka `https://game.domainanda.com`.

Untuk memasang versi baru, jalankan `git pull` lalu ulangi langkah 4. Untuk melihat catatan server: `docker compose logs -f game`.

## DNS

Atur di penyedia yang name server-nya dipakai domain Anda.

1. Buka pengaturan DNS. Di SiteGround: **Site Tools → Domain → DNS Zone Editor**.
2. Tambahkan satu data untuk nama `game`:
   - Render: jenis **CNAME**, tujuan alamat `….onrender.com`
   - VPS: jenis **A**, tujuan alamat IP VPS
3. Kalau nama `game` sudah punya data lain, hapus dulu; CNAME tidak bisa berdampingan dengan data lain. Jangan buat subdomain `game` sebagai situs di SiteGround.

Perubahan DNS bisa perlu beberapa jam sampai berlaku di mana-mana.

Untuk membuka game dari situs utama, cukup pasang tautan atau tombol ke `https://game.domainanda.com`.

## Pengaturan

| Variabel | Bawaan | Arti |
|---|---|---|
| `PORT` | 3456 | Port server; Render mengisinya sendiri |
| `MAX_ROOMS` | 20 | Jumlah ruang sekaligus, masing-masing sampai 10 pemain |
| `TRUST_PROXY` | kosong | `cf` untuk Render, `1` untuk Caddy; sudah diisi di `render.yaml` dan `compose.yaml`. Tanpa ini batas per alamat tidak berlaku |
| `MAX_CONN_PER_IP` | 20 | Koneksi per alamat internet, supaya satu warnet tetap bisa main |
| `MAX_ROOMS_PER_IP` | 3 | Ruang yang bisa dibuat dari satu alamat |
| `REJOIN_SECONDS` | 60 | Lama tempat pemain yang terputus disimpan (detik) |

- **Jangan menjalankan lebih dari satu instance.** Ruang disimpan di memori, jadi teman bisa masuk ke server yang berbeda.
- **Kuota data:** sekitar 11 KB per detik per pemain, atau kira-kira 400 MB per jam untuk satu ruang berisi 10 orang. Periksa kuota paket Anda.
- **Kapasitas:** `MAX_ROOMS` di `render.yaml` sengaja kecil (6). Pantau pemakaian CPU saat ramai sebelum menaikkannya.

## Memeriksa hasilnya

- `https://game.domainanda.com/healthz` menampilkan `ok`.
- Buka game di dua komputer, buat ruang di satu komputer, lalu masuk dari yang lain lewat tautan undangan.
- Kalau menu terbuka tetapi muncul "Tidak bisa terhubung ke server", WebSocket tidak diteruskan. Pastikan subdomain mengarah ke server game, bukan ke SiteGround.
