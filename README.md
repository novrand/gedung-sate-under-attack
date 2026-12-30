# Gedung Sate Under Attack

FPS multiplayer 5 lawan 5 di Gedung Sate, Bandung, dan Gedung Negara, Sumedang. Berjalan di browser dengan Three.js, server Node.js + WebSocket. Tidak ada langkah build dan tidak ada aset unduhan: gedung, prajurit, senjata, tekstur, dan suara semuanya dibuat oleh kode.

*A browser-based 5v5 tactical FPS set in two West Java landmarks: Gedung Sate (Bandung) and Gedung Negara with the Sumedang Larang palace next door (Sumedang). Three.js client, authoritative Node.js + WebSocket server, bots included, fully procedural assets. `npm install && npm start`, then open http://localhost:3456.*

[![Gedung Sate Under Attack](docs/menu.jpg)](https://github.com/novrand/gedung-sate-under-attack/raw/main/teaser/teaser-gedung-sate-ringan.mp4)

Klik gambar di atas untuk mengunduh [video teaser](https://github.com/novrand/gedung-sate-under-attack/raw/main/teaser/teaser-gedung-sate-ringan.mp4) (1 menit, 24 MB) yang menampilkan kedua tempat, mode Gun Game, peluru yang menembus papan kayu, dan tempat latihan menembak.

| | |
|---|---|
| ![Permainan](docs/main.jpg) | ![Ledakan](docs/ledakan.jpg) |
| ![Gedung Negara Sumedang](docs/negara.jpg) | ![Pelataran keraton](docs/keraton.jpg) |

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
- **Undangan:** buat ruang, tekan `Esc`, lalu "Salin tautan undangan". Bentuknya `http://alamat/?room=KODE&map=TEMPAT`. Kalau Anda membuka game lewat `localhost`, tautannya hanya berlaku di komputer Anda; buka lewat alamat Jaringan dulu.
- **Ruang privat** tidak muncul di daftar ruang dan hanya bisa dimasuki dengan kode.
- **Ada yang mengganggu?** Tekan `Esc`, buka "Keluarkan pemain", lalu pilih namanya. Pemain lain memilih dengan `J` (setuju) atau `K` (tolak) selama 20 detik. Butuh lebih dari separuh suara, minimal dua, jadi hanya bisa di ruang berisi tiga pemain atau lebih. Yang dikeluarkan tidak bisa masuk ruang itu lagi selama 10 menit; larangannya memakai tanda acak di browser dan alamat jaringan, jadi orang yang berniat masih bisa mengakalinya.
- Slot kosong diisi bot (bisa dimatikan di Pengaturan sebelum membuat ruang). Bot keluar sendiri saat pemain masuk.

## Tempat

Pilih di menu sebelum bermain. Tautan undangan sudah memuat tempatnya, dan kode ruang di tempat lain otomatis memindahkan pemain ke sana.

| Tempat | Situs A | Situs B | Ciri |
|---|---|---|---|
| Gedung Sate, Bandung | Museum, sayap timur | Kantor, sayap barat | Dua lantai, tangga besar, halaman depan sampai Jl. Diponegoro, halaman samping, taman belakang |
| Gedung Negara, Sumedang | Aula Gedung Negara | Pelataran keraton | Halaman depan, selasar kantor, keraton bertembok, kolam Empang, kantor dua lantai |

Kawasan Gedung Sate (sekitar 206 × 250 m) mengikuti data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL): Jl. Diponegoro, jalan masuk, gedung DPRD, Kantor Pusat Pos Indonesia, Masjid Al-Muttaqin, taman belakang, lapangan tenis, serta gedung dan jalan di latar. Skalanya 0,9 kali ukuran asli. Yang perkiraan: tinggi dan rupa muka gedung tetangga, isi taman, kendaraan, dan beda tinggi tanah di depan. Gedung tetangga tidak bisa dimasuki, dan area masjid berada di luar batas main. Satu ronde di peta ini 135 detik, di peta lain 115 detik.

Letak dan ukuran luar bangunan di peta Sumedang diambil dari © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL), lalu dirapatkan supaya pas untuk permainan. Pembagian ruang di dalam gedung dan rupa bangunan keraton adalah perkiraan. Masjid Agung dan Tugu Lingga hanya latar, dan gedung pusaka keraton tidak bisa dimasuki.

## Mode

