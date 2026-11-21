# RAYA Web

Versi web dari aplikasi Android **RAYA — Heroes Medan Raya**. Satu SPA statis
(Tanpa build step) yang memakai data **Google Sheets asli** dan endpoint
**Google Apps Script** yang sama dengan aplikasi Android.

## Menjalankan

Jangan buka `index.html` lewat `file://` karena browser memblokir `fetch` lintas
origin. Jalankan server statis dari folder ini:

```powershell
cd "C:\Users\User\Documents\Default Project\raya-web"
python -m http.server 8080
```

Lalu buka <http://localhost:8080>. Untuk pengujian di HP, jalankan server dengan
`--bind 0.0.0.0` dan akses `http://<IP-PC>:8080` dari jaringan yang sama.

## Struktur

| File | Isi |
| --- | --- |
| `index.html` | Shell SPA: splash, login, header, bottom nav, root overlay |
| `styles.css` | Design system emerald/gold, splash, login, seluruh layar |
| `js/master-data.js` | Master outlet (1.551) & master barang (588) yang di-embed |
| `js/util.js` | Format angka/tanggal, CSV parser, ikon, toast, sheet/modal, peta, foto, autocomplete |
| `js/data.js` | Endpoint, cache, parser Sheets, Apps Script POST (`R.api`) |
| `js/app.js` | Boot, splash, login, sesi, hash router, header, bottom nav |
| `js/screens-home.js` | Beranda, insight omset, misi, menu, trend |
| `js/screens-pengajuan.js` | Hub Pengajuan, rekap + validasi, form NOO/BS-CN/Inactive/Absensi |
| `js/screens-data.js` | Score Card, Rekap Depo, ROA, Laporan, Loyalti, Insentif, Heroes, Price Engine |
| `js/screens-tools.js` | Cek Omset, History, Peta, Kunjungan, Pelanggan, Chat, Profil, Panduan, Tentang, Notifikasi |
| `js/notify.js` | Polling validasi, popup ala WhatsApp, pengingat omset 13.00/14.00 + TTS |
| `assets/` | Logo, salinan CSV master, favicon |

## Sumber data (real)

- **User / login**: sheet `1-wUSyltN8btGHxBM8ANncGWr_xgPoNAtyhJlRBRSVwo` gid `0`
  (kolom `KODE SALES`, `NAMA SALES`, `PASSWORD`, `LEVEL`, `DEPO`, `FOTO PROFIL`,
  `whatsapp`).
- **Omset realtime**: `1ssi1n1H2UhSGsQsBG-dV1lcaWchBSKL9FLNrkpluDOM` gid `1648257239`.
- **Misi harian**: spreadsheet yang sama gid `1879198446`.
- **Trend**: `1ScmXq4WYJU0umExeF82AncFomajXz_is0rmHk2wyBvI` gid `2080043440`.
- **Score Card**: `1N0AB8WHFEOSVlwlaRpwljucGOrBXDGSxnjLjS1s6xgI` gid `1339176422`.
- **ROA**: `1gC5XIbtA5SCrxKTYoEPuYL0Y-RzY5GYjqoyNxJjg64Q` gid `0`.
- **Pengajuan**: `19ubFPaIp1ZPeUukWUkarl0lwHfabsQnoNQnqOr9nyL0`
  (NOO `1906718403`, BS/CN `932209069`, Inactive `0`, Absensi `568054987`).
- **Laporan**: gid `1343605242`.
- **Loyalti**: pencapaian `875842074`, plan `1802038375`, non-plan `2024625768`.
- **Promo / Price Engine**: `10DeXHLzJWrchCxwe-5T9QFtR1bki2Hc0jAVHbkStrAg` gid `0`.
- **Nabati & Insentif**: `1aW0Ccr9jujcDtRqgldRrqdtmeN4gw1bM6VVUubyOzsM` gid
  `248207488`; `1O4gIP5d78NmVDWzQ_aGOCoadBx79vgPjsX1uZUR4Tp8` gid `2127133764`
  (Hello Panda) dan `271515604` (Simba).

Semua pembacaan memakai endpoint CSV publik
`https://docs.google.com/spreadsheets/d/<id>/export?format=csv&gid=<gid>` yang
mengizinkan CORS. Data di-cache singkat di memori (30–120 detik, realtime 60
detik) agar tidak membanjiri Sheets.

