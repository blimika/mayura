<?php

namespace App\Support;

use App\Models\Satker;

class MayuraDocumentation
{
    /**
     * Build complete structured User Guide content tailored to the active/primary Satker.
     *
     * @return array<string, mixed>
     */
    public static function userGuide(?Satker $satker): array
    {
        $appName = ($satker instanceof Satker && filled($satker->app_name))
            ? $satker->app_name
            : (string) config('app.name', 'MAYURA');
        $satkerName = $satker?->name ?? 'Badan Pusat Statistik';
        $satkerCode = $satker?->code ?? 'BPS';
        $baseUrl = rtrim((string) config('app.url', url('/')), '/');

        return [
            'meta' => [
                'title' => "Pedoman Penggunaan Aplikasi {$appName}",
                'subtitle' => "Panduan Lengkap Modul Admin, Operator, Viewer, dan Portal Pengunjung — {$satkerName}",
                'app_name' => $appName,
                'satker_name' => $satkerName,
                'satker_code' => $satkerCode,
                'version' => 'Edisi 2026',
                'base_url' => $baseUrl,
            ],
            'overview' => [
                'summary' => "{$appName} adalah sistem layanan terpadu berbasis web untuk mengelola Buku Tamu Digital (Kunjungan Langsung), Permintaan Layanan Online dengan pemantauan SLA, Responden Survei Kebutuhan Data (SKD), Survei Kepuasan Masyarakat (SKM), Jadwal Petugas Jaga, serta Agenda & Undangan Kegiatan berbasis QR Code.",
                'roles' => [
                    [
                        'key' => 'admin',
                        'name' => 'Admin Satker (dan Super Admin)',
                        'tagline' => 'Pengelola Konfigurasi, Master Data, Hak Akses, Disposisi & Monitoring',
                        'color' => 'navy',
                        'summary' => 'Memiliki kendali penuh atas pengaturan aplikasi, WhatsApp Gateway, Link SKD & Website BPS, template pesan, data pegawai, jenis layanan & SLA, disposisi tiket, log notifikasi, audit log, dan ekspor laporan.',
                    ],
                    [
                        'key' => 'operator',
                        'name' => 'Operator (Resepsionis, Petugas PST & PIC)',
                        'tagline' => 'Pelaksana Operasional Harian Pelayanan Pengunjung & Kegiatan',
                        'color' => 'teal',
                        'summary' => 'Melayani antrean Kunjungan Langsung, input manual tamu walk-in, memproses & mengunggah hasil Tiket Layanan, mengirim pengingat SKM & memilih Responden SKD, mengatur jadwal jaga, serta verifikasi QR undangan kegiatan.',
                    ],
                    [
                        'key' => 'viewer',
                        'name' => 'Viewer (Pimpinan / Pengawas)',
                        'tagline' => 'Pemantau Kinerja Layanan & Pengunduh Laporan (Read-Only)',
                        'color' => 'gold',
                        'summary' => 'Memantau dashboard eksekutif, tren kunjungan, kepatuhan SLA, indeks SKM, daftar Responden SKD, serta mengunduh laporan resmi Excel & PDF tanpa risiko mengubah data operasional.',
                    ],
                    [
                        'key' => 'public',
                        'name' => 'Pengunjung (Portal Publik)',
                        'tagline' => 'Akses Mandiri Layanan BPS Tanpa Login',
                        'color' => 'orange',
                        'summary' => 'Check-in Buku Tamu Digital, mengajukan permintaan layanan data daring, melacak progres tiket & mengunduh hasil layanan, mengisi Survei SKM, serta memantau Display Antrean.',
                    ],
                ],
                'shortcuts' => [
                    ['label' => 'Portal Utama', 'path' => '/', 'description' => 'Halaman depan layanan publik, status antrean live, dan daftar layanan & SLA.'],
                    ['label' => 'Buku Tamu Digital', 'path' => '/buku-tamu', 'description' => 'Registrasi mandiri kunjungan langsung PST & Urusan Kantor.'],
                    ['label' => 'Permintaan Layanan Online', 'path' => '/permintaan', 'description' => 'Pengajuan permintaan data/konsultasi statistik secara daring.'],
                    ['label' => 'Lacak Status Tiket', 'path' => '/lacak', 'description' => 'Cek progres tiket layanan & unduh file hasil menggunakan Nomor Tiket + PIN/WA.'],
                    ['label' => 'Survei Kepuasan (SKM)', 'path' => '/survei', 'description' => 'Formulir penilaian kualitas petugas serta sarana & prasarana.'],
                    ['label' => 'Display Antrean TV', 'path' => '/display-antrian', 'description' => 'Layar monitor ruang tunggu untuk panggilan antrean & daftar petugas jaga.'],
                ],
            ],
            'modules' => [
                [
                    'id' => 'admin',
                    'role' => 'Modul Admin',
                    'badge' => 'Admin & Super Admin',
                    'accent' => 'navy',
                    'intro' => 'Modul Admin digunakan untuk menyiapkan konfigurasi awal satuan kerja, mengelola master data, mengatur akun pegawai & peran, mendisposisikan tiket layanan, serta memantau audit dan notifikasi sistem.',
                    'sections' => [
                        [
                            'code' => 'A1',
                            'title' => 'Pengaturan Aplikasi, Link SKD, Website BPS & WhatsApp Gateway',
                            'menu' => 'Master Data → Settings',
                            'purpose' => 'Mengatur identitas resmi satuan kerja, tautan Survei SKD & Website BPS, serta koneksi gateway pengiriman WhatsApp otomatis.',
                            'steps' => [
                                'Buka menu Master Data → Settings pada sidebar.',
                                'Lengkapi Identitas Aplikasi & Satker: Nama Aplikasi, Nama Satker, Alamat, Email, dan Telepon.',
                                'Pada bagian Tautan SKD & Website Resmi BPS, isi Link Survei SKD (URL kuesioner SKD BPS) dan Link Website Resmi BPS (misalnya https://mataramkota.bps.go.id).',
                                'Pada kartu Konfigurasi WhatsApp Gateway, isi URL Endpoint WA Gateway dan API Key (disimpan terenkripsi di database).',
                                'Klik Simpan Pengaturan. Gunakan panel Uji Coba WhatsApp Gateway (Test WA) untuk mengirim pesan percobaan (teks atau berkas) guna memastikan koneksi aktif.',
                            ],
                            'tips' => 'Pastikan Link Survei SKD sudah diisi sebelum operator menggunakan tombol Kirim SKD pada Kunjungan Langsung, Tiket Layanan, atau menu Responden SKD.',
                        ],
                        [
                            'code' => 'A2',
                            'title' => 'Kustomisasi Template Pesan WhatsApp & Email',
                            'menu' => 'Master Data → Template Pesan WA & Email',
                            'purpose' => 'Menyesuaikan redaksi otomatis untuk 8 template WhatsApp dan 6 template Email sesuai gaya komunikasi satuan kerja.',
                            'steps' => [
                                'Buka menu Master Data → Template Pesan WA & Email.',
                                'Pilih tab WhatsApp atau Email, lalu klik jenis template yang ingin diubah (Undangan Kegiatan, Bukti Kunjungan Langsung, Tiket Baru, Pembaruan Status, Tamu Datang, Pengingat SKM, Survei SKD, atau Pengingat Jadwal Jaga).',
                                'Gunakan tombol sisipkan placeholder (seperti {{visitor_name}}, {{queue_number}}, {{skd_url}}, {{bps_website_url}}) agar data terisi otomatis.',
                                'Periksa tampilan hasil pada panel Preview di sisi kanan, lalu klik Simpan Template. Gunakan Reset ke Bawaan kapan saja bila ingin mengembalikan teks standar.',
                            ],
                            'tips' => 'Jangan mengubah nama placeholder di dalam tanda kurung kurawal ganda {{...}} agar sistem dapat menggantinya dengan data aktual.',
                        ],
                        [
                            'code' => 'A3',
                            'title' => 'Pengelolaan Unit Kerja, Jenis Layanan & SLA, serta Opsi Profil',
                            'menu' => 'Master Data → Unit Kerja / Jenis Layanan & SLA / Pekerjaan & Pendidikan',
                            'purpose' => 'Menyiapkan struktur unit pemroses, daftar layanan yang muncul di Buku Tamu & Form Online, target SLA (hari kerja), serta pilihan demografi pengunjung.',
                            'steps' => [
                                'Di menu Unit Kerja, tambahkan unit/tim kerja dan aktifkan penanda Unit PST untuk unit pelayanan statistik terpadu.',
                                'Di menu Jenis Layanan & SLA, tambahkan layanan berkategori PST atau Urusan Kantor, tentukan target SLA (hari), syarat surat pengantar, urutan tampil, dan kolom pertanyaan khusus (Custom Fields) bila diperlukan.',
                                'Di menu Pekerjaan & Pendidikan, sesuaikan daftar opsi dropdown pekerjaan dan pendidikan yang muncul pada formulir Buku Tamu dan Permintaan Online.',
                                'Di menu Pengaturan Akun → Pengaturan Buku Tamu, aktifkan atau nonaktifkan fitur pengambilan foto kamera pengunjung.',
                            ],
                            'tips' => 'Target SLA pada Jenis Layanan otomatis dipakai untuk menghitung tanggal jatuh tempo tiket dan indikator warna SLA (Hijau/Kuning/Merah).',
                        ],
                        [
                            'code' => 'A4',
                            'title' => 'Manajemen Pegawai, Peran (RBAC) & Impor Excel',
                            'menu' => 'Master Data → Pegawai & Akses',
                            'purpose' => 'Membuat akun login pegawai dan menetapkan hak akses sesuai tugas (Admin, Operator, atau Viewer).',
                            'steps' => [
                                'Buka menu Master Data → Pegawai & Akses, lalu klik Tambah Pegawai.',
                                'Isi Nama Lengkap, NIP, Username, Email, Nomor WhatsApp, Unit Kerja, dan pilih Peran (Admin / Operator / Viewer).',
                                'Untuk input banyak pegawai sekaligus, klik Impor Excel, unduh template resmi, isi data pegawai, lalu unggah kembali.',
                                'Nonaktifkan akun pegawai yang sudah mutasi/pensiun menggunakan tombol status aktif tanpa menghapus histori audit.',
                            ],
                            'tips' => 'Nomor WhatsApp pegawai yang valid diperlukan agar pengingat Jadwal Petugas Jaga dan notifikasi Tamu Datang Urusan Kantor terkirim tepat sasaran.',
                        ],
                        [
                            'code' => 'A5',
                            'title' => 'Disposisi Tiket Layanan, Monitoring Log WA, Audit Log & Multi-Satker',
                            'menu' => 'Operasional → Tiket Layanan / Monitoring → Log WA & Audit Log',
                            'purpose' => 'Menugaskan tiket permintaan data ke unit/PIC yang berwenang serta mengawasi keandalan pengiriman notifikasi dan keamanan sistem.',
                            'steps' => [
                                'Pada menu Tiket Layanan, klik Disposisi untuk memilih Unit Pemroses dan PIC Pegawai beserta catatan internal penugasan.',
                                'Pada menu Monitoring → Log Notifikasi WA, pantau riwayat pesan berstatus SENT, QUEUED, atau FAILED. Klik Kirim Ulang (Retry) pada pesan yang gagal setelah memperbaiki koneksi gateway.',
                                'Pada menu Monitoring → Audit Log, telusuri rekam jejak setiap perubahan data, login, eskalasi, pengiriman SKD, dan ekspor laporan.',
                                'Khusus Super Admin (mode Multi-Satker): kelola daftar satuan kerja di menu Satker dan gunakan Satker Switcher di pojok kanan atas untuk berpindah konteks satker.',
                            ],
                            'tips' => 'Admin juga dapat mengakses seluruh fitur operasional Operator (Kunjungan Langsung, Responden SKD, Jadwal Jaga, Event) serta menghapus data kunjungan yang belum tereskalasi.',
                        ],
                    ],
                ],
                [
                    'id' => 'operator',
                    'role' => 'Modul Operator',
                    'badge' => 'Resepsionis · Petugas PST · PIC',
                    'accent' => 'teal',
                    'intro' => 'Modul Operator dirancang agar petugas garis depan (Resepsionis, Petugas PST, dan PIC layanan) dapat melayani pengunjung dengan cepat, tertib, dan terdokumentasi otomatis.',
                    'sections' => [
                        [
                            'code' => 'O1',
                            'title' => 'Mengelola Antrean Kunjungan Langsung & Display TV',
                            'menu' => 'Operasional → Kunjungan Langsung',
                            'purpose' => 'Memantau tamu yang check-in mandiri, mencatat tamu walk-in secara manual, memanggil antrean ke layar TV, dan mencatat tindak lanjut layanan.',
                            'steps' => [
                                'Buka menu Kunjungan Langsung. Gunakan tombol Layar Display Antrean untuk membuka tampilan TV ruang tunggu di tab/monitor terpisah.',
                                'Jika tamu datang dan membutuhkan bantuan registrasi, klik Input Manual, ketik Nomor WhatsApp lalu klik Cari (profil tamu lama akan terisi otomatis), lengkapi keperluan, lalu simpan.',
                                'Untuk memanggil tamu berstatus MENUNGGU, klik tombol Panggil (status berubah menjadi DILAYANI dan nomor antrean tampil di Display TV). Gunakan Panggil Ulang jika tamu belum menuju loket.',
                                'Setelah layanan selesai, klik Selesai, pilih Petugas Penangan, isi Catatan Tindak Lanjut, lalu simpan. Anda juga dapat mengedit tindak lanjut lewat tombol Detail/Tindak Lanjut.',
                                'Jika kebutuhan data PST memerlukan pemrosesan lebih lanjut (misalnya pengolahan data mikro), klik Eskalasi Tiket agar kunjungan otomatis diubah menjadi Tiket Layanan terpantau SLA.',
                            ],
                            'tips' => 'Gunakan filter Kategori (PST / Urusan Kantor / Undangan), Status, dan Rentang Tanggal untuk memfokuskan daftar antrean hari ini.',
                        ],
                        [
                            'code' => 'O2',
                            'title' => 'Pengingat SKM & Pengiriman Link SKD pada Layanan Selesai',
                            'menu' => 'Operasional → Kunjungan Langsung / Tiket Layanan / Responden SKD',
                            'purpose' => 'Meningkatkan respons Survei Kepuasan Masyarakat (SKM) serta memilih dan mengirim tautan Survei Kebutuhan Data (SKD) BPS kepada penerima layanan.',
                            'steps' => [
                                'Pada daftar Kunjungan Langsung berstatus SELESAI yang belum mengisi penilaian, klik Ingatkan SKM untuk mengirim tautan SKM via WhatsApp dan Email.',
                                'Untuk memilih pengunjung sebagai responden SKD, klik tombol Kirim SKD pada baris Kunjungan Langsung (status SELESAI) atau pada baris/halaman detail Tiket Layanan (status SELESAI).',
                                'Sistem otomatis mengirimkan Link Survei SKD dan Link Website BPS melalui WhatsApp & Email pengunjung, lalu menandai kunjungan/tiket tersebut dengan badge Responden SKD.',
                                'Untuk pemilihan acak dalam jumlah tertentu, buka menu Responden SKD, klik Pilih Acak & Kirim SKD, tentukan jumlah acak, sumber layanan, dan rentang tanggal, klik Acak Kandidat, lalu klik Kirim Link SKD.',
                                'Di halaman Responden SKD, operator dapat memantau seluruh responden yang sudah diflag, mengirim ulang link SKD, menghapus flag bila keliru, atau klik Ekspor Excel.',
                            ],
                            'tips' => 'Fitur Pilih Acak hanya mengambil kunjungan/tiket berstatus SELESAI yang belum pernah diflag SKD sehingga tidak terjadi duplikasi pemilihan responden.',
                        ],
                        [
                            'code' => 'O3',
                            'title' => 'Memproses Tiket Layanan Online & Menjaga Kepatuhan SLA',
                            'menu' => 'Operasional → Tiket Layanan',
                            'purpose' => 'Menindaklanjuti permohonan data/konsultasi dari portal online maupun hasil eskalasi PST hingga selesai tepat waktu.',
                            'steps' => [
                                'Buka menu Tiket Layanan dan perhatikan badge SLA: Hijau (Aman), Kuning (H-1 / Jatuh Tempo Hari Ini), dan Merah (Melewati Batas SLA).',
                                'Klik Status atau buka halaman Detail tiket untuk memperbarui progres: MENUNGGU VERIFIKASI → DIPROSES → BUTUH REVISI (jika berkas pemohon kurang) → SELESAI atau DITOLAK.',
                                'Tulis Catatan Publik (terlihat oleh pemohon pada halaman Lacak & dikirim via WA/Email) serta Catatan Internal (hanya terlihat oleh pegawai).',
                                'Saat status diubah menjadi SELESAI, unggah File Hasil Layanan (PDF/Excel/ZIP) agar pemohon dapat langsung mengunduhnya dari halaman Lacak Tiket.',
                            ],
                            'tips' => 'Setiap perubahan status tiket otomatis mengirimkan notifikasi WhatsApp dan Email ke pemohon beserta tautan pelacakan.',
                        ],
                        [
                            'code' => 'O4',
                            'title' => 'Manajemen Data Pengunjung & Jadwal Petugas Jaga',
                            'menu' => 'Operasional → Data Pengunjung / Jadwal Petugas Jaga',
                            'purpose' => 'Menjaga akurasi database pengunjung dan menyusun roster petugas jaga Resepsionis & PST setiap hari.',
                            'steps' => [
                                'Di menu Data Pengunjung, cari berdasarkan nama, nomor WA, email, atau instansi. Klik Detail untuk melihat riwayat seluruh kunjungan & tiket pengunjung tersebut, atau perbarui informasi kontaknya.',
                                'Di menu Jadwal Petugas Jaga, pilih tanggal bertugas lalu tetapkan Petugas Resepsionis dan Petugas PST (Slot 1 & Slot 2) beserta catatan briefing.',
                                'Untuk menyusun jadwal satu bulan sekaligus, gunakan fitur Impor Excel (unduh template terlebih dahulu).',
                                'Klik Kirim Pengingat WA pada tanggal bertugas untuk mengirimkan pesan pengingat otomatis ke seluruh tim jaga hari tersebut. Roster hari ini otomatis tampil di Dashboard dan Display Antrean.',
                            ],
                            'tips' => 'Jadwal jaga yang terisi rapi membantu pengunjung mengetahui nama petugas yang bertugas pada layar Display Antrean.',
                        ],
                        [
                            'code' => 'O5',
                            'title' => 'Agenda Kegiatan, Undangan QR Code & Verifikasi Kehadiran',
                            'menu' => 'Events / Kegiatan → Agenda & Undangan / Verifikasi Undangan',
                            'purpose' => 'Mengelola kegiatan rapat/sosialisasi/FGD BPS mulai dari pengiriman undangan QR, konfirmasi kehadiran, check-in lokasi, tanda tangan digital, hingga cetak daftar hadir PDF.',
                            'steps' => [
                                'Buka Agenda & Undangan, klik Buat Kegiatan, lengkapi judul, tanggal, waktu, lokasi, mode undangan (Langsung atau Konfirmasi Publik), serta persyaratan/materi kegiatan.',
                                'Buka detail kegiatan untuk menambahkan peserta satu per satu atau melalui Impor Excel, lalu klik Kirim WA/Email (satuan atau semua peserta) agar peserta menerima gambar QR Code & kode undangan.',
                                'Pada hari pelaksanaan, buka menu Verifikasi Undangan (atau tab verifikasi di detail kegiatan), arahkan kamera ke QR Code peserta atau ketik kode undangan.',
                                'Minta peserta membubuhkan tanda tangan digital pada layar tablet/laptop, lalu simpan check-in.',
                                'Setelah acara selesai, klik Daftar Hadir PDF (pilih kolom yang ingin ditampilkan) untuk mengunduh daftar hadir resmi lengkap dengan tanda tangan peserta.',
                            ],
                            'tips' => 'Jika peserta hadir membawa kuota instansi, aktifkan pengaturan Kuota Instansi & Kunci Instansi agar jumlah peserta per instansi terkendali.',
                        ],
                    ],
                ],
                [
                    'id' => 'viewer',
                    'role' => 'Modul Viewer',
                    'badge' => 'Pimpinan · Pengawas (Read-Only)',
                    'accent' => 'gold',
                    'intro' => 'Modul Viewer dikhususkan bagi Pimpinan, Pengawas, atau Tim Evaluasi yang membutuhkan akses pemantauan kinerja layanan dan pengunduhan laporan resmi secara aman tanpa hak ubah data.',
                    'sections' => [
                        [
                            'code' => 'V1',
                            'title' => 'Memantau Dashboard Eksekutif & Tren Pelayanan',
                            'menu' => 'Dashboard',
                            'purpose' => 'Melihat gambaran menyeluruh performa pelayanan harian dan bulanan secara real-time dalam satu layar.',
                            'steps' => [
                                'Masuk ke aplikasi menggunakan akun ber-peran Viewer; sistem langsung menampilkan Dashboard Eksekutif.',
                                'Amati 4 kartu KPI utama: Kunjungan Langsung (hari ini vs bulan ini), Tiket Aktif & Risiko SLA, Events & Undangan, serta Skor Kepuasan Masyarakat (SKM) yang terpisah antara skor Petugas dan Sarana Prasarana.',
                                'Tinjau Grafik Tren Kunjungan (Harian & Bulanan), rata-rata waktu tunggu dan durasi layanan, serta tabel Performa SLA per unit.',
                                'Pantau panel Aktivitas Kunjungan Langsung Terbaru dan Petugas Jaga Hari Ini.',
                            ],
                            'tips' => 'Viewer tidak menampilkan tombol hapus, ubah status, atau pengaturan sistem sehingga aman digunakan saat rapat evaluasi pimpinan.',
                        ],
                        [
                            'code' => 'V2',
                            'title' => 'Meninjau Data Operasional & Daftar Responden SKD',
                            'menu' => 'Operasional → Kunjungan Langsung / Tiket Layanan / Responden SKD / Pengunjung',
                            'purpose' => 'Melakukan penelusuran rinci atas layanan berjalan, riwayat penyelesaian tiket, keterpilihan responden SKD, dan agenda kegiatan.',
                            'steps' => [
                                'Buka menu Kunjungan Langsung atau Tiket Layanan untuk memfilter data berdasarkan tanggal, status, kategori, unit, atau indikator SLA.',
                                'Klik Detail pada tiket layanan untuk membaca kronologi status, catatan penanganan, dan mengunduh dokumen terkait.',
                                'Buka menu Responden SKD untuk memantau ketercapaian pengiriman tautan SKD kepada pengguna layanan dan klik Ekspor Excel bila diperlukan untuk evaluasi.',
                                'Buka menu Agenda & Undangan untuk memantau tingkat kehadiran peserta kegiatan dan mengunduh PDF daftar hadir.',
                            ],
                            'tips' => 'Gunakan filter tanggal dan pencarian di setiap halaman operasional untuk memverifikasi kasus layanan tertentu secara cepat.',
                        ],
                        [
                            'code' => 'V3',
                            'title' => 'Mengunduh Laporan Resmi Excel & PDF',
                            'menu' => 'Operasional → Laporan & Ekspor',
                            'purpose' => 'Menghasilkan rekapitulasi berkala untuk pelaporan kinerja PST, evaluasi pelayanan publik, dan dokumentasi Zona Integritas (WBK/WBBM).',
                            'steps' => [
                                'Buka menu Laporan & Ekspor pada sidebar.',
                                'Pilih jenis laporan yang dibutuhkan: Laporan Kunjungan Langsung, Laporan Tiket Permintaan Layanan, atau Laporan Survei Kepuasan Masyarakat (SKM).',
                                'Tentukan rentang tanggal (Tanggal Dari – Tanggal Sampai) serta filter tambahan seperti kategori layanan atau status.',
                                'Klik Ekspor Excel (.xlsx) untuk olah data lanjutan, atau klik Ekspor PDF untuk mencetak dokumen resmi lengkap dengan kop satuan kerja BPS.',
                            ],
                            'tips' => 'Laporan PDF otomatis mencantumkan kop resmi BPS satuan kerja aktif beserta waktu pencetakan di bagian footer.',
                        ],
                    ],
                ],
                [
                    'id' => 'public',
                    'role' => 'Portal Pengunjung',
                    'badge' => 'Publik (Tanpa Login)',
                    'accent' => 'orange',
                    'intro' => 'Portal Publik dirancang sederhana dan ramah perangkat seluler (HP/tablet/kiosk) agar masyarakat, akademisi, dan instansi mitra dapat mengakses layanan BPS tanpa perlu membuat akun.',
                    'sections' => [
                        [
                            'code' => 'P1',
                            'title' => 'Check-In Buku Tamu Digital (Kunjungan Langsung)',
                            'menu' => 'Portal Publik → Isi Buku Tamu Digital (/buku-tamu)',
                            'purpose' => 'Mendaftar kunjungan langsung ke kantor BPS secara mandiri dan mendapatkan nomor antrean otomatis.',
                            'steps' => [
                                'Buka portal MAYURA atau pindai QR Code Buku Tamu di meja resepsionis.',
                                'Masukkan Nomor WhatsApp aktif — jika pernah berkunjung sebelumnya, data profil akan terisi otomatis.',
                                'Lengkapi nama, email (opsional, untuk bukti kunjungan & survei), data demografi singkat, serta pilih kategori layanan (PST atau Urusan Kantor) dan jenis keperluan.',
                                'Kirim formulir untuk mendapatkan Nomor Antrean (misalnya PST-001) beserta bukti kunjungan di WhatsApp/Email, lalu tunggu panggilan di Display Antrean.',
                            ],
                            'tips' => 'Mengisi alamat email membantu Anda menerima salinan bukti kunjungan, pembaruan tiket, serta tautan survei SKM/SKD secara rapi.',
                        ],
                        [
                            'code' => 'P2',
                            'title' => 'Pengajuan Permintaan Layanan Online & Pelacakan Tiket',
                            'menu' => 'Portal Publik → Ajukan Layanan Online (/permintaan) & Lacak Tiket (/lacak)',
                            'purpose' => 'Mengajukan permintaan data statistik atau konsultasi dari mana saja dan memantau progres penyelesaiannya secara transparan.',
                            'steps' => [
                                'Klik Ajukan Layanan Online, isi identitas pemohon, pilih jenis layanan, tuliskan rincian kebutuhan data, dan unggah surat pengantar jika disarankan.',
                                'Setelah terkirim, simpan Nomor Tiket dan PIN Lacak yang tampil di layar (juga dikirim otomatis ke WhatsApp & Email).',
                                'Kapan saja ingin mengecek progres, buka menu Lacak Status Tiket, masukkan Nomor Tiket dan PIN Lacak (atau 4 digit terakhir nomor WA).',
                                'Jika petugas meminta revisi berkas, unggah dokumen revisi langsung dari halaman lacak. Ketika status SELESAI, klik Unduh File Hasil Layanan.',
                            ],
                            'tips' => 'Anda tidak perlu menelepon atau datang kembali ke kantor hanya untuk mengecek status permohonan data.',
                        ],
                        [
                            'code' => 'P3',
                            'title' => 'Pengisian Survei SKM & Survei Kebutuhan Data (SKD)',
                            'menu' => 'Portal Publik → Survei SKM (/survei) & Tautan SKD dari WA/Email',
                            'purpose' => 'Memberikan penilaian dan masukan resmi demi peningkatan kualitas layanan serta produk data statistik BPS.',
                            'steps' => [
                                'Setelah layanan selesai, buka tautan Survei Kepuasan Masyarakat (SKM) dari tombol halaman portal atau pesan pengingat WA/Email.',
                                'Berikan penilaian bintang (1–5) secara terpisah untuk Keramahan/Kompetensi Petugas dan Kenyamanan Sarana & Prasarana, lalu tulis saran/masukan.',
                                'Apabila Anda terpilih sebagai Responden SKD dan menerima pesan WhatsApp/Email berisi Link Survei SKD, klik tautan tersebut untuk mengisi kuesioner SKD BPS.',
                            ],
                            'tips' => 'Penilaian dan masukan Anda dijaga kerahasiaannya dan menjadi dasar evaluasi peningkatan pelayanan BPS.',
                        ],
                    ],
                ],
            ],
            'permission_matrix' => [
                ['feature' => 'Dashboard Eksekutif & Grafik Tren', 'admin' => 'Penuh', 'operator' => 'Penuh', 'viewer' => 'Lihat'],
                ['feature' => 'Kunjungan Langsung (Panggil, Selesai, Eskalasi)', 'admin' => 'Penuh + Hapus', 'operator' => 'Kelola', 'viewer' => 'Lihat'],
                ['feature' => 'Tiket Layanan (Update Status & Upload Hasil)', 'admin' => 'Penuh + Disposisi', 'operator' => 'Proses Unit/PIC', 'viewer' => 'Lihat'],
                ['feature' => 'Kirim Link SKD & Pilih Acak Responden SKD', 'admin' => 'Penuh', 'operator' => 'Penuh', 'viewer' => 'Lihat & Ekspor'],
                ['feature' => 'Data Pengunjung (Lihat & Perbarui Profil)', 'admin' => 'Penuh', 'operator' => 'Kelola', 'viewer' => 'Lihat'],
                ['feature' => 'Jadwal Petugas Jaga & Pengingat WA', 'admin' => 'Penuh', 'operator' => 'Kelola', 'viewer' => 'Lihat'],
                ['feature' => 'Agenda Kegiatan, Undangan QR & Verifikasi', 'admin' => 'Penuh + Hapus', 'operator' => 'Kelola & Scan', 'viewer' => 'Lihat & PDF'],
                ['feature' => 'Laporan & Ekspor (Excel & PDF)', 'admin' => 'Penuh', 'operator' => 'Lihat', 'viewer' => 'Ekspor Penuh'],
                ['feature' => 'Master Data (Unit, Layanan, Pegawai, Template, Settings)', 'admin' => 'Penuh', 'operator' => 'Tidak Ada', 'viewer' => 'Tidak Ada'],
                ['feature' => 'Monitoring (Log WA Retry & Audit Log)', 'admin' => 'Penuh', 'operator' => 'Tidak Ada', 'viewer' => 'Tidak Ada'],
            ],
            'faqs' => [
                [
                    'q' => 'Mengapa tombol Kirim SKD menampilkan peringatan Link Survei SKD belum diatur?',
                    'a' => 'Admin Satker perlu mengisi alamat Link Survei SKD terlebih dahulu melalui menu Master Data → Settings pada bagian Tautan SKD & Website Resmi BPS.',
                ],
                [
                    'q' => 'Apa perbedaan antara SKM dan SKD di aplikasi MAYURA?',
                    'a' => 'SKM (Survei Kepuasan Masyarakat) adalah penilaian cepat (bintang 1–5) terhadap petugas & sarpras langsung di dalam MAYURA untuk setiap layanan. SKD (Survei Kebutuhan Data) adalah survei resmi BPS yang tautannya dikirim oleh operator (secara manual atau dipilih acak) kepada pengunjung/pemohon yang layanannya sudah selesai, lalu dicatat pada daftar Responden SKD.',
                ],
                [
                    'q' => 'Bagaimana jika pengunjung lupa membawa PIN Lacak Tiket?',
                    'a' => 'Pengunjung tetap dapat melacak tiket di halaman Lacak menggunakan Nomor Tiket dan 4 digit terakhir nomor WhatsApp yang didaftarkan, atau meminta bantuan operator mengeceknya di detail Tiket Layanan.',
                ],
                [
                    'q' => 'Apa yang harus dilakukan jika notifikasi WhatsApp gagal terkirim?',
                    'a' => 'Admin dapat membuka Monitoring → Log Notifikasi WA, memeriksa pesan error, menguji koneksi melalui Master Data → Settings (Test WA), lalu menekan tombol Kirim Ulang (Retry) pada log yang gagal.',
                ],
            ],
        ];
    }