| Mode | Aturan |
|---|---|
| Jinak Bom | Merah memasang bom di situs A atau B, Biru bertahan dan menjinakkan. Tim pertama yang meraih 8 ronde menang, tukar sisi setelah 7 ronde. |
| Deathmatch | Hidup lagi setelah 3 detik, semua senjata gratis. Tim pertama yang meraih 60 poin menang, atau skor tertinggi setelah 10 menit. |
| Gun Game | Setiap kill langsung mengganti senjatamu: dua putaran semua senjata api Pindad, lalu sangkur, total 15 tingkat. Yang pertama menusuk musuh di tingkat terakhir menang; bila 15 menit habis, tingkat tertinggi menang. Menusuk musuh kapan saja juga menaikkan tingkatmu dan menurunkan korban satu tingkat. Tidak ada belanja dan granat, peluru cadangan tidak habis, dan pemain yang baru masuk mulai dari tingkat terendah yang sedang dipakai. Urutannya bisa diubah di `shared/mode.js`. |
| Latihan menembak | Tombolnya di bawah "Main sekarang". Tujuh sasaran diam, jongkok, dan bergerak yang tidak membalas; semua senjata gratis dan peluru tidak habis. Di layar tampil akurasi, kerusakan, dan jarak tiap tembakan. Tekan `U` untuk uji 30 detik; rekornya disimpan di browser. Ruangnya privat, teman bisa ikut lewat tautan undangan. |

### Menembus dinding

Peluru bisa menembus bahan tipis, dan melemah setiap kali menembus. Kill lewat dinding ditandai ▥ di daftar kill.

| Bahan | Pistol, PM3, SG-1 | SS1, SS2 | SPR-3 |
|---|---|---|---|
| Papan dan jendela kayu | Tembus, melemah | Tembus | Tembus |
| Tanaman pagar | Tembus, melemah | Tembus | Tembus |
| Peti kayu besar, batang pohon | Tertahan | Tertahan | Tembus, jauh lebih lemah |
| Tembok tipis di dalam gedung (20–40 cm) | Tertahan | Hanya yang 20 cm, jauh lebih lemah | Tembus, melemah |
| Tembok luar, batu tebal, karung pasir, kendaraan | Tertahan | Tertahan | Tertahan |

## Kontrol

| Tombol | Fungsi |
|---|---|
| W A S D | Bergerak |
| Mouse, klik kiri | Membidik, menembak |
| Klik kanan | Teropong SPR-3 |
| Spasi / C / Shift | Lompat / jongkok / jalan senyap |
| R | Isi peluru |
| E | Ambil senjata di lantai; tahan untuk memasang atau menjinakkan bom |
| 1–5, Q | Ganti senjata, senjata terakhir |
| B | Belanja (di area awal) |
| G | Jatuhkan senjata yang dipegang, atau bom |
| Z, lalu 1–8 | Pesan radio ke tim; bot menuruti "Ikuti saya", "Butuh bantuan", "Tahan posisi", dan "Serbu" |
| Tab | Papan skor |
| Enter / T | Obrolan semua / tim |
| Esc | Jeda, undangan, pindah tim, keluarkan pemain |
| H | Buka atau tutup petunjuk tombol di layar |
| U | Mulai atau hentikan uji 30 detik di latihan menembak |
| J / K | Setuju / tolak saat ada voting |

Semua tombol di atas selain Esc bisa diganti di **Atur tombol**, termasuk ke tombol samping mouse. Warna, ukuran, dan bentuk bidikan diatur di **Bidikan**. Keduanya ada di menu awal dan menu jeda.

Suara langkah dan tembakan punya arah depan, belakang, kiri, kanan, dan atas; paling terasa di headphone. Bila memakai speaker dan terasa aneh, matikan **Suara 3D** di pengaturan.

Bila koneksi putus, permainan menyambung lagi sendiri. Server menyimpan tempat, tim, skor, uang, dan senjata selama 60 detik (30 detik bila tabnya ditutup atau dimuat ulang). Selama itu prajuritnya tetap berdiri di tempat dan bisa tertembak. Lamanya bisa diubah dengan variabel `REJOIN_SECONDS`.

## Memasang di internet

Pilihan gratis dan berbayar, beserta langkahnya, ada di [PASANG-ONLINE.md](PASANG-ONLINE.md). Game ini butuh server yang terus menyala dan mendukung WebSocket, jadi GitHub Pages, hosting statis, dan kebanyakan hosting bersama (cPanel dan sejenisnya) tidak cukup.

Untuk mencoba cepat dari komputer sendiri tanpa hosting, pasang [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) lalu jalankan perintah di bawah selagi server menyala. Siapa pun yang punya tautannya bisa masuk selama perintah itu berjalan.

```powershell
cloudflared tunnel --url http://localhost:3456
```

## Struktur

