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
        $satkerName = $satker instanceof Satker ? $satker->name : 'Badan Pusat Statistik';
        $satkerCode = $satker instanceof Satker ? $satker->code : 'BPS';
        $baseUrl = rtrim((string) config('app.url', url('/')), '/');
        $serviceStart = ($satker instanceof Satker && filled($satker->service_start_time))
            ? substr((string) $satker->service_start_time, 0, 5)
            : '08:00';
        $serviceEnd = ($satker instanceof Satker && filled($satker->service_end_time))
            ? substr((string) $satker->service_end_time, 0, 5)
            : '16:00';
        $serviceHours = "{$serviceStart} – {$serviceEnd} WITA";

        return [
            'meta' => [
                'title' => "Pedoman Penggunaan Aplikasi {$appName}",
                'subtitle' => "Panduan Lengkap Modul Admin, Operator, Viewer, dan Portal Pengunjung — {$satkerName}",
                'app_name' => $appName,
                'satker_name' => $satkerName,
                'satker_code' => $satkerCode,
                'version' => 'Edisi 2026 · Terbaru',
                'base_url' => $baseUrl,
            ],
            'overview' => [
                'summary' => "{$appName} adalah sistem layanan terpadu berbasis web untuk mengelola Buku Tamu Digital (Kunjungan Langsung sesuai jam layanan Senin–Jumat), Permintaan Layanan Online 24 jam dengan pemantauan SLA hari kerja, notifikasi terima kasih & Survei Kepuasan Masyarakat (SKM) otomatis yang dapat diperbaiki, Responden Survei Kebutuhan Data (SKD), Jadwal Petugas Jaga, serta Agenda, Konfirmasi Instansi, & Undangan Kegiatan berbasis QR Code.",
                'roles' => [
                    [
                        'key' => 'admin',
                        'name' => 'Admin Satker (dan Super Admin)',
                        'tagline' => 'Pengelola Konfigurasi, Jam Layanan, Master Data, Hak Akses & Monitoring',
                        'color' => 'navy',
                        'summary' => 'Mengatur identitas satker, Jam Layanan Kunjungan Langsung (Senin–Jumat), Hari Libur Nasional, WhatsApp Gateway, Link SKD & Website BPS, 10 template WA & 6 template Email, data pegawai, jenis layanan & SLA, disposisi tiket, log WA, audit log, dan ekspor laporan.',
                    ],
                    [
                        'key' => 'operator',
                        'name' => 'Operator (Resepsionis, Petugas PST & PIC)',
                        'tagline' => 'Pelaksana Operasional Harian Pelayanan Pengunjung & Kegiatan',
                        'color' => 'teal',
                        'summary' => 'Melayani antrean Kunjungan Langsung, input manual tamu walk-in, memantau profil & galeri foto pengunjung, memproses Tiket Layanan (dengan notifikasi WA permintaan online masuk), mengelola SKM & Responden SKD, menyusun jadwal jaga, serta mengelola Agenda, Konfirmasi Instansi, & verifikasi QR (dengan opsi TTD fleksibel).',
                    ],
                    [
                        'key' => 'viewer',
                        'name' => 'Viewer (Pimpinan / Pengawas)',
                        'tagline' => 'Pemantau Kinerja Layanan & Pengunduh Laporan (Read-Only)',
                        'color' => 'gold',
                        'summary' => 'Memantau dashboard eksekutif, tren kunjungan, kepatuhan SLA, indeks SKM, daftar Responden SKD, riwayat kegiatan, serta mengunduh laporan resmi Excel & PDF tanpa risiko mengubah data operasional.',
                    ],
                    [
                        'key' => 'public',
                        'name' => 'Pengunjung (Portal Publik)',
                        'tagline' => 'Akses Mandiri Layanan BPS Tanpa Login',
                        'color' => 'orange',
                        'summary' => 'Check-in Buku Tamu Digital pada jam layanan (Senin–Jumat), mengajukan permintaan layanan data online 24 jam, melacak progres tiket & mengunduh hasil, mengisi atau memperbaiki penilaian Survei SKM, mengonfirmasi kehadiran kegiatan instansi, serta memantau Display Antrean.',
                    ],
                ],
                'shortcuts' => [
                    ['label' => 'Portal Utama', 'path' => '/', 'description' => 'Halaman depan layanan publik, status jam layanan & buka kembali, antrean live, serta daftar layanan & SLA.'],
                    ['label' => 'Buku Tamu Digital', 'path' => '/buku-tamu', 'description' => 'Registrasi mandiri kunjungan langsung PST & Urusan Kantor pada hari kerja & jam layanan.'],
                    ['label' => 'Permintaan Layanan Online', 'path' => '/permintaan', 'description' => 'Pengajuan permintaan data/konsultasi statistik secara daring (buka 24 jam, diproses pada hari kerja).'],
                    ['label' => 'Lacak Status Tiket', 'path' => '/lacak', 'description' => 'Cek progres tiket layanan, unggah revisi, & unduh file hasil menggunakan Nomor Tiket + PIN/4 digit WA.'],
                    ['label' => 'Survei Kepuasan (SKM)', 'path' => '/survei', 'description' => 'Formulir penilaian petugas & sarpras (otomatis mendeteksi kode kunjungan/tiket serta mendukung edit penilaian).'],
                    ['label' => 'Display Antrean TV', 'path' => '/display-antrian', 'description' => 'Layar monitor ruang tunggu untuk panggilan antrean, petugas jaga, dan informasi jam layanan/buka kembali.'],
                ],
            ],
            'modules' => [
                [
                    'id' => 'admin',
                    'role' => 'Modul Admin',
                    'badge' => 'Admin & Super Admin',
                    'accent' => 'navy',
                    'intro' => 'Modul Admin digunakan untuk menyiapkan konfigurasi awal satuan kerja, mengatur jam layanan & hari libur nasional, mengelola master data dan template pesan, mengatur akun pegawai & peran, mendisposisikan tiket layanan, serta memantau audit dan notifikasi sistem.',
                    'sections' => [
                        [
                            'code' => 'A1',
                            'title' => 'Pengaturan Aplikasi, Jam Layanan, Link SKD, Website BPS & WA Gateway',
                            'menu' => 'Master Data → Settings',
                            'purpose' => 'Mengatur identitas resmi satuan kerja, Jam Layanan Kunjungan Langsung (Senin–Jumat), tautan Survei SKD & Website BPS, serta koneksi gateway pengiriman WhatsApp otomatis.',
                            'steps' => [
                                'Buka menu Master Data → Settings pada sidebar.',
                                'Lengkapi Identitas Aplikasi & Satker: Nama Aplikasi, Nama Satker, Alamat, Email, dan Telepon.',
                                "Pada bagian Jam Layanan Kunjungan Langsung (Senin–Jumat), tentukan Jam Buka dan Jam Tutup layanan (saat ini: {$serviceHours}). Pengaturan ini mengendalikan jam buka check-in Buku Tamu Digital sekaligus jendela pengiriman notifikasi otomatis (kunjungan, permintaan online masuk ke petugas, terima kasih & SKM, dan pembaruan tiket).",
                                'Pada bagian Tautan SKD & Website Resmi BPS, isi Link Survei SKD (URL kuesioner SKD BPS) dan Link Website Resmi BPS (misalnya https://mataramkota.bps.go.id).',
                                'Pada kartu Konfigurasi WhatsApp Gateway, isi URL Endpoint WA Gateway dan API Key (disimpan terenkripsi di database), lalu klik Simpan Pengaturan dan uji koneksi melalui panel Test WA.',
                            ],
                            'tips' => 'Di luar hari kerja (Sabtu, Minggu, Hari Libur) atau di luar jam layanan, Portal Publik, Buku Tamu, dan Display Antrean otomatis menampilkan informasi jadwal buka kembali (hari ini pukul buka bila sebelum jam layanan, atau hari kerja berikutnya setelah jam tutup).',
                        ],
                        [
                            'code' => 'A2',
                            'title' => 'Kustomisasi Template Pesan WhatsApp & Email',
                            'menu' => 'Master Data → Template Pesan WA & Email',
                            'purpose' => 'Menyesuaikan redaksi otomatis untuk 10 template WhatsApp dan 6 template Email sesuai gaya komunikasi satuan kerja.',
                            'steps' => [
                                'Buka menu Master Data → Template Pesan WA & Email.',
                                'Pilih tab WhatsApp (10 template) atau Email (6 template), lalu pilih jenis template: Undangan Kegiatan, Bukti Kunjungan Langsung, Tiket Baru, Pembaruan Status Tiket, Tamu Datang Urusan Kantor, Pengingat/Terima Kasih SKM Otomatis, Survei SKD, Pengingat Jadwal Jaga, Notifikasi Permintaan Online Baru (ke Petugas PST/Admin), atau Reset Kata Sandi Sementara (Lupa Password WA).',
                                'Gunakan tombol sisipkan placeholder (seperti {{visitor_name}}, {{queue_number}}, {{feedback_url}}, {{skd_url}}, {{temporary_password}}) agar data terisi otomatis.',
                                'Periksa tampilan hasil pada panel Preview di sisi kanan, lalu klik Simpan Template. Gunakan Reset ke Bawaan kapan saja bila ingin mengembalikan teks standar.',
                            ],
                            'tips' => 'Jangan mengubah nama placeholder di dalam tanda kurung kurawal ganda {{...}} agar sistem dapat menggantinya dengan data aktual.',
                        ],
                        [
                            'code' => 'A3',
                            'title' => 'Pengelolaan Unit Kerja, Jenis Layanan & SLA, Hari Libur, serta Opsi Profil',
                            'menu' => 'Master Data → Unit Kerja / Jenis Layanan & SLA / Hari Libur / Pekerjaan & Pendidikan',
                            'purpose' => 'Menyiapkan struktur unit pemroses, daftar layanan beserta target SLA hari kerja, kalender hari libur nasional/cuti bersama, serta pilihan demografi pengunjung.',
                            'steps' => [
                                'Di menu Unit Kerja, tambahkan unit/tim kerja dan aktifkan penanda Unit PST untuk unit pelayanan statistik terpadu (penerima notifikasi permintaan online baru).',
                                'Di menu Jenis Layanan & SLA, tambahkan layanan berkategori PST atau Urusan Kantor, tentukan target SLA (hari kerja), syarat surat pengantar, urutan tampil, dan kolom pertanyaan khusus (Custom Fields) bila diperlukan.',
                                'Di menu Hari Libur, tambahkan daftar Hari Libur Nasional & Cuti Bersama (tersedia impor preset libur nasional maupun input manual). Tanggal libur otomatis menutup kunjungan langsung, menampilkan info buka kembali pada Display Antrean, serta dikecualikan dari perhitungan SLA hari kerja.',
                                'Di menu Pekerjaan & Pendidikan, sesuaikan opsi dropdown formulir; dan di Pengaturan Akun → Pengaturan Buku Tamu, atur aktif/tidaknya pengambilan foto kamera pengunjung.',
                            ],
                            'tips' => 'Perbarui daftar Hari Libur Nasional setiap awal tahun agar perhitungan target SLA tiket dan jadwal buka layanan selalu akurat.',
                        ],
                        [
                            'code' => 'A4',
                            'title' => 'Manajemen Pegawai, Peran (RBAC), Impor Excel & Pemulihan Kata Sandi',
                            'menu' => 'Master Data → Pegawai & Akses / Halaman Login (Lupa Kata Sandi)',
                            'purpose' => 'Membuat akun login pegawai, menetapkan hak akses (Admin, Operator, Viewer), serta memahami alur reset kata sandi mandiri melalui WhatsApp maupun Email.',
                            'steps' => [
                                'Buka menu Master Data → Pegawai & Akses, lalu klik Tambah Pegawai dan isi Nama Lengkap, NIP, Username, Email, Nomor WhatsApp aktif, Unit Kerja, serta Peran (Admin / Operator / Viewer).',
                                'Untuk input banyak pegawai sekaligus, klik Impor Excel, unduh template resmi, isi data pegawai, lalu unggah kembali.',
                                'Nonaktifkan akun pegawai yang sudah mutasi/pensiun menggunakan tombol status aktif tanpa menghapus histori audit.',
                                'Jika pegawai lupa kata sandi, arahkan ke halaman Login → Lupa Kata Sandi. Tersedia dua metode: (1) Via WhatsApp — masukkan Username & Nomor WhatsApp terdaftar untuk menerima kata sandi sementara yang wajib langsung diganti setelah login; atau (2) Via Email — jika pegawai belum memiliki nomor WhatsApp valid, tautan reset kata sandi dapat dikirim ke email terdaftar.',
                            ],
                            'tips' => 'Pastikan Nomor WhatsApp pegawai selalu aktif dan terisi benar agar pengingat Jadwal Jaga, notifikasi Permintaan Online Baru, Tamu Datang, dan fitur Lupa Kata Sandi via WhatsApp berjalan lancar.',
                        ],
                        [
                            'code' => 'A5',
                            'title' => 'Disposisi Tiket Layanan, Monitoring Log WA, Audit Log & Multi-Satker',
                            'menu' => 'Operasional → Tiket Layanan / Monitoring → Log WA & Audit Log',
                            'purpose' => 'Menugaskan tiket permintaan data ke unit/PIC yang berwenang serta mengawasi keandalan pengiriman notifikasi dan keamanan sistem.',
                            'steps' => [
                                'Pada menu Tiket Layanan, klik Disposisi untuk memilih Unit Pemroses dan PIC Pegawai beserta catatan internal penugasan.',
                                'Pada menu Monitoring → Log Notifikasi WA, pantau riwayat pesan berstatus SENT, QUEUED, atau FAILED. Klik Kirim Ulang (Retry) pada pesan yang gagal setelah memperbaiki koneksi gateway.',
                                'Pada menu Monitoring → Audit Log, telusuri rekam jejak setiap perubahan data, login, reset kata sandi, eskalasi, pengiriman SKD, dan ekspor laporan.',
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
                            'title' => 'Mengelola Antrean Kunjungan Langsung, Jam Layanan & Display TV',
                            'menu' => 'Operasional → Kunjungan Langsung',
                            'purpose' => 'Memantau tamu yang check-in mandiri pada jam layanan (Senin–Jumat), mencatat tamu walk-in secara manual, memanggil antrean ke layar TV, dan menuntaskan layanan dengan notifikasi SKM otomatis.',
                            'steps' => [
                                "Buka menu Kunjungan Langsung. Layanan tatap muka aktif pada hari kerja (Senin–Jumat) pukul {$serviceHours} di luar hari libur. Gunakan tombol Layar Display Antrean untuk membuka tampilan TV ruang tunggu (menampilkan info jadwal buka kembali secara otomatis di luar jam layanan).",
                                'Jika tamu datang dan membutuhkan bantuan registrasi, klik Input Manual, ketik Nomor WhatsApp lalu klik Cari (profil tamu lama terisi otomatis), lengkapi keperluan, lalu simpan.',
                                'Untuk memanggil tamu berstatus MENUNGGU, klik tombol Panggil (status berubah ke DILAYANI dan nomor antrean tampil di Display TV). Gunakan Panggil Ulang jika tamu belum menuju loket.',
                                'Setelah layanan selesai, klik Selesai, pilih Petugas Penangan, isi Catatan Tindak Lanjut, lalu simpan. Sistem otomatis mengirimkan pesan Terima Kasih & Tautan SKM via WA/Email pada jam layanan (kecuali kunjungan dieskalasi ke tiket).',
                                'Jika kebutuhan data PST memerlukan pemrosesan lebih lanjut, klik Eskalasi Tiket agar kunjungan otomatis diubah menjadi Tiket Layanan terpantau SLA.',
                            ],
                            'tips' => 'Gunakan filter Kategori (PST / Urusan Kantor / Undangan), Status, dan Rentang Tanggal untuk memfokuskan daftar antrean hari ini.',
                        ],
                        [
                            'code' => 'O2',
                            'title' => 'Notifikasi SKM Otomatis & Pengiriman Link Responden SKD',
                            'menu' => 'Operasional → Kunjungan Langsung / Tiket Layanan / Responden SKD',
                            'purpose' => 'Memastikan setiap penerima layanan mendapatkan tautan terima kasih & SKM secara otomatis saat selesai, serta memilih dan mengirim tautan Survei Kebutuhan Data (SKD) BPS.',
                            'steps' => [
                                'Setiap Kunjungan Langsung, Tiket Layanan, atau Agenda Kegiatan (untuk peserta berstatus HADIR) yang dinyatakan SELESAI pada hari kerja & jam layanan akan otomatis mengirimkan pesan Terima Kasih & Tautan SKM ke WhatsApp dan Email pengunjung/peserta tanpa duplikasi.',
                                'Bagi kunjungan berstatus SELESAI yang belum sempat mengisi penilaian, operator tetap dapat menekan tombol Ingatkan SKM untuk mengirim pengingat manual.',
                                'Untuk memilih pengguna layanan sebagai Responden SKD, klik tombol Kirim SKD pada baris Kunjungan Langsung (SELESAI) atau pada Tiket Layanan (SELESAI). Link Survei SKD & Website BPS otomatis terkirim ke WA & Email beserta badge Responden SKD.',
                                'Untuk pemilihan acak dalam jumlah tertentu, buka menu Responden SKD, klik Pilih Acak & Kirim SKD, tentukan jumlah kandidat, sumber layanan, dan rentang tanggal, klik Acak Kandidat, lalu klik Kirim Link SKD.',
                                'Di halaman Responden SKD, pantau daftar responden yang sudah diflag, kirim ulang link SKD bila perlu, hapus flag jika keliru, atau klik Ekspor Excel.',
                            ],
                            'tips' => 'Jika kunjungan langsung dieskalasi menjadi Tiket Layanan, notifikasi terima kasih & SKM otomatis menunggu hingga Tiket Layanan tersebut dinyatakan SELESAI agar pengunjung tidak menerima pesan ganda.',
                        ],
                        [
                            'code' => 'O3',
                            'title' => 'Memproses Tiket Layanan Online & Menjaga Kepatuhan SLA',
                            'menu' => 'Operasional → Tiket Layanan',
                            'purpose' => 'Menindaklanjuti permohonan data/konsultasi dari portal online (buka 24 jam) maupun hasil eskalasi PST hingga selesai tepat waktu sesuai target SLA hari kerja.',
                            'steps' => [
                                'Saat ada permintaan layanan online baru masuk pada hari kerja & jam layanan, sistem otomatis mengirimkan notifikasi WhatsApp (Permintaan Online Baru) kepada Petugas PST yang sedang bertugas hari itu (atau anggota Unit PST/Admin).',
                                'Buka menu Tiket Layanan dan perhatikan badge SLA (dihitung berdasarkan hari kerja di luar akhir pekan & hari libur): Hijau (Aman), Kuning (H-1 / Jatuh Tempo Hari Ini), dan Merah (Melewati Batas SLA).',
                                'Klik Status atau buka halaman Detail tiket untuk memperbarui progres: MENUNGGU VERIFIKASI → DIPROSES → BUTUH REVISI (jika berkas pemohon kurang) → SELESAI atau DITOLAK. Tulis Catatan Publik (terlihat pemohon) dan Catatan Internal (khusus pegawai).',
                                'Saat status diubah menjadi SELESAI, unggah File Hasil Layanan (PDF/Excel/ZIP). Pemohon otomatis menerima notifikasi unduh hasil beserta pesan Terima Kasih & Tautan SKM via WA/Email pada jam layanan.',
                            ],
                            'tips' => 'Permintaan online yang masuk di luar jam layanan atau pada hari libur tetap tersimpan aman di daftar Tiket Layanan dan mulai dihitung target SLA-nya pada hari kerja berikutnya.',
                        ],
                        [
                            'code' => 'O4',
                            'title' => 'Profil & Galeri Foto Pengunjung serta Jadwal Petugas Jaga',
                            'menu' => 'Operasional → Data Pengunjung / Jadwal Petugas Jaga',
                            'purpose' => 'Menjaga akurasi database pengunjung lengkap dengan dokumentasi foto kunjungan, serta menyusun roster petugas jaga Resepsionis & PST setiap hari.',
                            'steps' => [
                                'Di menu Data Pengunjung, cari berdasarkan nama, nomor WA, email, atau instansi. Klik Detail untuk melihat profil lengkap, Foto Pengunjung Terbaru, riwayat kunjungan & tiket, serta Galeri Foto Kunjungan.',
                                'Klik foto pada kartu profil, Galeri Foto Kunjungan, atau tabel riwayat untuk membuka Lightbox Preview dengan navigasi antar foto, metadata kunjungan, tampilan ukuran penuh, dan tombol unduh foto.',
                                'Di menu Jadwal Petugas Jaga, pilih tanggal bertugas lalu tetapkan Petugas Resepsionis dan Petugas PST (Slot 1 & Slot 2) beserta catatan briefing, atau gunakan Impor Excel untuk menyusun jadwal satu bulan sekaligus.',
                                'Klik Kirim Pengingat WA pada tanggal bertugas untuk mengirim pengingat otomatis ke tim jaga. Petugas PST yang terjadwal hari ini juga otomatis menjadi penerima notifikasi Permintaan Online Baru.',
                            ],
                            'tips' => 'Jadwal jaga yang terisi rapi membantu pengunjung mengetahui nama petugas yang bertugas pada layar Display Antrean sekaligus memastikan notifikasi tiket online masuk langsung ke petugas PST yang jaga.',
                        ],
                        [
                            'code' => 'O5',
                            'title' => 'Agenda Kegiatan, Konfirmasi Instansi, Undangan QR & Opsi TTD',
                            'menu' => 'Events / Kegiatan → Agenda & Undangan / Verifikasi Undangan',
                            'purpose' => 'Mengelola kegiatan rapat/sosialisasi/FGD BPS secara menyeluruh: pengaturan opsi tanda tangan, konfirmasi peserta per instansi, antrean WA dengan konfirmasi, scan QR, hingga cetak daftar hadir PDF.',
                            'steps' => [
                                'Buka Agenda & Undangan, klik Buat Kegiatan, lengkapi judul, tanggal, waktu, lokasi, mode undangan (Langsung atau Konfirmasi Publik), kuota instansi, materi, serta centang atau kosongkan opsi Perlu Tanda Tangan (TTD) saat Kehadiran sesuai kebutuhan acara.',
                                'Pada halaman Detail & Scan Peserta, tambahkan peserta satu per satu atau melalui Impor Excel. Saat menekan tombol Antrekan WA / Kirim WA (satuan maupun massal), sistem akan menampilkan dialog konfirmasi terlebih dahulu sebelum memproses pengiriman agar terhindar dari pengiriman tidak sengaja.',
                                'Untuk kegiatan dengan Formulir Konfirmasi Kehadiran Instansi: 1 nomor WhatsApp dibatasi untuk 1 instansi; 1 nomor WA & 1 email PIC dapat dipakai bersama oleh seluruh peserta dalam kuota instansi tersebut (dengan nama berbeda), atau masing-masing peserta diperbolehkan mengisi nomor WA/email pribadinya. Setiap peserta tetap mendapatkan Kode & QR Code Undangan masing-masing.',
                                'Pada hari pelaksanaan, buka Verifikasi Undangan (atau tab Scan Peserta), pindai QR Code atau ketik kode undangan. Jika opsi Perlu TTD aktif, peserta membubuhkan tanda tangan digital; jika tidak diwajibkan, check-in langsung selesai tanpa pop-up TTD.',
                                'Setelah acara selesai, klik Daftar Hadir PDF (kolom TTD otomatis menyesuaikan pengaturan acara) untuk mengunduh daftar hadir resmi. Saat status kegiatan ditandai SELESAI (COMPLETED), peserta berstatus HADIR otomatis menerima notifikasi Terima Kasih & Tautan SKM pada jam layanan.',
                            ],
                            'tips' => 'Nonaktifkan opsi Perlu Tanda Tangan (TTD) pada kegiatan berskala besar atau non-formal agar antrean registrasi QR di lokasi berjalan jauh lebih cepat.',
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
                            'title' => 'Meninjau Data Operasional, Profil Pengunjung & Responden SKD',
                            'menu' => 'Operasional → Kunjungan Langsung / Tiket Layanan / Responden SKD / Pengunjung',
                            'purpose' => 'Melakukan penelusuran rinci atas layanan berjalan, riwayat penyelesaian tiket, dokumentasi pengunjung, keterpilihan responden SKD, dan agenda kegiatan.',
                            'steps' => [
                                'Buka menu Kunjungan Langsung atau Tiket Layanan untuk memfilter data berdasarkan tanggal, status, kategori, unit, atau indikator SLA.',
                                'Klik Detail pada tiket layanan untuk membaca kronologi status, catatan penanganan, dan mengunduh dokumen terkait, atau buka Detail Pengunjung untuk melihat riwayat dan galeri foto kunjungan.',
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
                            'purpose' => 'Mendaftar kunjungan langsung ke kantor BPS secara mandiri pada hari kerja & jam layanan untuk mendapatkan nomor antrean otomatis.',
                            'steps' => [
                                "Layanan kunjungan langsung dibuka pada hari kerja (Senin–Jumat) pukul {$serviceHours} di luar hari libur nasional. Jika diakses di luar jam layanan, halaman otomatis menampilkan informasi jadwal buka kembali.",
                                'Buka portal MAYURA atau pindai QR Code Buku Tamu di meja resepsionis.',
                                'Masukkan Nomor WhatsApp aktif — jika pernah berkunjung sebelumnya, data profil akan terisi otomatis (auto-fill).',
                                'Lengkapi nama, email (opsional, untuk bukti kunjungan & survei), data demografi singkat, serta pilih kategori layanan (PST atau Urusan Kantor) dan jenis keperluan.',
                                'Kirim formulir untuk mendapatkan Nomor Antrean (misalnya PST-001) beserta bukti kunjungan di WhatsApp/Email, lalu tunggu panggilan di Display Antrean.',
                            ],
                            'tips' => 'Mengisi alamat email membantu Anda menerima salinan bukti kunjungan, pembaruan tiket, serta tautan survei SKM/SKD secara rapi.',
                        ],
                        [
                            'code' => 'P2',
                            'title' => 'Pengajuan Permintaan Layanan Online (24 Jam) & Pelacakan Tiket',
                            'menu' => 'Portal Publik → Ajukan Layanan Online (/permintaan) & Lacak Tiket (/lacak)',
                            'purpose' => 'Mengajukan permintaan data statistik atau konsultasi dari mana saja kapan saja (24 jam) dan memantau progres penyelesaiannya secara transparan.',
                            'steps' => [
                                'Klik Ajukan Layanan Online (dapat diakses 24 jam termasuk akhir pekan/hari libur), isi identitas pemohon, pilih jenis layanan, tuliskan rincian kebutuhan data, dan unggah surat pengantar jika disarankan.',
                                'Setelah terkirim, simpan Nomor Tiket dan PIN Lacak yang tampil di layar (juga dikirim otomatis ke WhatsApp & Email pada hari kerja & jam layanan).',
                                'Kapan saja ingin mengecek progres, buka menu Lacak Status Tiket, masukkan Nomor Tiket dan PIN Lacak (atau 4 digit terakhir nomor WA).',
                                'Jika petugas meminta revisi berkas, unggah dokumen revisi langsung dari halaman lacak. Ketika status SELESAI, klik Unduh File Hasil Layanan.',
                            ],
                            'tips' => 'Target waktu penyelesaian (SLA) dihitung berdasarkan hari kerja (di luar Sabtu, Minggu, dan hari libur nasional).',
                        ],
                        [
                            'code' => 'P3',
                            'title' => 'Pengisian & Perbaikan Survei SKM serta Survei Kebutuhan Data (SKD)',
                            'menu' => 'Portal Publik → Survei SKM (/survei) & Tautan SKD dari WA/Email',
                            'purpose' => 'Memberikan atau memperbarui penilaian layanan secara mudah setelah layanan selesai demi peningkatan kualitas pelayanan dan data statistik BPS.',
                            'steps' => [
                                'Setelah kunjungan, tiket layanan, atau kegiatan dinyatakan selesai, Anda otomatis menerima pesan Terima Kasih & Tautan SKM melalui WhatsApp/Email (pada jam layanan), atau dapat membuka langsung menu /survei.',
                                'Masukkan kode kunjungan (VIS-...) atau nomor tiket (PST-.../REQ-...) — sistem otomatis mendeteksi jenis kode meskipun Anda memilih tab yang berbeda.',
                                'Berikan penilaian bintang (1–5) untuk Keramahan/Kompetensi Petugas dan Kenyamanan Sarana & Prasarana, lalu tulis saran/masukan dan kirim.',
                                'Apabila Anda sudah pernah mengisi SKM sebelumnya dan ingin memperbarui penilaian, cukup masukkan kembali kode layanan tersebut lalu klik tombol Edit / Perbaiki Penilaian untuk mengubah skor atau komentar tanpa membuat data ganda.',
                                'Apabila Anda terpilih sebagai Responden SKD dan menerima pesan WhatsApp/Email berisi Link Survei SKD resmi BPS, klik tautan tersebut untuk mengisi kuesioner SKD.',
                            ],
                            'tips' => 'Penilaian dan masukan Anda dijaga kerahasiaannya dan menjadi dasar evaluasi peningkatan pelayanan BPS.',
                        ],
                        [
                            'code' => 'P4',
                            'title' => 'Konfirmasi Kehadiran Kegiatan Instansi & Undangan QR Code',
                            'menu' => 'Tautan Konfirmasi Kehadiran Kegiatan dari Undangan Resmi',
                            'purpose' => 'Mengonfirmasi daftar peserta yang mewakili instansi pada kegiatan BPS dan memperoleh kode QR unik masing-masing peserta.',
                            'steps' => [
                                'Buka tautan Formulir Konfirmasi Kehadiran yang tercantum pada undangan kegiatan BPS.',
                                'Isi nama instansi, nama & nomor WhatsApp/Email PIC instansi, serta daftar nama peserta sesuai kuota instansi yang diberikan.',
                                'Satu nomor WhatsApp dibatasi untuk satu instansi pada kegiatan yang sama. Untuk beberapa peserta dalam satu instansi, Anda dapat menggunakan 1 akun WhatsApp & 1 Email PIC secara bersama, atau mengisi nomor WhatsApp/Email berbeda untuk masing-masing peserta.',
                                'Setelah konfirmasi dikirim, sistem menerbitkan Kode & QR Code Undangan terpisah untuk setiap peserta (misalnya 3 peserta = 3 QR Code unik) dan mengirimkannya ke WhatsApp/Email.',
                                'Pada hari kegiatan, tunjukkan QR Code masing-masing peserta kepada panitia di meja registrasi untuk proses check-in cepat.',
                            ],
                            'tips' => 'Simpan gambar QR Code atau tangkapan layar bukti konfirmasi di HP masing-masing peserta agar registrasi di lokasi berlangsung kurang dari 5 detik.',
                        ],
                    ],
                ],
            ],
            'permission_matrix' => [
                ['feature' => 'Dashboard Eksekutif & Grafik Tren', 'admin' => 'Penuh', 'operator' => 'Penuh', 'viewer' => 'Lihat'],
                ['feature' => 'Kunjungan Langsung (Panggil, Selesai, Eskalasi)', 'admin' => 'Penuh + Hapus', 'operator' => 'Kelola', 'viewer' => 'Lihat'],
                ['feature' => 'Tiket Layanan (Update Status & Upload Hasil)', 'admin' => 'Penuh + Disposisi', 'operator' => 'Proses Unit/PIC', 'viewer' => 'Lihat'],
                ['feature' => 'SKM Otomatis, Kirim Link SKD & Pilih Acak SKD', 'admin' => 'Penuh', 'operator' => 'Penuh', 'viewer' => 'Lihat & Ekspor'],
                ['feature' => 'Data Pengunjung (Profil, Riwayat & Galeri Foto)', 'admin' => 'Penuh', 'operator' => 'Kelola', 'viewer' => 'Lihat'],
                ['feature' => 'Jadwal Petugas Jaga & Pengingat WA', 'admin' => 'Penuh', 'operator' => 'Kelola', 'viewer' => 'Lihat'],
                ['feature' => 'Agenda Kegiatan, Opsi TTD, Undangan QR & Scan', 'admin' => 'Penuh + Hapus', 'operator' => 'Kelola & Scan', 'viewer' => 'Lihat & PDF'],
                ['feature' => 'Laporan & Ekspor (Excel & PDF)', 'admin' => 'Penuh', 'operator' => 'Lihat', 'viewer' => 'Ekspor Penuh'],
                ['feature' => 'Master Data (Settings, Jam Layanan, Hari Libur, Template, Pegawai)', 'admin' => 'Penuh', 'operator' => 'Tidak Ada', 'viewer' => 'Tidak Ada'],
                ['feature' => 'Monitoring (Log WA Retry & Audit Log)', 'admin' => 'Penuh', 'operator' => 'Tidak Ada', 'viewer' => 'Tidak Ada'],
            ],
            'faqs' => [
                [
                    'q' => 'Kapan jam layanan Kunjungan Langsung dan bagaimana dengan Permintaan Online di luar jam kerja?',
                    'a' => "Kunjungan Langsung dilayani pada hari kerja (Senin–Jumat) pukul {$serviceHours} di luar hari libur nasional, dan dapat disesuaikan Admin di Master Data → Settings. Permintaan Layanan Online tetap dibuka 24 jam, sementara pemrosesan, perhitungan target SLA, dan pengiriman notifikasi otomatis berjalan pada hari kerja & jam layanan.",
                ],
                [
                    'q' => 'Apakah pengunjung yang sudah mengisi Survei SKM dapat mengubah penilaiannya?',
                    'a' => 'Ya. Pengunjung cukup membuka kembali halaman Survei SKM (/survei), memasukkan kode kunjungan atau nomor tiket yang sama, lalu menekan tombol Edit / Perbaiki Penilaian untuk memperbarui skor bintang maupun komentar tanpa membuat data ganda.',
                ],
                [
                    'q' => 'Bagaimana cara pegawai memulihkan akun jika lupa kata sandi?',
                    'a' => 'Pada halaman Login, klik Lupa Kata Sandi. Pilih tab Via WhatsApp lalu masukkan Username dan Nomor WhatsApp terdaftar untuk menerima kata sandi sementara via WA (wajib diganti setelah login). Jika belum memiliki nomor WA valid, pilih tab Via Email untuk menerima tautan reset kata sandi melalui email.',
                ],
                [
                    'q' => 'Pada Konfirmasi Kehadiran Instansi, apakah 1 nomor WhatsApp boleh digunakan untuk beberapa peserta?',
                    'a' => 'Ya, untuk peserta dalam 1 instansi yang sama sesuai kuota. Satu nomor WhatsApp & Email PIC dapat digunakan bersama oleh beberapa peserta (nama berbeda), atau peserta tetap diperbolehkan memasukkan nomor WA/Email pribadinya. Namun 1 nomor WA dibatasi untuk 1 instansi per kegiatan, dan setiap peserta tetap memperoleh QR Code undangan sendiri.',
                ],
                [
                    'q' => 'Apa perbedaan antara SKM dan SKD di aplikasi MAYURA?',
                    'a' => 'SKM (Survei Kepuasan Masyarakat) adalah penilaian cepat (bintang 1–5) terhadap petugas & sarpras yang tautannya dikirim otomatis setelah layanan selesai. SKD (Survei Kebutuhan Data) adalah survei resmi BPS yang tautannya dikirim oleh operator (manual atau dipilih acak) kepada penerima layanan selesai dan dicatat pada daftar Responden SKD.',
                ],
                [
                    'q' => 'Bagaimana jika pengunjung lupa membawa PIN Lacak Tiket atau notifikasi WA gagal terkirim?',
                    'a' => 'Pengunjung tetap dapat melacak tiket di /lacak menggunakan Nomor Tiket + 4 digit terakhir nomor WA. Jika notifikasi WA gagal terkirim, Admin dapat memeriksa pesan error di Monitoring → Log Notifikasi WA, menguji koneksi di Master Data → Settings (Test WA), lalu menekan tombol Kirim Ulang (Retry).',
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
        $serviceStart = ($satker instanceof Satker && filled($satker->service_start_time))
            ? substr((string) $satker->service_start_time, 0, 5)
            : '08:00';
        $serviceEnd = ($satker instanceof Satker && filled($satker->service_end_time))
            ? substr((string) $satker->service_end_time, 0, 5)
            : '16:00';
        $serviceHours = "{$serviceStart} – {$serviceEnd} WITA";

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
                'a' => 'Tidak perlu. Seluruh layanan publik (Buku Tamu Digital, Permintaan Layanan Online, Lacak Status Tiket, Survei SKM, dan Konfirmasi Kehadiran Kegiatan) dapat langsung digunakan tanpa login.',
            ],
            [
                'q' => 'Kapan jam layanan Kunjungan Langsung dan apakah Permintaan Online bisa diajukan di luar jam kerja?',
                'a' => "Kunjungan Langsung dilayani pada hari kerja (Senin–Jumat) pukul {$serviceHours} di luar hari libur nasional. Permintaan Layanan Online tetap dapat diajukan 24 jam setiap hari, dan akan diproses petugas pada hari kerja dengan perhitungan SLA hari kerja.",
            ],
            [
                'q' => 'Bagaimana jika saya lupa PIN Lacak Tiket?',
                'a' => 'Anda tetap dapat melacak status permohonan di halaman Lacak (/lacak) menggunakan Nomor Tiket dan 4 digit terakhir nomor WhatsApp yang Anda daftarkan.',
            ],
            [
                'q' => 'Apakah penilaian Survei SKM yang sudah dikirim dapat diubah kembali?',
                'a' => 'Ya. Buka halaman Survei SKM (/survei), masukkan kode kunjungan atau nomor tiket Anda, lalu klik Edit / Perbaiki Penilaian untuk memperbarui skor bintang atau saran/masukan.',
            ],
            [
                'q' => 'Apa perbedaan antara Survei SKM dan Survei SKD BPS?',
                'a' => 'SKM (Survei Kepuasan Masyarakat) adalah penilaian cepat (bintang 1–5) terhadap petugas serta sarana & prasarana yang tautannya dikirim otomatis setelah layanan selesai. SKD (Survei Kebutuhan Data) adalah survei resmi BPS yang tautannya dikirim melalui WhatsApp/Email kepada pengguna layanan yang terpilih sebagai responden.',
            ],
        ];

        return [
            'meta' => [
                ...$full['meta'],
                'title' => "Panduan Portal Pengunjung {$appName}",
                'subtitle' => "Panduan Mandiri Layanan Publik (Buku Tamu, Permintaan Online 24 Jam, Lacak Tiket, Survei & Kegiatan) — {$satkerName}",
            ],
            'overview' => [
                'summary' => "Panduan singkat bagi pengunjung dan pengguna data {$satkerName} untuk memanfaatkan layanan publik {$appName} secara mandiri tanpa login: check-in Buku Tamu Digital pada jam layanan ({$serviceHours}), mengajukan permintaan data online 24 jam, melacak status tiket & mengunduh hasil layanan, mengisi atau memperbaiki Survei SKM/SKD, serta konfirmasi kehadiran kegiatan QR.",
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
        $satkerName = $satker instanceof Satker ? $satker->name : 'Badan Pusat Statistik';
        $satkerCode = $satker instanceof Satker ? $satker->code : 'BPS';
        $bpsWebsite = ($satker instanceof Satker && filled($satker->bps_website_url))
            ? $satker->bps_website_url
            : 'https://www.bps.go.id';
        $serviceStart = ($satker instanceof Satker && filled($satker->service_start_time))
            ? substr((string) $satker->service_start_time, 0, 5)
            : '08:00';
        $serviceEnd = ($satker instanceof Satker && filled($satker->service_end_time))
            ? substr((string) $satker->service_end_time, 0, 5)
            : '16:00';
        $serviceHours = "{$serviceStart} – {$serviceEnd} WITA";

        return [
            'meta' => [
                'title' => "Materi Paparan Aplikasi {$appName}",
                'subtitle' => "Panduan Visual & Praktis Layanan Digital Terpadu untuk Pengunjung dan Operator — {$satkerName}",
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
                    'subtitle' => 'Portal Layanan Statistik Terpadu, Buku Tamu Digital, Permintaan Online 24 Jam, & Manajemen Kegiatan QR dalam Satu Platform',
                    'highlights' => [
                        "Layanan Publik Tanpa Login: Buku Tamu ({$serviceHours}), Permintaan Online 24 Jam & Lacak Tiket",
                        'Otomasi Cerdas: Jam Layanan Senin–Jumat, SLA Hari Kerja, & Notifikasi Terima Kasih + SKM Otomatis',
                        'Terintegrasi Penuh: 10 Template WA, 6 Email, Responden SKD, Konfirmasi Instansi QR & Dashboard Eksekutif',
                    ],
                    'speaker_note' => 'Sampaikan sambutan singkat dan tekankan bahwa MAYURA menyatukan seluruh layanan tatap muka, daring, survei SKM/SKD, hingga kegiatan BPS dalam satu ekosistem yang cepat, transparan, dan mudah digunakan.',
                ],
                [
                    'number' => 2,
                    'audience' => 'all',
                    'audience_label' => 'Pengenalan',
                    'layout' => 'comparison',
                    'eyebrow' => 'TRANSFORMASI PELAYANAN PUBLIK',
                    'title' => "Kenapa Menggunakan {$appName}?",
                    'subtitle' => 'Mengatasi hambatan pencatatan manual menuju pelayanan publik modern yang responsif dan akuntabel.',
                    'left_title' => 'Tantangan Layanan Manual',
                    'left_items' => [
                        'Pengunjung menulis ulang identitas setiap datang dan tidak tahu jadwal/antrean secara langsung.',
                        'Pemohon sulit memantau progres permintaan data serta kapan target penyelesaiannya.',
                        'Pengingat SKM, pemilihan responden SKD, dan rekap daftar hadir kegiatan dikerjakan manual satu per satu.',
                        'Notifikasi dan kontrol jam layanan tidak terpusat sehingga rawan terlewat saat petugas sibuk.',
                    ],
                    'right_title' => "Keunggulan Bersama {$appName}",
                    'right_items' => [
                        'Auto-fill profil lewat No. WhatsApp, antrean TV real-time, dan info jam layanan / buka kembali otomatis.',
                        'Permintaan online buka 24 jam, notifikasi WA langsung ke petugas PST jaga, & indikator SLA 3 warna.',
                        'Notifikasi terima kasih + tautan SKM otomatis saat layanan selesai (bisa diperbaiki) & pilih acak SKD 1 klik.',
                        'Konfirmasi kehadiran instansi, QR unik per peserta, opsi TTD fleksibel, serta ekspor Excel/PDF instan.',
                    ],
                    'speaker_note' => 'Tekankan manfaat nyata bagi dua pihak: pengunjung mendapatkan kepastian dan transparansi tanpa login, sementara petugas menghemat waktu berkat otomasi notifikasi dan laporan.',
                ],
                [
                    'number' => 3,
                    'audience' => 'pengunjung',
                    'audience_label' => 'Untuk Pengunjung',
                    'layout' => 'grid4',
                    'eyebrow' => 'PORTAL PUBLIK · TANPA LOGIN',
                    'title' => '4 Layanan Utama untuk Pengunjung',
                    'subtitle' => 'Seluruh layanan publik BPS dapat diakses langsung dari ponsel tanpa perlu membuat akun.',
                    'cards' => [
                        [
                            'badge' => '01 · Datang ke Kantor',
                            'title' => 'Buku Tamu Digital',
                            'desc' => "Check-in mandiri Kunjungan Langsung (Senin–Jumat, {$serviceHours}) dengan auto-fill WA & nomor antrean otomatis.",
                        ],
                        [
                            'badge' => '02 · Buka 24 Jam',
                            'title' => 'Permintaan Online',
                            'desc' => 'Ajukan permintaan data statistik atau konsultasi kapan saja dari mana saja; diproses pada hari kerja sesuai SLA.',
                        ],
                        [
                            'badge' => '03 · Transparan',
                            'title' => 'Lacak Tiket & Unduh Hasil',
                            'desc' => 'Pantau progres tiket secara real-time dengan PIN/4 digit WA, unggah revisi berkas, & unduh hasil begitu SELESAI.',
                        ],
                        [
                            'badge' => '04 · Partisipasi',
                            'title' => 'SKM, SKD & Kegiatan QR',
                            'desc' => 'Isi atau perbaiki penilaian SKM dari tautan otomatis, isi SKD BPS bila terpilih, serta konfirmasi kehadiran kegiatan QR.',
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
                    'subtitle' => "Alur check-in Kunjungan Langsung pada hari kerja (Senin–Jumat, {$serviceHours}) di meja resepsionis atau HP sendiri.",
                    'steps' => [
                        [
                            'step' => 'Langkah 1',
                            'title' => 'Pindai QR & Cek Jam Layanan',
                            'desc' => 'Pindai QR Code di meja resepsionis atau buka /buku-tamu. Jika di luar jam layanan, layar menampilkan jadwal buka kembali secara otomatis.',
                        ],
                        [
                            'step' => 'Langkah 2',
                            'title' => 'Masukkan No. WA & Keperluan',
                            'desc' => 'Ketik nomor WhatsApp (tamu lama otomatis terisi datanya), lengkapi email opsional, lalu pilih layanan PST atau Urusan Kantor.',
                        ],
                        [
                            'step' => 'Langkah 3',
                            'title' => 'Ambil Antrean & Pantau Display',
                            'desc' => 'Nomor antrean (mis. PST-001) tampil di layar dan dikirim ke WA/Email. Pantau panggilan pada TV Display Antrean ruang tunggu.',
                        ],
                    ],
                    'callout' => "Kunjungan langsung dibuka Senin–Jumat pukul {$serviceHours} (di luar hari libur nasional). Di luar jam tersebut, Anda tetap dapat mengajukan Permintaan Online 24 jam.",
                    'speaker_note' => 'Jelaskan bahwa pengunjung bisa check-in sendiri sambil duduk; jika tidak membawa HP, resepsionis siap membantu input manual. Tekankan juga info jadwal buka kembali yang jelas.',
                ],
                [
                    'number' => 5,
                    'audience' => 'pengunjung',
                    'audience_label' => 'Untuk Pengunjung',
                    'layout' => 'steps',
                    'eyebrow' => 'PANDUAN PENGUNJUNG · LAYANAN ONLINE 24 JAM',
                    'title' => 'Ajukan Data Online 24 Jam & Lacak Tiket',
                    'subtitle' => 'Tidak sempat ke kantor? Ajukan permintaan data kapan saja dan pantau setiap tahap penyelesaiannya.',
                    'steps' => [
                        [
                            'step' => 'Langkah 1',
                            'title' => 'Kirim Permintaan Online',
                            'desc' => 'Buka /permintaan kapan saja (24 jam), pilih jenis layanan, tulis rincian kebutuhan data, dan lampirkan surat pengantar bila disarankan.',
                        ],
                        [
                            'step' => 'Langkah 2',
                            'title' => 'Simpan Nomor Tiket & PIN',
                            'desc' => 'Nomor Tiket & PIN Lacak langsung tampil di layar dan dikirim ke WA/Email pada jam layanan. Target SLA dihitung berdasarkan hari kerja.',
                        ],
                        [
                            'step' => 'Langkah 3',
                            'title' => 'Lacak, Revisi & Unduh Hasil',
                            'desc' => 'Buka /lacak dengan Nomor Tiket + PIN (atau 4 digit terakhir WA). Unggah revisi bila diminta, dan unduh file hasil saat status SELESAI.',
                        ],
                    ],
                    'callout' => 'Begitu tiket dinyatakan SELESAI pada jam layanan, sistem otomatis mengirim pemberitahuan unduh hasil sekaligus ucapan terima kasih & tautan SKM.',
                    'speaker_note' => 'Soroti fleksibilitas 24 jam bagi pemohon data serta kepastian SLA hari kerja yang mengecualikan Sabtu, Minggu, dan hari libur nasional.',
                ],
                [
                    'number' => 6,
                    'audience' => 'pengunjung',
                    'audience_label' => 'Untuk Pengunjung',
                    'layout' => 'comparison',
                    'eyebrow' => 'PARTISIPASI PENGGUNA DATA',
                    'title' => 'Survei SKM Otomatis & Survei SKD BPS',
                    'subtitle' => 'Dua survei singkat yang membantu BPS menjaga kualitas pelayanan dan produk data statistik.',
                    'left_title' => 'SKM (Survei Kepuasan Masyarakat)',
                    'left_items' => [
                        'Pesan terima kasih & tautan SKM otomatis terkirim via WA/Email begitu layanan dinyatakan selesai.',
                        'Pengisian super cepat (< 1 menit): beri bintang 1–5 untuk Petugas dan Sarana Prasarana + masukan.',
                        'Halaman /survei otomatis mendeteksi kode kunjungan (VIS-) maupun nomor tiket (PST-/REQ-).',
                        'Sudah pernah mengisi? Tersedia tombol Edit / Perbaiki Penilaian untuk memperbarui skor kapan saja.',
                    ],
                    'right_title' => 'SKD (Survei Kebutuhan Data) BPS',
                    'right_items' => [
                        'Survei resmi BPS untuk memetakan kebutuhan data dan mengukur kepuasan pengguna data statistik.',
                        'Responden dipilih petugas (satuan atau acak) dari pengguna layanan yang telah selesai.',
                        'Tautan kuesioner SKD & Website resmi BPS dikirim langsung melalui WhatsApp dan Email.',
                        'Masukan Anda menjadi dasar perbaikan publikasi, metadata, dan layanan statistik nasional.',
                    ],
                    'speaker_note' => 'Jelaskan bahwa tautan SKM kini otomatis dikirim saat layanan selesai dan pengunjung dapat memperbaiki penilaiannya bila ada kekeliruan input.',
                ],
                [
                    'number' => 7,
                    'audience' => 'operator',
                    'audience_label' => 'Untuk Operator',
                    'layout' => 'steps',
                    'eyebrow' => 'PANDUAN OPERATOR · RITME HARIAN',
                    'title' => 'Alur Kerja Harian Operator di MAYURA',
                    'subtitle' => 'Ritme kerja terstruktur dari pagi hingga penutupan layanan agar tidak ada tamu atau tiket terlewat.',
                    'steps' => [
                        [
                            'step' => 'Pagi (Sebelum Buka)',
                            'title' => 'Login, Cek Roster & Display TV',
                            'desc' => 'Login ke MAYURA (lupa sandi? pulihkan mandiri via WA atau Email), cek Jadwal Petugas Jaga, dan buka TV Display Antrean.',
                        ],
                        [
                            'step' => "Jam Layanan ({$serviceHours})",
                            'title' => 'Layani Antrean & Tanggap Tiket',
                            'desc' => 'Panggil antrean Kunjungan Langsung, tanggapi notifikasi WA Permintaan Online Baru, dan proses tiket sesuai prioritas SLA.',
                        ],
                        [
                            'step' => 'Penuntasan Layanan',
                            'title' => 'Tandai Selesai & Kelola SKD',
                            'desc' => 'Saat layanan ditandai SELESAI, sistem otomatis mengirim terima kasih & SKM. Lanjutkan dengan memilih Responden SKD (satuan/acak).',
                        ],
                    ],
                    'callout' => 'Jika lupa kata sandi akun pegawai, gunakan fitur Lupa Kata Sandi via WhatsApp (verifikasi username + WA → sandi sementara wajib diganti) atau fallback via Email.',
                    'speaker_note' => 'Tekankan kemudahan operasional harian: notifikasi permintaan online masuk langsung ke petugas PST yang sedang jaga, dan terima kasih + SKM terkirim otomatis saat layanan selesai.',
                ],
                [
                    'number' => 8,
                    'audience' => 'operator',
                    'audience_label' => 'Untuk Operator',
                    'layout' => 'grid4',
                    'eyebrow' => 'PANDUAN OPERATOR · KUNJUNGAN & PENGUNJUNG',
                    'title' => 'Kendali Kunjungan Langsung & Profil Pengunjung',
                    'subtitle' => 'Pengelolaan antrean tatap muka, jam layanan, hingga dokumentasi foto pengunjung dalam satu alur.',
                    'cards' => [
                        [
                            'badge' => 'Input Manual & Jam Layanan',
                            'title' => 'Bantu Tamu Walk-In',
                            'desc' => "Auto-fill profil tamu lama lewat No. WA. Kunjungan langsung otomatis mengikuti jam layanan ({$serviceHours}) & kalender hari libur.",
                        ],
                        [
                            'badge' => 'Panggil & Display TV',
                            'title' => 'Kendali Layar Antrean',
                            'desc' => 'Klik Panggil atau Panggil Ulang untuk update TV ruang tunggu. Di luar jam layanan, layar menampilkan jadwal buka kembali.',
                        ],
                        [
                            'badge' => 'Selesai & Eskalasi',
                            'title' => 'SKM Otomatis atau Tiket SLA',
                            'desc' => 'Tandai SELESAI untuk kirim terima kasih & SKM otomatis, atau klik Eskalasi Tiket bila permintaan butuh pengolahan data lanjutan.',
                        ],
                        [
                            'badge' => 'Detail Pengunjung',
                            'title' => 'Foto Profil & Galeri Lightbox',
                            'desc' => 'Halaman Detail Pengunjung menampilkan foto terbaru, Galeri Foto Kunjungan, Lightbox preview/unduh, serta seluruh riwayat layanan.',
                        ],
                    ],
                    'speaker_note' => 'Tunjukkan peningkatan tampilan Detail Pengunjung yang kini dilengkapi foto terbaru, galeri kunjungan, dan lightbox preview yang rapi dan informatif.',
                ],
                [
                    'number' => 9,
                    'audience' => 'operator',
                    'audience_label' => 'Untuk Operator',
                    'layout' => 'steps',
                    'eyebrow' => 'PANDUAN OPERATOR · TIKET LAYANAN & SLA',
                    'title' => 'Menangani Tiket Layanan & SLA Hari Kerja',
                    'subtitle' => 'Respons cepat sejak tiket masuk hingga pengiriman hasil dan SKM otomatis.',
                    'steps' => [
                        [
                            'step' => 'Notifikasi & SLA',
                            'title' => 'Tanggap WA Masuk & Cek Warna SLA',
                            'desc' => 'Petugas PST jaga otomatis menerima WA saat ada permintaan online baru pada jam layanan. Pantau SLA: Hijau (Aman), Kuning (H-1/Hari Ini), Merah (Lewat).',
                        ],
                        [
                            'step' => 'Proses & Disposisi',
                            'title' => 'Perbarui Status & Beri Catatan',
                            'desc' => 'Admin mendisposisikan ke Unit/PIC. Perbarui status ke DIPROSES atau BUTUH REVISI lengkap dengan Catatan Publik (ke pemohon) & Catatan Internal.',
                        ],
                        [
                            'step' => 'Unggah & Selesai',
                            'title' => 'Kirim Hasil & SKM Otomatis',
                            'desc' => 'Unggah file hasil (PDF/Excel/ZIP) lalu pilih status SELESAI. Pemohon otomatis menerima tautan unduh hasil beserta pesan terima kasih & SKM.',
                        ],
                    ],
                    'callout' => 'Perhitungan jatuh tempo SLA otomatis mengecualikan hari Sabtu, Minggu, dan Hari Libur Nasional yang diatur Admin pada menu Master Data → Hari Libur.',
                    'speaker_note' => 'Ingatkan operator bahwa notifikasi WA otomatis hanya dikirim pada hari kerja & jam layanan agar tidak mengganggu pemohon di luar jam kerja.',
                ],
                [
                    'number' => 10,
                    'audience' => 'operator',
                    'audience_label' => 'Untuk Operator',
                    'layout' => 'comparison',
                    'eyebrow' => 'PANDUAN OPERATOR · SKM & RESPONDEN SKD',
                    'title' => 'Otomasi SKM & Pengelolaan Responden SKD',
                    'subtitle' => 'Jaga tingkat respons SKM dan target responden SKD tanpa pencatatan manual.',
                    'left_title' => 'SKM Otomatis & Pengingat Manual',
                    'left_items' => [
                        'Pesan terima kasih & tautan SKM otomatis terkirim saat Kunjungan, Tiket, atau Kegiatan dinyatakan SELESAI pada jam layanan.',
                        'Kunjungan yang dieskalasi ke Tiket menunggu hingga Tiket SELESAI agar pengunjung tidak menerima pesan ganda.',
                        'Tombol Ingatkan SKM tetap tersedia pada kunjungan selesai yang belum memberikan penilaian.',
                        'Skor SKM (Petugas & Sarpras) langsung teragregasi real-time di Dashboard Eksekutif & Laporan.',
                    ],
                    'right_title' => 'Responden SKD (Satuan & Pilih Acak)',
                    'right_items' => [
                        'Klik Kirim SKD pada Kunjungan Langsung atau Tiket Layanan berstatus SELESAI untuk mengirim link SKD & Website BPS.',
                        'Atau buka menu Responden SKD → Pilih Acak & Kirim SKD berdasarkan jumlah kandidat, sumber, dan rentang tanggal.',
                        'Sistem mencegah duplikasi flag sehingga responden yang sudah dipilih tidak terpilih ulang.',
                        'Pantau daftar responden, kirim ulang link bila perlu, dan ekspor ke Excel cukup satu klik.',
                    ],
                    'speaker_note' => 'Ingatkan bahwa Link Survei SKD & Website BPS diatur sekali saja oleh Admin di Master Data → Settings, dan redaksi pesan dapat disesuaikan di Template Pesan WA & Email.',
                ],
                [
                    'number' => 11,
                    'audience' => 'operator',
                    'audience_label' => 'Untuk Operator',
                    'layout' => 'steps',
                    'eyebrow' => 'PANDUAN OPERATOR · KEGIATAN & UNDANGAN QR',
                    'title' => 'Agenda Kegiatan, Konfirmasi Instansi & Scan QR',
                    'subtitle' => 'Kelola rapat, FGD, atau sosialisasi BPS lebih cepat, fleksibel, dan tanpa kertas.',
                    'steps' => [
                        [
                            'step' => 'Buat & Atur Opsi',
                            'title' => 'Agenda, Kuota & Pilihan TTD',
                            'desc' => 'Buat kegiatan, atur kuota instansi, unggah materi, serta pilih apakah kehadiran perlu Tanda Tangan (TTD) atau tidak sesuai kebutuhan acara.',
                        ],
                        [
                            'step' => 'Konfirmasi & WA',
                            'title' => 'Konfirmasi Instansi & Antrekan WA',
                            'desc' => '1 WA/Email PIC dapat dipakai bersama se-kuota instansi atau WA berbeda per peserta (1 WA = 1 instansi), tiap peserta dapat QR unik. Dialog konfirmasi mencegah salah kirim WA massal.',
                        ],
                        [
                            'step' => 'Scan & Daftar Hadir',
                            'title' => 'Check-In QR, PDF & SKM Otomatis',
                            'desc' => 'Scan QR peserta di lokasi (TTD digital hanya muncul bila diwajibkan), cetak Daftar Hadir PDF resmi, & otomatis kirim SKM saat kegiatan SELESAI.',
                        ],
                    ],
                    'callout' => 'Peserta dalam satu instansi bebas memakai kontak PIC bersama maupun nomor WA/Email masing-masing, sementara kode & QR Code undangan tetap terpisah per orang.',
                    'speaker_note' => 'Soroti 3 penyempurnaan terbaru modul kegiatan: opsi perlu/tidaknya TTD saat kehadiran, konfirmasi dialog sebelum Antrekan WA, dan fleksibilitas kontak pada Konfirmasi Kehadiran Instansi.',
                ],
                [
                    'number' => 12,
                    'audience' => 'all',
                    'audience_label' => 'Ringkasan & Akses',
                    'layout' => 'closing',
                    'eyebrow' => 'RINGKASAN PERAN & AKSES CEPAT',
                    'title' => 'Siap Melayani Lebih Cepat, Cerdas & Profesional',
                    'subtitle' => "Tata kelola peran yang jelas menjaga layanan {$satkerName} tetap lancar, aman, dan akuntabel.",
                    'roles' => [
                        ['name' => 'Admin', 'desc' => 'Atur Settings (Jam Layanan, WA Gateway, Link SKD), Hari Libur, 10 WA & 6 Email Template, Master Data, Pegawai, Disposisi & Audit Log.'],
                        ['name' => 'Operator', 'desc' => 'Kelola Kunjungan Langsung & Display TV, Tiket Layanan & SLA, Profil/Galeri Pengunjung, Responden SKD, Jadwal Jaga, & Event QR.'],
                        ['name' => 'Viewer', 'desc' => 'Pantau Dashboard Eksekutif, Kinerja SLA, Skor SKM, Responden SKD, Daftar Hadir Kegiatan, & Unduh Laporan Resmi Excel/PDF.'],
                    ],
                    'links' => [
                        'Portal Publik: /',
                        'Buku Tamu: /buku-tamu',
                        'Layanan Online: /permintaan',
                        'Lacak Tiket: /lacak',
                        'Survei SKM: /survei',
                        'Pedoman Lengkap: /panduan',
                        "Website BPS: {$bpsWebsite}",
                    ],
                    'speaker_note' => 'Tutup paparan dengan mengajak peserta mencoba langsung Portal Publik (/buku-tamu atau /survei) serta mengunduh Pedoman Penggunaan PDF terbaru di halaman /panduan.',
                ],
            ],
        ];
    }
}