    /**
     * Build public-safe guide payload containing ONLY the Portal Pengunjung guide (no internal Admin/Operator/Viewer docs).
     *
     * @return array<string, mixed>
     */
    public static function publicVisitorGuide(?Satker $satker): array
    {
        $full = self::userGuide($satker);
        $appName = $full['meta']['app_name'];
        $satkerName = $full['meta']['satker_name'];

        $publicModules = array_values(array_filter(
            $full['modules'],
            fn (array $mod): bool => $mod['id'] === 'public',
        ));

        $publicRoles = array_values(array_filter(
            $full['overview']['roles'],
            fn (array $role): bool => $role['key'] === 'public',
        ));

        $publicFaqs = [
            [
                'q' => 'Apakah pengunjung perlu membuat akun untuk menggunakan layanan di portal ini?',
                'a' => 'Tidak perlu. Seluruh layanan publik (Buku Tamu Digital, Permintaan Layanan Online, Lacak Status Tiket, dan Survei SKM) dapat langsung digunakan tanpa login.',
            ],
            [
                'q' => 'Bagaimana jika saya lupa PIN Lacak Tiket?',
                'a' => 'Anda tetap dapat melacak status permohonan di halaman Lacak (/lacak) menggunakan Nomor Tiket dan 4 digit terakhir nomor WhatsApp yang Anda daftarkan.',
            ],
            [
                'q' => 'Apa perbedaan antara Survei SKM dan Survei SKD BPS?',
                'a' => 'SKM (Survei Kepuasan Masyarakat) adalah penilaian cepat (bintang 1–5) terhadap petugas serta sarana & prasarana setelah menerima layanan. SKD (Survei Kebutuhan Data) adalah survei resmi BPS yang tautannya dikirim melalui WhatsApp/Email kepada pengguna layanan yang terpilih sebagai responden.',
            ],
        ];

        return [
            'meta' => [
                ...$full['meta'],
                'title' => "Panduan Portal Pengunjung {$appName}",
                'subtitle' => "Panduan Mandiri Layanan Publik (Buku Tamu, Permintaan Online, Lacak Tiket & Survei) — {$satkerName}",
            ],
            'overview' => [
                'summary' => "Panduan singkat bagi pengunjung dan pengguna data {$satkerName} untuk memanfaatkan layanan publik {$appName} secara mandiri tanpa login: check-in Buku Tamu Digital, mengajukan permintaan data daring, melacak status tiket & mengunduh hasil layanan, serta mengisi Survei SKM/SKD.",
                'roles' => $publicRoles,
                'shortcuts' => $full['overview']['shortcuts'],
            ],
            'modules' => $publicModules,
            'permission_matrix' => [],
            'faqs' => $publicFaqs,
        ];
    }