| Lokasi | Isi |
|---|---|
| `shared/` | Fisika dan data senjata; dipakai server dan klien |
| `shared/maps/` | Denah tiap tempat: tembok, benda, lampu, situs bom, jalur bot |
| `server/` | HTTP + WebSocket, aturan ronde, bot, navigasi |
| `public/js/` | Klien: dunia, prajurit, senjata, efek, suara, HUD |
| `public/js/scenes/` | Tampilan khas tiap tempat |
| `public/assets/probes-*.bin` | Pencahayaan tak langsung hasil bake |
| `public/assets/kepala.glb` | Kepala prajurit dari Blender, sumbernya `model/kepala.blend` |
| `public/assets/badan.glb` | Badan, seragam, helm, tangan, dan perlengkapan prajurit dari Blender, sumbernya `model/badan.blend` |
| `public/assets/tangan.glb` | Kedua tangan untuk sudut pandang pertama, dari Blender, sumbernya `model/tangan.blend` |
| `public/assets/senjata.glb` | Kedua belas senjata dari Blender, sumbernya `model/senjata.blend` |
| `tools/` | `npm run bake` dan `npm test` |
| `teaser/` | Video teaser. Adegannya diatur di `public/js/teaser.js` dan direkam lewat `/teaser.html`, peta demi peta lalu disatukan otomatis |

Server yang menentukan gerak, peluru, dan kerusakan. Klien hanya mengirim input, lalu memprediksi hasilnya supaya terasa langsung. Tembakan dihitung dengan kompensasi lag.

Musuh yang tertutup tembok tidak dikirim ke pemain (`server/pandangan.js`), begitu juga nyawa, uang, dan pembawa bom lawan, sehingga cheat tembus pandang tidak punya data untuk ditampilkan. Langkah dan isi ulang musuh yang tidak terlihat tetap terdengar, tetapi letaknya dibulatkan sekitar 2 meter. Batasnya: musuh dikirim sesaat sebelum benar-benar terlihat supaya tidak muncul mendadak; musuh di balik mobil, pohon, karung pasir, atau asap tetap dikirim; letak penembak terlihat dari garis pelurunya. Cheat yang membidik otomatis tidak dicegah oleh cara ini. Peta baru tidak perlu diatur khusus.

Mengubah senjata: `shared/weapons.js` (`pen` = daya tembus; kerasnya tiap bahan ada di `shared/tembus.js`). Letak sasaran latihan: `LATIHAN` di berkas tiap tempat. Mengubah tembok atau lampu: berkas tempatnya di `shared/maps/`, lalu jalankan `npm run bake` (atau satu tempat saja: `npm run bake -- negara`) supaya cahaya di dalam gedung ikut berubah. Arah dan warna matahari (`SUN`, `SUNC`) ada di berkas yang sama dan juga perlu `npm run bake`. Awan dan gunung: `public/js/sky.js`. Potret dan ikon senjata di HUD difoto dari model 3D saat memuat: `public/js/icons.js`. Lama ronde, uang, dan jumlah pemain ada di bagian atas `server/room.js`.

Bentuk prajurit: `public/js/body.js` (badan, empat wajah, perlengkapan, tiga tingkat rincian menurut jarak), `public/js/hands.js` (letak genggaman, dan tangan cadangan bila berkas Blender tidak ada), `public/js/skinmat.js` (kulit, kain loreng, kaca), dan `public/js/mimic.js` (kedipan, lirikan, dan raut wajah). Lihat dari dekat di `/models.html`.

Kepala dari Blender: buka `model/kepala.blend`, ubah bentuk, tekstur, atau shape key-nya, simpan, lalu jalankan `blender -b model/kepala.blend --python model/ekspor.py`. Keempat wajah berasal dari satu kepala: shape key `kacamata` dan `kumis` mengubah bentuknya, sedangkan `kain_leher` dan `kain_balaklava` adalah kain yang menutupinya. Nama shape key dan benda jangan diganti karena dipakai `public/js/wajah.js`. Untuk membuat ulang semuanya dari bahan MakeHuman, pakai skrip di `model/buat/`. Bila berkas `.glb` tidak ada, game kembali ke wajah dari `body.js` (bandingkan lewat `/models.html?lama`).