## Login

Login mencocokkan **Kode Sales** dan **Password** langsung dari sheet user.
Tab **SALES** dan **ASS / SPV** harus sesuai dengan `LEVEL` akun. Sesi disimpan
di `localStorage`; “Ingat saya” juga menyimpan password agar login berikutnya
otomatis terisi.

> Endpoint login aman belum dikonfigurasi, jadi verifikasi masih dilakukan di
> sisi klien seperti perilaku aplikasi Android saat ini. Ganti ke endpoint
> server bila kredensial harus divalidasi di backend.

## Yang sudah berjalan di web

- Splash animasi emerald + login + navigasi bawah + routing hash (`#/home`).
- Beranda: omset realtime (scope depo untuk ASS), trend, misi, menu sesuai level.
- Score Card per akun login; Rekap Depo hanya untuk ASS/SPV dan nomor WhatsApp
  diambil dari kolom `whatsapp` user.
- Pengajuan: rekap NOO/BS-CN/Inactive/Absensi, peta GPS pada kartu NOO,
  detail, validasi/tolak/revisi, serta form kirim & edit ke Apps Script.
- Cek Omset, History Toko (saran tidak menutup keyboard), Peta/Kunjungan/
  Pelanggan dari master outlet, Price Engine, ROA, Laporan, Loyalti, Insentif.
- Chat Admin (polling 15 detik, kirim teks/foto) dan Profil (foto lokal per
  akun, izin notifikasi, tes pengingat).
- Notifikasi validasi: polling 10 menit, baseline agar pengajuan lama tidak
  memunculkan Notifikasi massal, popup WhatsApp-style, inbox per user.
- Pengingat omset 13.00 & 14.00 Senin–Sabtu (bukan Minggu) dengan teks suara
  TTS Bahasa Indonesia selama tab RAYA terbuka.

## Tampilan desktop

Mulai lebar layar **760 px**, RAYA memakai layout desktop: kolom aplikasi
max-width 940 px, tipografi dan kontrol diperbesar, menu utama menjadi 4 kolom
(5 kolom pada layar ≥1080 px), serta kartu ringkasan/riwayat memakai grid yang
lebih lebar. Tampilan mobile (<760 px) tidak berubah.

Saat mengubah `styles.css` atau file `js/*.js`, naikkan nilai `?v=` pada
`<script>`/`<link>` di `index.html` agar browser tidak memakai salinan cache
lama. Jika memakai GitHub Pages, lakukan hal yang sama setelah push.

## Batasan web

- **Tidak ada background service.** Pengingat omset dan polling validasi hanya
  berjalan saat tab RAYA terbuka. Browser tidak dapat menjadwalkan notifikasi
  lokal seperti Android.
- Popup pengingat tetap muncul di dalam aplikasi walau izin notifikasi sistem
  belum diberikan; izin hanya diperlukan untuk notifikasi OS.
- TTS memakai `speechSynthesis`; suara Bahasa Indonesia bergantung pada voice
  yang terpasang di perangkat/browser.
- Ranking Score Card dihitung lokal dari baris realtime (gid ranking `1391726201`
  mengembalikan HTTP 400). Kunjungan/Peta memakai master outlet karena gid
  kunjungan `1333772449` juga mengembalikan HTTP 400.
- Tidak ada service worker/offline cache; master outlet & barang di-embed agar
  layar peta/pelanggan tetap cepat.

## Chat & foto

Web mengirim aksi `chat_fetch`, `chat_send`, dan `photo_upload` ke Apps Script
pengajuan. Pastikan `apps-script/pengajuan.gs` sudah di-redeploy dengan aksi
tersebut. Versi Android lama mengirim `FETCH`/`SEND`, sehingga penulisan chat
bisa gagal bila skrip yang terpasang masih versi lama.

## Memperbarui master data

`js/master-data.js` dihasilkan dari `assets/master_outlet.csv` dan
`assets/master_barang.csv`. Ganti CSV-nya, lalu bangun ulang file JS agar daftar
outlet/barang di web ikut berubah. Formatnya:

```js
window.RAYA_MASTER = {
  outlets: [/* { kode, nama, alamat, kelurahan, kecamatan, kabupaten, rayon, type, fc, lat, lon, kdSls, namaSls } */],
  items: [/* { kode, nama, principal } */]
};
```