    /**
     * Build Presentation Slide Deck designed to be easy to understand for Pengunjung (Visitors) and Operator (Staff).
     *
     * @return array<string, mixed>
     */
    public static function presentation(?Satker $satker): array
    {
        $appName = ($satker instanceof Satker && filled($satker->app_name))
            ? $satker->app_name
            : (string) config('app.name', 'MAYURA');
        $satkerName = $satker?->name ?? 'Badan Pusat Statistik';
        $satkerCode = $satker?->code ?? 'BPS';
        $bpsWebsite = ($satker instanceof Satker && filled($satker->bps_website_url))
            ? $satker->bps_website_url
            : 'https://www.bps.go.id';

        return [
            'meta' => [
                'title' => "Materi Presentasi Aplikasi {$appName}",
                'subtitle' => "Panduan Visual & Praktis untuk Pengunjung dan Operator — {$satkerName}",
                'app_name' => $appName,
                'satker_name' => $satkerName,
                'satker_code' => $satkerCode,
                'bps_website_url' => $bpsWebsite,
            ],
            'slides' => [
                [
                    'number' => 1,
                    'audience' => 'all',
                    'audience_label' => 'Pengenalan',
                    'layout' => 'cover',
                    'eyebrow' => "BADAN PUSAT STATISTIK · {$satkerName} ({$satkerCode})",
                    'title' => "Mengenal {$appName}",
                    'subtitle' => 'Portal Layanan Statistik Terpadu, Buku Tamu Digital, Antrean Real-Time, & Manajemen Kegiatan dalam Satu Aplikasi',
                    'highlights' => [
                        'Cepat & Praktis untuk Pengunjung (Tanpa Perlu Buat Akun)',
                        'Terstruktur & Terpantau SLA untuk Operator & Pimpinan',
                        'Terintegrasi WhatsApp, Email, SKM, dan Responden SKD BPS',
                    ],
                    'speaker_note' => 'Sampaikan sambutan singkat dan jelaskan bahwa MAYURA hadir untuk mempermudah masyarakat mengakses layanan BPS sekaligus membantu petugas bekerja lebih cepat dan tertib.',
                ],
                [
                    'number' => 2,
                    'audience' => 'all',
                    'audience_label' => 'Pengenalan',
                    'layout' => 'comparison',
                    'eyebrow' => 'LATAR BELAKANG & MANFAAT',
                    'title' => "Kenapa Menggunakan {$appName}?",
                    'subtitle' => 'Transformasi layanan dari pencatatan manual menuju pelayanan publik modern yang transparan.',
                    'left_title' => 'Tantangan Layanan Manual',
                    'left_items' => [
                        'Pengunjung harus menulis ulang identitas setiap kali datang di buku kertas.',
                        'Pemohon sulit mengetahui sejauh mana progres permintaan datanya.',
                        'Antrean dan catatan tindak lanjut tersebar sehingga menyulitkan rekap laporan.',
                        'Pemilihan & pencatatan responden SKD maupun pengingat SKM dilakukan manual satu per satu.',
                    ],
                    'right_title' => "Solusi Bersama {$appName}",
                    'right_items' => [
                        'Cukup masukkan No. WhatsApp — data pengunjung lama otomatis terisi (auto-fill).',
                        'Nomor antrean, tiket layanan, dan tautan lacak langsung dikirim ke WA & Email.',
                        'Target SLA terpantau otomatis dengan warna indikator (Hijau, Kuning, Merah).',
                        'Kirim link SKM & pilih acak Responden SKD cukup dengan satu klik + laporan Excel/PDF instan.',
                    ],
                    'speaker_note' => 'Tekankan perbedaan paling terasa bagi pengunjung (tidak perlu isi ulang data, bisa pantau dari HP) dan bagi operator (laporan & notifikasi serba otomatis).',
                ],
                [
                    'number' => 3,
                    'audience' => 'pengunjung',
                    'audience_label' => 'Untuk Pengunjung',
                    'layout' => 'grid4',
                    'eyebrow' => 'PORTAL PUBLIK · TANPA LOGIN',
                    'title' => '4 Layanan Utama untuk Pengunjung',
                    'subtitle' => 'Semua kebutuhan layanan BPS tersedia dalam satu halaman portal yang ramah HP.',
                    'cards' => [
                        [
                            'badge' => '01 · Datang ke Kantor',
                            'title' => 'Buku Tamu Digital',
                            'desc' => 'Check-in Kunjungan Langsung PST atau Urusan Kantor secara mandiri dan langsung dapatkan nomor antrean.',
                        ],
                        [
                            'badge' => '02 · Dari Mana Saja',
                            'title' => 'Permintaan Online',
                            'desc' => 'Ajukan permintaan data statistik, publikasi, atau konsultasi secara daring tanpa harus datang ke kantor.',
                        ],
                        [
                            'badge' => '03 · Transparan',
                            'title' => 'Lacak Tiket & Unduh Hasil',
                            'desc' => 'Pantau status pengerjaan tiket secara real-time dan unduh file hasil layanan begitu selesai.',
                        ],
                        [
                            'badge' => '04 · Masukan Anda',
                            'title' => 'Survei SKM & SKD',
                            'desc' => 'Nilai keramahan petugas & fasilitas melalui SKM, serta bantu BPS lewat kuesioner SKD jika terpilih.',
                        ],
                    ],
                    'speaker_note' => 'Tunjukkan kepada pengunjung bahwa keempat layanan ini bisa dibuka langsung dari HP tanpa registrasi akun atau kata sandi.',
                ],
                [
                    'number' => 4,
                    'audience' => 'pengunjung',
                    'audience_label' => 'Untuk Pengunjung',
                    'layout' => 'steps',
                    'eyebrow' => 'PANDUAN PENGUNJUNG · KUNJUNGAN LANGSUNG',
                    'title' => '3 Langkah Mudah Berkunjung ke Kantor BPS',
                    'subtitle' => 'Alur check-in Kunjungan Langsung yang cepat di meja resepsionis atau lewat HP sendiri.',
                    'steps' => [
                        [
                            'step' => 'Langkah 1',
                            'title' => 'Buka Buku Tamu Digital',
                            'desc' => 'Pindai QR Code di meja resepsionis atau buka alamat /buku-tamu di browser HP Anda.',
                        ],
                        [
                            'step' => 'Langkah 2',
                            'title' => 'Masukkan No. WA & Keperluan',
                            'desc' => 'Ketik nomor WhatsApp (tamu yang pernah berkunjung otomatis terisi datanya), lalu pilih layanan PST atau Urusan Kantor.',
                        ],
                        [
                            'step' => 'Langkah 3',
                            'title' => 'Ambil Antrean & Tunggu Panggilan',
                            'desc' => 'Nomor antrean (contoh: PST-001) muncul di layar dan dikirim ke WA/Email. Pantau panggilan pada TV Display Antrean.',
                        ],
                    ],
                    'callout' => 'Tips Pengunjung: Isi alamat email aktif bila ingin menerima salinan bukti kunjungan serta kemudahan notifikasi layanan.',
                    'speaker_note' => 'Jelaskan bahwa bila pengunjung membawa HP, mereka bisa check-in sendiri sambil duduk; jika tidak, resepsionis siap membantu input manual.',
                ],
                [
                    'number' => 5,
                    'audience' => 'pengunjung',
                    'audience_label' => 'Untuk Pengunjung',
                    'layout' => 'steps',
                    'eyebrow' => 'PANDUAN PENGUNJUNG · LAYANAN ONLINE',
                    'title' => 'Ajukan Data Online & Lacak Tiket dari Rumah',
                    'subtitle' => 'Tidak sempat ke kantor? Ajukan layanan daring dan pantau setiap tahap penyelesaiannya.',
                    'steps' => [
                        [
                            'step' => 'Langkah 1',
                            'title' => 'Kirim Permintaan Online',
                            'desc' => 'Buka menu Ajukan Layanan Online (/permintaan), pilih jenis layanan, tulis rincian data yang dibutuhkan, dan lampirkan surat pengantar bila ada.',
                        ],
                        [
                            'step' => 'Langkah 2',
                            'title' => 'Simpan Nomor Tiket & PIN',
                            'desc' => 'Sistem langsung menerbitkan Nomor Tiket & PIN Lacak serta mengirimkannya otomatis ke WhatsApp dan Email Anda.',
                        ],
                        [
                            'step' => 'Langkah 3',
                            'title' => 'Lacak Progres & Unduh Hasil',
                            'desc' => 'Buka halaman Lacak (/lacak) dengan Nomor Tiket + PIN (atau 4 digit terakhir WA). Jika status SELESAI, file data siap diunduh.',
                        ],
                    ],
                    'callout' => 'Jika petugas memerlukan perbaikan dokumen, Anda juga bisa mengunggah berkas revisi langsung di halaman Lacak.',
                    'speaker_note' => 'Soroti transparansi layanan: pengunjung selalu tahu estimasi tanggal selesai (SLA) dan mendapat update WA setiap status berubah.',
                ],
                [
                    'number' => 6,
                    'audience' => 'pengunjung',
                    'audience_label' => 'Untuk Pengunjung',
                    'layout' => 'comparison',
                    'eyebrow' => 'PARTISIPASI PENGGUNA DATA',
                    'title' => 'Mengenal Survei SKM & SKD di BPS',
                    'subtitle' => 'Dua survei singkat yang sangat membantu BPS meningkatkan kualitas data dan pelayanan.',
                    'left_title' => 'SKM (Survei Kepuasan Masyarakat)',
                    'left_items' => [
                        'Diberikan kepada setiap pengunjung/pemohon setelah menerima layanan.',
                        'Pengisian sangat cepat (< 1 menit): cukup beri bintang 1–5 untuk Petugas dan Sarana Prasarana.',
                        'Tersedia langsung di portal /survei atau melalui tombol pengingat WA/Email.',
                        'Hasilnya tampil transparan sebagai Indeks Kepuasan Masyarakat di halaman depan.',
                    ],
                    'right_title' => 'SKD (Survei Kebutuhan Data) BPS',
                    'right_items' => [
                        'Survei resmi BPS untuk memetakan kebutuhan data dan kepuasan pengguna data statistik.',
                        'Responden dipilih oleh petugas (manual atau acak) dari pengguna yang layanannya telah selesai.',
                        'Tautan kuesioner SKD dikirim langsung melalui WhatsApp & Email resmi beserta tautan website BPS.',
                        'Masukan Anda menjadi dasar perbaikan publikasi dan layanan statistik nasional.',
                    ],
                    'speaker_note' => 'Pastikan pengunjung memahami bahwa tautan SKD yang dikirim lewat WA/Email adalah tautan resmi BPS yang aman untuk diisi.',
                ],
                [
                    'number' => 7,
                    'audience' => 'operator',
                    'audience_label' => 'Untuk Operator',
                    'layout' => 'steps',
                    'eyebrow' => 'PANDUAN OPERATOR · RITME HARIAN',
                    'title' => 'Alur Kerja Harian Operator di MAYURA',
                    'subtitle' => 'Pola kerja sederhana dari pagi hingga layanan selesai agar tidak ada tamu atau tiket terlewat.',
                    'steps' => [
                        [
                            'step' => 'Pagi (07.45)',
                            'title' => 'Cek Dashboard & Buka Display TV',
                            'desc' => 'Login ke MAYURA, periksa Jadwal Petugas Jaga Hari Ini, dan buka Layar Display Antrean di TV ruang tunggu.',
                        ],
                        [
                            'step' => 'Jam Layanan',
                            'title' => 'Layani Antrean & Proses Tiket',
                            'desc' => 'Panggil antrean Kunjungan Langsung, catat tindak lanjut, dan tangani Tiket Layanan sesuai prioritas warna SLA.',
                        ],
                        [
                            'step' => 'Setelah Selesai',
                            'title' => 'Ingatkan SKM & Kirim Link SKD',
                            'desc' => 'Kirim pengingat SKM bagi yang belum menilai, serta pilih responden SKD (satuan atau acak) dari layanan yang sudah SELESAI.',
                        ],
                    ],
                    'callout' => 'Seluruh aktivitas operator tercatat rapi secara otomatis — tidak perlu lagi menyalin ulang ke buku rekap manual.',
                    'speaker_note' => 'Jelaskan kepada operator bahwa dengan mengikuti 3 fase harian ini, operasional PST menjadi ringan dan laporan akhir bulan otomatis siap.',
                ],
                [
                    'number' => 8,
                    'audience' => 'operator',
                    'audience_label' => 'Untuk Operator',
                    'layout' => 'grid4',
                    'eyebrow' => 'PANDUAN OPERATOR · KUNJUNGAN LANGSUNG',
                    'title' => 'Mengelola Antrean Kunjungan Langsung',
                    'subtitle' => 'Semua kontrol pelayanan tatap muka tersedia dalam satu layar menu Kunjungan Langsung.',
                    'cards' => [
                        [
                            'badge' => 'Input Manual',
                            'title' => 'Bantu Tamu Walk-In',
                            'desc' => 'Klik Input Manual, cari nomor WA untuk auto-fill profil tamu lama, lalu langsung terbitkan antrean.',
                        ],
                        [
                            'badge' => 'Panggil & Recall',
                            'title' => 'Kendali Layar Display',
                            'desc' => 'Klik Panggil untuk memindahkan status ke DILAYANI, atau Panggil Ulang jika tamu belum hadir di loket.',
                        ],
                        [
                            'badge' => 'Selesai & Catatan',
                            'title' => 'Tindak Lanjut Layanan',
                            'desc' => 'Catat petugas penangan dan ringkasan data/solusi yang diberikan saat menandai kunjungan SELESAI.',
                        ],
                        [
                            'badge' => 'Eskalasi PST',
                            'title' => 'Ubah Jadi Tiket Layanan',
                            'desc' => 'Jika permintaan butuh waktu pengolahan, klik Eskalasi Tiket agar otomatis terpantau batas SLA.',
                        ],
                    ],
                    'speaker_note' => 'Demonstrasikan secara singkat urutan tombol: Panggil → Selesai (atau Eskalasi jika perlu proses lanjutan).',
                ],
                [
                    'number' => 9,
                    'audience' => 'operator',
                    'audience_label' => 'Untuk Operator',
                    'layout' => 'steps',
                    'eyebrow' => 'PANDUAN OPERATOR · TIKET LAYANAN & SLA',
                    'title' => 'Menangani Tiket Layanan Tepat Waktu',
                    'subtitle' => 'Pantau warna indikator SLA agar tidak ada permohonan data yang melewati target penyelesaian.',
                    'steps' => [
                        [
                            'step' => 'Pantau SLA',
                            'title' => 'Kenali 3 Warna Indikator SLA',
                            'desc' => 'Hijau = Aman (> 1 hari lagi), Kuning = H-1 / Jatuh Tempo Hari Ini (segera prioritaskan), Merah = Melewati Batas SLA.',
                        ],
                        [
                            'step' => 'Proses Tiket',
                            'title' => 'Perbarui Status & Beri Catatan',
                            'desc' => 'Ubah status ke DIPROSES atau BUTUH REVISI. Catatan Publik akan terkirim ke pemohon, sedangkan Catatan Internal khusus pegawai.',
                        ],
                        [
                            'step' => 'Selesaikan',
                            'title' => 'Unggah Hasil & Tandai Selesai',
                            'desc' => 'Lampirkan file hasil data saat memilih status SELESAI. Pemohon otomatis mendapat notifikasi WA & Email untuk mengunduh hasil.',
                        ],
                    ],
                    'callout' => 'Admin Satker mendisposisikan tiket ke Unit & PIC; operator di unit terkait langsung dapat memproses dan mengunggah hasilnya.',
                    'speaker_note' => 'Ingatkan operator untuk selalu menulis Catatan Publik dengan bahasa yang sopan dan jelas karena langsung dibaca oleh pemohon.',
                ],
                [
                    'number' => 10,
                    'audience' => 'operator',
                    'audience_label' => 'Untuk Operator',
                    'layout' => 'comparison',
                    'eyebrow' => 'PANDUAN OPERATOR · RESPONDEN SKD',
                    'title' => 'Memilih & Mengirim Link Survei SKD',
                    'subtitle' => 'Dua cara mudah untuk memilih Responden SKD dari Kunjungan Langsung maupun Tiket Layanan selesai.',
                    'left_title' => 'Cara 1: Kirim Langsung per Layanan',
                    'left_items' => [
                        'Buka daftar Kunjungan Langsung atau Tiket Layanan yang berstatus SELESAI.',
                        'Klik tombol Kirim SKD pada baris pengunjung/pemohon yang dipilih.',
                        'Link Survei SKD & Website BPS otomatis terkirim ke WA dan Email pengunjung.',
                        'Kunjungan/tiket otomatis mendapat badge Responden SKD dan masuk ke menu Responden SKD.',
                    ],
                    'right_title' => 'Cara 2: Pilih Acak di Menu Responden SKD',
                    'right_items' => [
                        'Buka menu Responden SKD di sidebar, lalu klik Pilih Acak & Kirim SKD.',
                        'Tentukan jumlah kandidat acak, sumber (Kunjungan / Tiket / Semua), dan rentang tanggal.',
                        'Klik Acak Kandidat untuk memilih pengguna layanan selesai yang belum pernah diflag.',
                        'Klik Kirim Link SKD untuk mengirim massal sekaligus mengekspor daftar Responden SKD ke Excel.',
                    ],
                    'speaker_note' => 'Ingatkan bahwa Link Survei SKD & Website BPS diatur sekali saja oleh Admin di menu Master Data → Settings.',
                ],
                [
                    'number' => 11,
                    'audience' => 'operator',
                    'audience_label' => 'Untuk Operator',
                    'layout' => 'steps',
                    'eyebrow' => 'PANDUAN OPERATOR · KEGIATAN & UNDANGAN QR',
                    'title' => 'Agenda Kegiatan & Check-In QR Tanpa Kertas',
                    'subtitle' => 'Kelola rapat, FGD, atau sosialisasi BPS lengkap dengan undangan QR dan tanda tangan digital.',
                    'steps' => [
                        [
                            'step' => 'Persiapan',
                            'title' => 'Buat Agenda & Kirim Undangan QR',
                            'desc' => 'Buat kegiatan di menu Agenda & Undangan, tambahkan/impor peserta Excel, lalu kirim undangan berisi QR Code via WA & Email.',
                        ],
                        [
                            'step' => 'Registrasi Hari-H',
                            'title' => 'Scan QR & Tanda Tangan Digital',
                            'desc' => 'Buka menu Verifikasi Undangan, pindai QR peserta (atau ketik kode undangan), lalu peserta cukup tanda tangan di layar.',
                        ],
                        [
                            'step' => 'Dokumentasi',
                            'title' => 'Unduh PDF Daftar Hadir Resmi',
                            'desc' => 'Pilih kolom yang diperlukan dan klik Daftar Hadir PDF untuk mencetak daftar hadir berkop BPS lengkap dengan tanda tangan.',
                        ],
                    ],
                    'callout' => 'Anda juga dapat mengunggah materi/persyaratan acara dan mengatur kuota peserta per instansi.',
                    'speaker_note' => 'Fitur ini sangat menghemat waktu panitia acara karena tidak perlu mengetik ulang daftar hadir setelah kegiatan selesai.',
                ],
                [
                    'number' => 12,
                    'audience' => 'all',
                    'audience_label' => 'Ringkasan & Akses',
                    'layout' => 'closing',
                    'eyebrow' => 'RINGKASAN PERAN & AKSES CEPAT',
                    'title' => 'Siap Melayani Lebih Cepat & Profesional',
                    'subtitle' => "Pembagian peran yang jelas menjaga layanan {$satkerName} tetap lancar, aman, dan akuntabel.",
                    'roles' => [
                        ['name' => 'Admin', 'desc' => 'Atur Settings (WA Gateway, Link SKD, Website BPS), Master Data, Template Pesan, Pegawai, Disposisi, & Audit Log.'],
                        ['name' => 'Operator', 'desc' => 'Kelola Kunjungan Langsung, Tiket Layanan & SLA, Responden SKD, Jadwal Jaga, dan Verifikasi Undangan QR.'],
                        ['name' => 'Viewer', 'desc' => 'Pantau Dashboard Eksekutif, Kinerja SLA, Skor SKM, Responden SKD, dan Unduh Laporan Excel/PDF.'],
                    ],
                    'links' => [
                        'Portal Publik: /',
                        'Buku Tamu Digital: /buku-tamu',
                        'Permintaan Online: /permintaan',
                        'Lacak Tiket: /lacak',
                        'Pedoman Lengkap: /panduan',
                        "Website BPS: {$bpsWebsite}",
                    ],
                    'speaker_note' => 'Tutup sesi dengan mengajak peserta mencoba langsung halaman Buku Tamu atau membuka link /panduan untuk mengunduh buku pedoman PDF.',
                ],
            ],
        ];
    }
}