Badan dan seragam dari Blender: buka `model/badan.blend`, ubah, simpan, lalu jalankan `blender -b model/badan.blend --python model/ekspor-badan.py`. Isinya `dekat` (rincian penuh) dan `sedang` (dipakai mulai sekitar 7 meter), keduanya memakai satu tekstur dan kerangka 16 tulang yang namanya jangan diganti. Atribut `_kelas` menentukan bahan tiap bagian (kain, rompi, warna tim, kulit lars, dan seterusnya); warnanya diatur di `public/js/badan.js` dan palet tim di `public/js/body.js`. Untuk membuat ulang dari awal, jalankan skrip di `model/buat/` berurutan: `tubuh.py`, `pose_tangan.py`, `kain.py` (sekali dengan `BAGIAN=celana`, sekali dengan `BAGIAN=jaket`), `lengkap.py` (sekali untuk tiap `GRUP`: `rompi`, `ransel`, `kaki`, `lengan`, `helm`, `lars`), `tangan.py` (sekali dengan `SISI=R`, sekali dengan `SISI=L`), `rakit.py`, lalu `akhir.py`. Semuanya memakai folder kerja dari variabel `KERJA`, dan `tubuh.py` dan `pose_tangan.py` perlu data MakeHuman di `MAKEHUMAN`. Bila berkasnya tidak ada, game memakai badan, helm, dan tangan dari `body.js`.

Tangan untuk sudut pandang pertama ada di `model/tangan.blend`, dengan tekstur sendiri yang lebih rapat. Ubah, simpan, lalu jalankan `blender -b model/tangan.blend --python model/ekspor-tangan.py`. Untuk membuat ulang, jalankan `rakit_tangan.py` setelah `tangan.py`. Tangan dibuat dalam posisi menggenggam senjata, jadi kalau genggamannya digeser, tangan pada badan (`rakit.py`) dan tangan ini dibuat ulang bersama.

Senjata dari Blender: buka `model/senjata.blend`, ubah, simpan, lalu jalankan `blender -b model/senjata.blend --python model/ekspor-senjata.py`. Tiap senjata punya satu tekstur dan paling banyak tiga bagian: badan (`ss2`), magasin (`ss2_m`), dan kokang (`ss2_s`), masing-masing dengan versi jauh (`_jauh`) yang dipakai mulai 5 meter. Nama benda jangan diganti. Titik nol adalah genggaman tangan kanan, dan letak ujung laras, tangan kiri, magasin, serta tuas kokang tersimpan di properti `info`. Untuk membuat ulang dari kode: `model/buat/senjata.py` (bentuk; alat bentuknya di `logam.py`), `panggang_senjata.py` (tekstur), lalu `rakit_senjata.py`. Pemuatnya `public/js/senjata.js`; bila berkasnya tidak ada, `public/js/guns.js` membentuk senjata sederhana dari kode.

Gerakan prajurit: `public/js/soldier.js` (langkah, bobot badan, reaksi tertembak), `public/js/ragdoll.js` (tubuh jatuh), dan `public/js/reload.js` (urutan isi peluru). Semuanya hanya tampilan di klien; area kena tembakan tetap dihitung server di `shared/physics.js`.

Menambah tempat baru: buat denahnya di `shared/maps/` dan tampilannya di `public/js/scenes/` dengan `negara.js` sebagai contoh, daftarkan di `shared/maps/list.js` dan `index.js`, tambahkan tombolnya di `public/index.html`, jalankan `npm run bake`, lalu `npm test` untuk memeriksa semua titik penting terjangkau.

## Batasan

- Cheat tembus pandang sangat dibatasi (lihat bagian Struktur), speedhack dan kerusakan palsu ditolak server, tetapi bidikan otomatis belum terdeteksi. Gunakan voting untuk mengeluarkan pemain yang curang.
- Belum ada akun, peringkat, atau penyimpanan skor.
- Gedung dibuat dari referensi umum, bukan hasil pengukuran arsitek. Tata ruang dalam disesuaikan untuk permainan.

## Lisensi

[MIT](LICENSE). Bebas dipasang, diubah, dan dibagikan, asal pemberitahuan hak ciptanya tetap disertakan.

Kepala di `model/kepala.blend` dan `public/assets/kepala.glb` dibuat dari bentuk dasar, tekstur kulit, mata, dan bulu mata [MakeHuman](https://github.com/makehumancommunity/makehuman) yang berlisensi CC0. Badan dan tangan di `model/badan.blend`, `model/tangan.blend`, `public/assets/badan.glb`, dan `public/assets/tangan.glb` memakai bentuk tubuh dari sumber yang sama; seragam, sarung tangan, helm, dan perlengkapannya dibuat sendiri.

Senjata di `model/senjata.blend` dan `public/assets/senjata.glb` dibuat sendiri, bentuknya mengikuti foto produk PT Pindad. Proyek ini tidak berafiliasi dengan PT Pindad, dan angka kekuatan senjatanya adalah setelan permainan.
