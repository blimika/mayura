<?php

namespace App\Services;

use App\Enums\WaTemplateTypeEnum;
use App\Models\MessageTemplate;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;

class MessageTemplateService
{
    public const string CHANNEL_WHATSAPP = 'whatsapp';

    public const string CHANNEL_EMAIL = 'email';

    /**
     * Complete catalog of editable WhatsApp & Email templates with defaults,
     * placeholders, and realistic preview samples.
     *
     * @return array<string, array<string, array{
     *     title: string,
     *     description: string,
     *     default_subject: string|null,
     *     default_body: string,
     *     placeholders: list<array{key: string, label: string, sample: string}>
     * }>>
     */
    public function catalog(): array
    {
        return [
            self::CHANNEL_WHATSAPP => [
                WaTemplateTypeEnum::UNDANGAN->value => [
                    'title' => 'Undangan Kegiatan (WhatsApp + QR PNG)',
                    'description' => 'Dikirim ke peserta undangan beserta lampiran gambar QR Code PNG untuk check-in.',
                    'default_subject' => null,
                    'default_body' => "[{{app_name}} {{satker_code}}] Undangan Resmi {{satker_name}}\n"
                        ."Yth. {{invitee_name}}{{role_line_paren}}\n\n"
                        ."Kegiatan: {{event_title}}\n"
                        ."Tanggal: {{event_date}}\n"
                        ."Waktu: {{event_time}} WITA\n"
                        ."Lokasi: {{event_location}}\n\n"
                        ."Kode Undangan: {{invite_code}}\n"
                        .'Mohon tunjukkan gambar QR Code terlampir atau Kode Undangan di meja resepsionis saat hadir.'
                        .'{{official_invitation_section}}',
                    'placeholders' => [
                        ['key' => 'app_name', 'label' => 'Nama Aplikasi', 'sample' => 'MAYURA'],
                        ['key' => 'satker_code', 'label' => 'Kode Satker', 'sample' => '5271'],
                        ['key' => 'satker_name', 'label' => 'Nama Satker', 'sample' => 'BPS Kota Mataram'],
                        ['key' => 'invitee_name', 'label' => 'Nama Peserta', 'sample' => 'Lalu Muhammad'],
                        ['key' => 'invitee_position', 'label' => 'Jabatan Peserta', 'sample' => 'Kepala Bidang'],
                        ['key' => 'invitee_institution', 'label' => 'Instansi Peserta', 'sample' => 'Bappeda Kota Mataram'],
                        ['key' => 'role_line', 'label' => 'Jabatan — Instansi', 'sample' => 'Kepala Bidang — Bappeda Kota Mataram'],
                        ['key' => 'role_line_paren', 'label' => ' (Jabatan — Instansi)', 'sample' => ' (Kepala Bidang — Bappeda Kota Mataram)'],
                        ['key' => 'event_title', 'label' => 'Judul Kegiatan', 'sample' => 'Sosialisasi Sensus Ekonomi 2026'],
                        ['key' => 'event_date', 'label' => 'Tanggal Kegiatan', 'sample' => '15/12/2026'],
                        ['key' => 'event_time', 'label' => 'Rentang Waktu', 'sample' => '09:00 - 12:00'],
                        ['key' => 'event_location', 'label' => 'Lokasi Kegiatan', 'sample' => 'Aula BPS Kota Mataram'],
                        ['key' => 'invite_code', 'label' => 'Kode Undangan', 'sample' => 'MAT-8K49'],
                        ['key' => 'official_invitation_url', 'label' => 'Link PDF Undangan Resmi', 'sample' => 'https://mayura.bps.go.id/undangan/dokumen/contoh-token'],
                        ['key' => 'official_invitation_section', 'label' => 'Blok Link Undangan Resmi (otomatis jika file diunggah)', 'sample' => "\n\nSurat Undangan Resmi (PDF): https://mayura.bps.go.id/undangan/dokumen/contoh-token"],
                    ],
                ],
                WaTemplateTypeEnum::KUNJUNGAN_BARU->value => [
                    'title' => 'Bukti Kunjungan Langsung (Pengunjung)',
                    'description' => 'Dikirim otomatis ke WhatsApp pengunjung saat pendaftaran kunjungan langsung (PST maupun Urusan Kantor) tercatat.',
                    'default_subject' => null,
                    'default_body' => "[{{app_name}} {{satker_code}}] Bukti Kunjungan Langsung\n"
                        ."Yth. {{visitor_name}},\n"
                        ."Kunjungan Anda di {{satker_name}} telah kami catat.\n\n"
                        ."Nomor Antrian: {{queue_number}}\n"
                        ."Kode Kunjungan: {{visit_code}}\n"
                        ."Kategori: {{visit_category}}\n"
                        ."Layanan / Keperluan: {{service_name}}\n"
                        ."Tujuan: {{target_label}}\n"
                        ."Waktu Check-in: {{checkin_time}} WITA\n"
                        ."Catatan: {{purpose}}\n\n"
                        .'Mohon menunggu panggilan petugas di ruang tunggu. Terima kasih.',
                    'placeholders' => [
                        ['key' => 'app_name', 'label' => 'Nama Aplikasi', 'sample' => 'MAYURA'],
                        ['key' => 'satker_code', 'label' => 'Kode Satker', 'sample' => '5271'],
                        ['key' => 'satker_name', 'label' => 'Nama Satker', 'sample' => 'BPS Kota Mataram'],
                        ['key' => 'visitor_name', 'label' => 'Nama Pengunjung', 'sample' => 'Andi Wijaya'],
                        ['key' => 'queue_number', 'label' => 'Nomor Antrian', 'sample' => 'PST-001'],
                        ['key' => 'visit_code', 'label' => 'Kode Kunjungan', 'sample' => 'VIS-5271-20261210-001'],
                        ['key' => 'visit_category', 'label' => 'Kategori Kunjungan', 'sample' => 'Pelayanan Statistik Terpadu (PST)'],
                        ['key' => 'service_name', 'label' => 'Jenis Layanan', 'sample' => 'Konsultasi Statistik'],
                        ['key' => 'target_label', 'label' => 'Unit / Pegawai Tujuan', 'sample' => 'Pelayanan Statistik Terpadu'],
                        ['key' => 'checkin_time', 'label' => 'Waktu Check-in', 'sample' => '10/12/2026 09:15'],
                        ['key' => 'purpose', 'label' => 'Detail Keperluan', 'sample' => 'Konsultasi data Susenas Kota Mataram 2025'],
                    ],
                ],
                WaTemplateTypeEnum::TIKET_BARU->value => [
                    'title' => 'Tiket Layanan Baru',
                    'description' => 'Dikirim otomatis ke pemohon saat tiket permintaan layanan (online atau walk-in PST) dibuat.',
                    'default_subject' => null,
                    'default_body' => "[{{app_name}} {{satker_code}}] Tiket Layanan Online Baru\n"
                        ."Yth. {{visitor_name}},\n"
                        ."Permintaan layanan Anda telah kami terima.\n\n"
                        ."Nomor Tiket: {{ticket_number}}\n"
                        ."PIN Lacak: {{tracking_pin}}\n"
                        ."Jenis Layanan: {{service_name}}\n"
                        ."Subjek: {{subject}}\n"
                        ."Estimasi Selesai: {{due_date}}\n"
                        .'Lacak Status: {{tracking_url}}',
                    'placeholders' => [
                        ['key' => 'app_name', 'label' => 'Nama Aplikasi', 'sample' => 'MAYURA'],
                        ['key' => 'satker_code', 'label' => 'Kode Satker', 'sample' => '5271'],
                        ['key' => 'satker_name', 'label' => 'Nama Satker', 'sample' => 'BPS Kota Mataram'],
                        ['key' => 'visitor_name', 'label' => 'Nama Pemohon', 'sample' => 'Baiq Kartika'],
                        ['key' => 'ticket_number', 'label' => 'Nomor Tiket', 'sample' => 'REQ-5271-2026-001'],
                        ['key' => 'tracking_pin', 'label' => 'PIN Pelacakan', 'sample' => '482910'],
                        ['key' => 'service_name', 'label' => 'Jenis Layanan', 'sample' => 'Permintaan Data Mikro'],
                        ['key' => 'subject', 'label' => 'Subjek Permintaan', 'sample' => 'Data Susenas Kota Mataram 2025'],
                        ['key' => 'due_date', 'label' => 'Estimasi Selesai', 'sample' => '18/12/2026'],
                        ['key' => 'tracking_url', 'label' => 'Tautan Lacak Tiket', 'sample' => 'https://mayura.bps.go.id/mataram/lacak'],
                    ],
                ],
                WaTemplateTypeEnum::PERMINTAAN_ONLINE_BARU->value => [
                    'title' => 'Notifikasi Permintaan Online Baru (Petugas)',
                    'description' => 'Dikirim otomatis ke petugas PST / Admin satker ketika ada permintaan layanan online baru pada hari kerja dan jam layanan.',
                    'default_subject' => null,
                    'default_body' => "[{{app_name}} {{satker_code}}] Permintaan Layanan Online Baru\n"
                        ."Nomor Tiket: {{ticket_number}}\n"
                        ."Pemohon: {{visitor_name}}\n"
                        ."Instansi: {{institution}}\n"
                        ."Jenis Layanan: {{service_name}}\n"
                        ."Subjek: {{subject}}\n"
                        ."Batas SLA: {{due_date}}\n\n"
                        .'Mohon segera ditindaklanjuti melalui dashboard {{app_name}}.',
                    'placeholders' => [
                        ['key' => 'app_name', 'label' => 'Nama Aplikasi', 'sample' => 'MAYURA'],
                        ['key' => 'satker_code', 'label' => 'Kode Satker', 'sample' => '5271'],
                        ['key' => 'satker_name', 'label' => 'Nama Satker', 'sample' => 'BPS Kota Mataram'],
                        ['key' => 'ticket_number', 'label' => 'Nomor Tiket', 'sample' => 'PST-5271-2026-00001'],
                        ['key' => 'visitor_name', 'label' => 'Nama Pemohon', 'sample' => 'Baiq Kartika'],
                        ['key' => 'institution', 'label' => 'Instansi Pemohon', 'sample' => 'Bappeda Kota Mataram'],
                        ['key' => 'service_name', 'label' => 'Jenis Layanan', 'sample' => 'Permintaan Data Mikro'],
                        ['key' => 'subject', 'label' => 'Subjek Permintaan', 'sample' => 'Data Susenas Kota Mataram 2025'],
                        ['key' => 'due_date', 'label' => 'Batas SLA', 'sample' => '18/12/2026'],
                    ],
                ],
                WaTemplateTypeEnum::UPDATE_STATUS->value => [
                    'title' => 'Pembaruan Status Tiket',
                    'description' => 'Dikirim ke pemohon setiap kali petugas memperbarui status tiket layanan.',
                    'default_subject' => null,
                    'default_body' => "[{{app_name}} {{satker_code}}] Pembaruan Status Tiket {{ticket_number}}\n"
                        ."Yth. {{visitor_name}},\n"
                        ."Status terbaru: {{status_label}}\n"
                        .'{{public_note_line}}'
                        .'Lacak & detail: {{tracking_url}}',
                    'placeholders' => [
                        ['key' => 'app_name', 'label' => 'Nama Aplikasi', 'sample' => 'MAYURA'],
                        ['key' => 'satker_code', 'label' => 'Kode Satker', 'sample' => '5271'],
                        ['key' => 'satker_name', 'label' => 'Nama Satker', 'sample' => 'BPS Kota Mataram'],
                        ['key' => 'visitor_name', 'label' => 'Nama Pemohon', 'sample' => 'Baiq Kartika'],
                        ['key' => 'ticket_number', 'label' => 'Nomor Tiket', 'sample' => 'REQ-5271-2026-001'],
                        ['key' => 'status_label', 'label' => 'Status Terbaru', 'sample' => 'Selesai'],
                        ['key' => 'public_note', 'label' => 'Catatan Publik', 'sample' => 'Data telah siap diunduh melalui tautan pelacakan.'],
                        ['key' => 'public_note_line', 'label' => 'Baris Catatan (Otomatis)', 'sample' => "Catatan: Data telah siap diunduh melalui tautan pelacakan.\n"],
                        ['key' => 'tracking_url', 'label' => 'Tautan Lacak Tiket', 'sample' => 'https://mayura.bps.go.id/mataram/lacak'],
                    ],
                ],
                WaTemplateTypeEnum::TAMU_DATANG->value => [
                    'title' => 'Notifikasi Tamu Datang (Kunjungan Langsung)',
                    'description' => 'Dikirim otomatis ke petugas resepsionis jaga (untuk Urusan Kantor) atau kedua petugas jaga PST (untuk kunjungan PST) saat tamu mengisi buku tamu.',
                    'default_subject' => null,
                    'default_body' => "[{{app_name}} {{satker_code}}] Tamu Datang ({{visit_code}})\n"
                        ."Nama: {{visitor_name}}\n"
                        ."Instansi: {{institution}}\n"
                        ."Tujuan: {{target_label}}\n"
                        ."Keperluan: {{service_name}}\n"
                        .'Catatan: {{purpose}}',
                    'placeholders' => [
                        ['key' => 'app_name', 'label' => 'Nama Aplikasi', 'sample' => 'MAYURA'],
                        ['key' => 'satker_code', 'label' => 'Kode Satker', 'sample' => '5271'],
                        ['key' => 'satker_name', 'label' => 'Nama Satker', 'sample' => 'BPS Kota Mataram'],
                        ['key' => 'visit_code', 'label' => 'Kode Kunjungan', 'sample' => 'VIS-5271-20261210-001'],
                        ['key' => 'visitor_name', 'label' => 'Nama Tamu', 'sample' => 'I Wayan Sudiarta'],
                        ['key' => 'institution', 'label' => 'Instansi Tamu', 'sample' => 'Dinas Kominfo'],
                        ['key' => 'target_label', 'label' => 'Pegawai / Unit Tujuan', 'sample' => 'Kepala Subbagian Umum'],
                        ['key' => 'service_name', 'label' => 'Jenis Keperluan', 'sample' => 'Koordinasi Dinas'],
                        ['key' => 'purpose', 'label' => 'Detail Keperluan', 'sample' => 'Koordinasi integrasi data sektoral'],
                    ],
                ],
                WaTemplateTypeEnum::PENGINGAT_SURVEI->value => [
                    'title' => 'Terima Kasih & Survei Kepuasan (SKM)',
                    'description' => 'Dikirim otomatis ke pengunjung/pengguna saat layanan dinyatakan selesai (kunjungan, tiket layanan, maupun kegiatan) serta saat petugas menekan tombol Ingatkan SKM.',
                    'default_subject' => null,
                    'default_body' => "[{{app_name}} {{satker_code}}] Terima Kasih & Survei Kepuasan Masyarakat\n"
                        ."Yth. {{visitor_name}},\n\n"
                        ."Terima kasih telah menggunakan layanan {{satker_name}} ({{visit_code}} · {{service_name}}).\n"
                        ."Layanan Anda telah selesai. Mohon kesediaan Anda meluangkan waktu sejenak untuk mengisi Survei Kepuasan Masyarakat (SKM) sebagai penilaian terhadap petugas serta sarana dan prasarana kami melalui tautan berikut:\n"
                        ."{{survey_url}}\n\n"
                        .'Masukan Anda sangat membantu peningkatan kualitas pelayanan kami.',
                    'placeholders' => [
                        ['key' => 'app_name', 'label' => 'Nama Aplikasi', 'sample' => 'MAYURA'],
                        ['key' => 'satker_code', 'label' => 'Kode Satker', 'sample' => '5271'],
                        ['key' => 'satker_name', 'label' => 'Nama Satker', 'sample' => 'BPS Kota Mataram'],
                        ['key' => 'visitor_name', 'label' => 'Nama Pengunjung / Pemohon', 'sample' => 'Rina Handayani'],
                        ['key' => 'visit_code', 'label' => 'Kode Kunjungan / Nomor Tiket', 'sample' => 'VIS-5271-20261210-004'],
                        ['key' => 'service_name', 'label' => 'Jenis Layanan', 'sample' => 'Konsultasi Statistik'],
                        ['key' => 'survey_url', 'label' => 'Tautan Survei SKM', 'sample' => 'https://mayura.bps.go.id/mataram/survei?visit=VIS-5271-20261210-004'],
                    ],
                ],
                WaTemplateTypeEnum::SURVEI_SKD->value => [
                    'title' => 'Undangan Survei Kebutuhan Data (SKD)',
                    'description' => 'Dikirim ke WhatsApp pengunjung/pemohon yang dipilih sebagai responden SKD setelah menerima layanan.',
                    'default_subject' => null,
                    'default_body' => "[{{app_name}} {{satker_code}}] Survei Kebutuhan Data (SKD) BPS\n"
                        ."Yth. {{visitor_name}},\n\n"
                        ."Terima kasih telah menggunakan layanan {{service_name}} di {{satker_name}} ({{source_label}} · {{reference_code}}).\n"
                        ."Anda terpilih sebagai responden Survei Kebutuhan Data (SKD) BPS. Mohon kesediaan Anda untuk mengisi kuesioner SKD melalui tautan berikut:\n"
                        ."{{skd_url}}\n"
                        .'{{bps_website_line}}'
                        ."\nPartisipasi Anda sangat berarti bagi peningkatan kualitas data dan layanan statistik BPS. Terima kasih.",
                    'placeholders' => [
                        ['key' => 'app_name', 'label' => 'Nama Aplikasi', 'sample' => 'MAYURA'],
                        ['key' => 'satker_code', 'label' => 'Kode Satker', 'sample' => '5271'],
                        ['key' => 'satker_name', 'label' => 'Nama Satker', 'sample' => 'BPS Kota Mataram'],
                        ['key' => 'visitor_name', 'label' => 'Nama Responden', 'sample' => 'Rina Handayani'],
                        ['key' => 'reference_code', 'label' => 'Kode Kunjungan / Tiket', 'sample' => 'VIS-5271-20261210-004'],
                        ['key' => 'source_label', 'label' => 'Sumber Layanan', 'sample' => 'Kunjungan Langsung'],
                        ['key' => 'service_name', 'label' => 'Jenis Layanan', 'sample' => 'Konsultasi Statistik'],
                        ['key' => 'skd_url', 'label' => 'Tautan Survei SKD', 'sample' => 'https://skd.bps.go.id/SKD2026/web/5271'],
                        ['key' => 'bps_website_url', 'label' => 'Website Resmi BPS', 'sample' => 'https://mataramkota.bps.go.id'],
                        ['key' => 'bps_website_line', 'label' => 'Baris Website BPS (Otomatis)', 'sample' => "\nWebsite Resmi BPS: https://mataramkota.bps.go.id\n"],
                    ],
                ],
                WaTemplateTypeEnum::JADWAL_JAGA->value => [
                    'title' => 'Pengingat Jadwal Petugas Jaga',
                    'description' => 'Dikirim setiap pagi (atau manual) kepada petugas Resepsionis dan Petugas PST yang terjadwal bertugas.',
                    'default_subject' => null,
                    'default_body' => "[{{app_name}} {{satker_code}}] Pengingat Jadwal Petugas Jaga\n"
                        ."Selamat pagi {{officer_name}},\n\n"
                        ."Anda terjadwal bertugas hari ini ({{date_label}}) di {{satker_name}} sebagai:\n"
                        ."*{{role_label}}*\n\n"
                        ."Tim Petugas Jaga Hari Ini:\n"
                        .'{{team_summary}}'
                        ."{{notes_section}}\n\n"
                        .'Mohon bersiap sebelum layanan dimulai pukul 08.00 WITA. Terima kasih.',
                    'placeholders' => [
                        ['key' => 'app_name', 'label' => 'Nama Aplikasi', 'sample' => 'MAYURA'],
                        ['key' => 'satker_code', 'label' => 'Kode Satker', 'sample' => '5271'],
                        ['key' => 'satker_name', 'label' => 'Nama Satker', 'sample' => 'BPS Kota Mataram'],
                        ['key' => 'officer_name', 'label' => 'Nama Petugas', 'sample' => 'Budi Santoso'],
                        ['key' => 'date_label', 'label' => 'Tanggal Tugas', 'sample' => 'Kamis, 10 Desember 2026'],
                        ['key' => 'role_label', 'label' => 'Peran Jaga', 'sample' => 'Petugas PST (Slot 1)'],
                        ['key' => 'team_summary', 'label' => 'Daftar Tim Hari Ini', 'sample' => "- Resepsionis: Siti Aminah\n- Petugas PST 1: Budi Santoso\n- Petugas PST 2: Dewi Lestari"],
                        ['key' => 'notes', 'label' => 'Catatan Jadwal', 'sample' => 'Briefing pagi pukul 07.50 WITA'],
                        ['key' => 'notes_section', 'label' => 'Bagian Catatan (Otomatis)', 'sample' => "\n\nCatatan: Briefing pagi pukul 07.50 WITA"],
                    ],
                ],
                WaTemplateTypeEnum::RESET_PASSWORD->value => [
                    'title' => 'Reset Kata Sandi Pegawai (WhatsApp)',
                    'description' => 'Dikirim otomatis ke WhatsApp pegawai saat mengajukan lupa kata sandi dengan username & nomor WhatsApp yang cocok.',
                    'default_subject' => null,
                    'default_body' => "[{{app_name}} {{satker_code}}] Reset Kata Sandi Akun Pegawai\n"
                        ."Yth. {{full_name}} ({{username}}),\n\n"
                        ."Permintaan reset kata sandi Anda telah diproses. Berikut kata sandi sementara Anda:\n"
                        ."*{{temporary_password}}*\n\n"
                        ."Silakan login melalui {{login_url}} menggunakan kata sandi sementara tersebut.\n"
                        .'Demi keamanan, Anda wajib langsung mengganti kata sandi baru setelah berhasil login.',
                    'placeholders' => [
                        ['key' => 'app_name', 'label' => 'Nama Aplikasi', 'sample' => 'MAYURA'],
                        ['key' => 'satker_code', 'label' => 'Kode Satker', 'sample' => '5271'],
                        ['key' => 'satker_name', 'label' => 'Nama Satker', 'sample' => 'BPS Kota Mataram'],
                        ['key' => 'full_name', 'label' => 'Nama Pegawai', 'sample' => 'Budi Santoso'],
                        ['key' => 'username', 'label' => 'Username Pegawai', 'sample' => 'budi.santoso'],
                        ['key' => 'temporary_password', 'label' => 'Kata Sandi Sementara', 'sample' => 'MYR-7K4P9W'],
                        ['key' => 'login_url', 'label' => 'Tautan Halaman Login', 'sample' => 'https://mayura.bps.go.id/login'],
                    ],
                ],
            ],
            self::CHANNEL_EMAIL => [
                WaTemplateTypeEnum::UNDANGAN->value => [
                    'title' => 'Email Undangan Kegiatan (+ Lampiran QR PNG)',
                    'description' => 'Dikirim ke email peserta undangan (jika email diisi). Tabel detail kegiatan & lampiran QR Code PNG disertakan otomatis.',
                    'default_subject' => '[{{app_name}}] Undangan Kegiatan: {{event_title}}',
                    'default_body' => "Dengan hormat, Bapak/Ibu {{invitee_name}} diundang untuk menghadiri kegiatan {{event_title}} yang diselenggarakan oleh {{satker_name}}.\n\n"
                        .'Gambar QR Code (PNG) telah dilampirkan pada email ini. Mohon tunjukkan QR Code atau Kode Undangan ({{invite_code}}) di meja resepsionis saat hadir untuk melakukan check-in dan tanda tangan daftar hadir.',
                    'placeholders' => [
                        ['key' => 'app_name', 'label' => 'Nama Aplikasi', 'sample' => 'MAYURA'],
                        ['key' => 'satker_code', 'label' => 'Kode Satker', 'sample' => '5271'],
                        ['key' => 'satker_name', 'label' => 'Nama Satker', 'sample' => 'BPS Kota Mataram'],
                        ['key' => 'invitee_name', 'label' => 'Nama Peserta', 'sample' => 'Lalu Muhammad'],
                        ['key' => 'invitee_position', 'label' => 'Jabatan Peserta', 'sample' => 'Kepala Bidang'],
                        ['key' => 'invitee_institution', 'label' => 'Instansi Peserta', 'sample' => 'Bappeda Kota Mataram'],
                        ['key' => 'event_title', 'label' => 'Judul Kegiatan', 'sample' => 'Sosialisasi Sensus Ekonomi 2026'],
                        ['key' => 'event_date', 'label' => 'Tanggal Kegiatan', 'sample' => '15/12/2026'],
                        ['key' => 'event_time', 'label' => 'Rentang Waktu', 'sample' => '09:00 - 12:00'],
                        ['key' => 'event_location', 'label' => 'Lokasi Kegiatan', 'sample' => 'Aula BPS Kota Mataram'],
                        ['key' => 'invite_code', 'label' => 'Kode Undangan', 'sample' => 'MAT-8K49'],
                    ],
                ],
                WaTemplateTypeEnum::KUNJUNGAN_BARU->value => [
                    'title' => 'Email Bukti Kunjungan Langsung',
                    'description' => 'Dikirim otomatis ke email pengunjung (jika email diisi) saat kunjungan langsung (PST maupun Urusan Kantor) tercatat.',
                    'default_subject' => '[{{app_name}}] Bukti Kunjungan Langsung — {{queue_number}}',
                    'default_body' => "Terima kasih telah berkunjung ke {{satker_name}}. Pendaftaran kunjungan langsung Anda telah kami terima dengan nomor antrian {{queue_number}} (Kode Kunjungan: {{visit_code}}).\n\n"
                        .'Mohon menunggu panggilan petugas kami di ruang tunggu sesuai nomor antrian yang tertera pada ringkasan di bawah ini.',
                    'placeholders' => [
                        ['key' => 'app_name', 'label' => 'Nama Aplikasi', 'sample' => 'MAYURA'],
                        ['key' => 'satker_code', 'label' => 'Kode Satker', 'sample' => '5271'],
                        ['key' => 'satker_name', 'label' => 'Nama Satker', 'sample' => 'BPS Kota Mataram'],
                        ['key' => 'visitor_name', 'label' => 'Nama Pengunjung', 'sample' => 'Andi Wijaya'],
                        ['key' => 'queue_number', 'label' => 'Nomor Antrian', 'sample' => 'PST-001'],
                        ['key' => 'visit_code', 'label' => 'Kode Kunjungan', 'sample' => 'VIS-5271-20261210-001'],
                        ['key' => 'visit_category', 'label' => 'Kategori Kunjungan', 'sample' => 'Pelayanan Statistik Terpadu (PST)'],
                        ['key' => 'service_name', 'label' => 'Jenis Layanan', 'sample' => 'Konsultasi Statistik'],
                        ['key' => 'target_label', 'label' => 'Unit / Pegawai Tujuan', 'sample' => 'Pelayanan Statistik Terpadu'],
                        ['key' => 'checkin_time', 'label' => 'Waktu Check-in', 'sample' => '10/12/2026 09:15'],
                        ['key' => 'purpose', 'label' => 'Detail Keperluan', 'sample' => 'Konsultasi data Susenas Kota Mataram 2025'],
                    ],
                ],
                WaTemplateTypeEnum::TIKET_BARU->value => [
                    'title' => 'Email Tiket Permintaan Layanan Baru',
                    'description' => 'Dikirim otomatis ke email pemohon (jika email diisi) saat tiket permintaan layanan online atau walk-in PST dibuat.',
                    'default_subject' => '[{{app_name}}] Tiket Permintaan Layanan {{ticket_number}}',
                    'default_body' => "Permintaan layanan Anda di {{satker_name}} telah kami terima dan tercatat dengan nomor tiket {{ticket_number}}.\n\n"
                        .'Simpan nomor tiket dan PIN lacak ({{tracking_pin}}) untuk memantau perkembangan layanan Anda secara daring melalui tautan pelacakan di bawah ini.',
                    'placeholders' => [
                        ['key' => 'app_name', 'label' => 'Nama Aplikasi', 'sample' => 'MAYURA'],
                        ['key' => 'satker_code', 'label' => 'Kode Satker', 'sample' => '5271'],
                        ['key' => 'satker_name', 'label' => 'Nama Satker', 'sample' => 'BPS Kota Mataram'],
                        ['key' => 'visitor_name', 'label' => 'Nama Pemohon', 'sample' => 'Baiq Kartika'],
                        ['key' => 'ticket_number', 'label' => 'Nomor Tiket', 'sample' => 'PST-5271-2026-00001'],
                        ['key' => 'tracking_pin', 'label' => 'PIN Pelacakan', 'sample' => '4829'],
                        ['key' => 'service_name', 'label' => 'Jenis Layanan', 'sample' => 'Permintaan Data Mikro'],
                        ['key' => 'subject', 'label' => 'Subjek Permintaan', 'sample' => 'Data Susenas Kota Mataram 2025'],
                        ['key' => 'due_date', 'label' => 'Estimasi Selesai', 'sample' => '18/12/2026'],
                        ['key' => 'tracking_url', 'label' => 'Tautan Lacak Tiket', 'sample' => 'https://mayura.bps.go.id/mataram/lacak'],
                    ],
                ],
                WaTemplateTypeEnum::UPDATE_STATUS->value => [
                    'title' => 'Email Pembaruan Status Tiket Layanan',
                    'description' => 'Dikirim otomatis ke email pemohon (jika email diisi) setiap kali petugas memperbarui status tiket permintaan layanan.',
                    'default_subject' => '[{{app_name}}] Pembaruan Status Tiket {{ticket_number}} — {{status_label}}',
                    'default_body' => "Status tiket permintaan layanan Anda ({{ticket_number}}) di {{satker_name}} telah diperbarui menjadi {{status_label}}.\n\n"
                        .'{{public_note_line}}Silakan buka tautan pelacakan di bawah ini untuk melihat riwayat perkembangan atau mengunduh hasil layanan apabila telah tersedia.',
                    'placeholders' => [
                        ['key' => 'app_name', 'label' => 'Nama Aplikasi', 'sample' => 'MAYURA'],
                        ['key' => 'satker_code', 'label' => 'Kode Satker', 'sample' => '5271'],
                        ['key' => 'satker_name', 'label' => 'Nama Satker', 'sample' => 'BPS Kota Mataram'],
                        ['key' => 'visitor_name', 'label' => 'Nama Pemohon', 'sample' => 'Baiq Kartika'],
                        ['key' => 'ticket_number', 'label' => 'Nomor Tiket', 'sample' => 'PST-5271-2026-00001'],
                        ['key' => 'status_label', 'label' => 'Status Terbaru', 'sample' => 'Selesai'],
                        ['key' => 'public_note', 'label' => 'Catatan Publik', 'sample' => 'Data telah siap diunduh melalui tautan pelacakan.'],
                        ['key' => 'public_note_line', 'label' => 'Baris Catatan (Otomatis)', 'sample' => "Catatan: Data telah siap diunduh melalui tautan pelacakan.\n\n"],
                        ['key' => 'tracking_url', 'label' => 'Tautan Lacak Tiket', 'sample' => 'https://mayura.bps.go.id/mataram/lacak'],
                    ],
                ],
                WaTemplateTypeEnum::PENGINGAT_SURVEI->value => [
                    'title' => 'Email Terima Kasih & Survei Kepuasan (SKM)',
                    'description' => 'Dikirim otomatis ke email pengunjung/pengguna (jika email diisi) saat layanan dinyatakan selesai serta saat petugas mengirimkan pengingat SKM.',
                    'default_subject' => '[{{app_name}}] Terima Kasih & Survei Kepuasan Masyarakat — {{visit_code}}',
                    'default_body' => "Terima kasih telah menggunakan layanan {{satker_name}} ({{visit_code}} · {{service_name}}).\n\n"
                        .'Layanan Anda telah selesai. Mohon kesediaan Anda meluangkan waktu sejenak untuk mengisi Survei Kepuasan Masyarakat (SKM) sebagai penilaian terhadap petugas serta sarana dan prasarana kami melalui tautan di bawah ini. Masukan Anda sangat membantu peningkatan kualitas pelayanan kami.',
                    'placeholders' => [
                        ['key' => 'app_name', 'label' => 'Nama Aplikasi', 'sample' => 'MAYURA'],
                        ['key' => 'satker_code', 'label' => 'Kode Satker', 'sample' => '5271'],
                        ['key' => 'satker_name', 'label' => 'Nama Satker', 'sample' => 'BPS Kota Mataram'],
                        ['key' => 'visitor_name', 'label' => 'Nama Pengunjung / Pemohon', 'sample' => 'Rina Handayani'],
                        ['key' => 'visit_code', 'label' => 'Kode Kunjungan / Nomor Tiket', 'sample' => 'VIS-5271-20261210-004'],
                        ['key' => 'service_name', 'label' => 'Jenis Layanan', 'sample' => 'Konsultasi Statistik'],
                        ['key' => 'survey_url', 'label' => 'Tautan Survei SKM', 'sample' => 'https://mayura.bps.go.id/mataram/survei?visit=VIS-5271-20261210-004'],
                    ],
                ],
                WaTemplateTypeEnum::SURVEI_SKD->value => [
                    'title' => 'Email Survei Kebutuhan Data (SKD)',
                    'description' => 'Dikirim ke email pengunjung/pemohon (jika email diisi) saat petugas mengirimkan tautan Survei Kebutuhan Data (SKD).',
                    'default_subject' => '[{{app_name}}] Undangan Survei Kebutuhan Data (SKD) — {{reference_code}}',
                    'default_body' => "Terima kasih telah menerima layanan {{service_name}} di {{satker_name}} ({{source_label}} · {{reference_code}}).\n\n"
                        .'Anda terpilih sebagai responden Survei Kebutuhan Data (SKD) BPS. Mohon kesediaan Anda meluangkan waktu untuk mengisi kuesioner SKD melalui tombol atau tautan di bawah ini. Masukan Anda sangat berharga untuk meningkatkan kualitas data dan pelayanan statistik BPS.',
                    'placeholders' => [
                        ['key' => 'app_name', 'label' => 'Nama Aplikasi', 'sample' => 'MAYURA'],
                        ['key' => 'satker_code', 'label' => 'Kode Satker', 'sample' => '5271'],
                        ['key' => 'satker_name', 'label' => 'Nama Satker', 'sample' => 'BPS Kota Mataram'],
                        ['key' => 'visitor_name', 'label' => 'Nama Responden', 'sample' => 'Rina Handayani'],
                        ['key' => 'reference_code', 'label' => 'Kode Kunjungan / Tiket', 'sample' => 'VIS-5271-20261210-004'],
                        ['key' => 'source_label', 'label' => 'Sumber Layanan', 'sample' => 'Kunjungan Langsung'],
                        ['key' => 'service_name', 'label' => 'Jenis Layanan', 'sample' => 'Konsultasi Statistik'],
                        ['key' => 'skd_url', 'label' => 'Tautan Survei SKD', 'sample' => 'https://skd.bps.go.id/SKD2026/web/5271'],
                        ['key' => 'bps_website_url', 'label' => 'Website Resmi BPS', 'sample' => 'https://mataramkota.bps.go.id'],
                    ],
                ],
            ],
        ];
    }

    public function hasTemplate(string $channel, string $templateKey): bool
    {
        $catalog = $this->catalog();

        return isset($catalog[$channel][$templateKey]);
    }

    /**
     * Render a WhatsApp message using Satker's custom template if present, else default.
     *
     * @param  array<string, string>  $variables
     */
    public function renderWhatsApp(Satker $satker, WaTemplateTypeEnum $type, array $variables): string
    {
        $template = $this->resolveTemplate($satker, self::CHANNEL_WHATSAPP, $type->value);

        return $this->interpolate($template['body'], $variables);
    }

    /**
     * Render an Email subject and body using Satker's custom template if present, else default.
     *
     * @param  array<string, string>  $variables
     * @return array{subject: string, body: string}
     */
    public function renderEmail(Satker $satker, string $templateKey, array $variables): array
    {
        $template = $this->resolveTemplate($satker, self::CHANNEL_EMAIL, $templateKey);

        return [
            'subject' => $this->interpolate((string) ($template['subject'] ?? ''), $variables),
            'body' => $this->interpolate($template['body'], $variables),
        ];
    }

    /**
     * Return all templates for a Satker with custom override metadata for the Master Data UI.
     *
     * @return list<array{
     *     channel: string,
     *     template_key: string,
     *     title: string,
     *     description: string,
     *     subject: string|null,
     *     body: string,
     *     default_subject: string|null,
     *     default_body: string,
     *     is_custom: bool,
     *     updated_at: string|null,
     *     updated_by_name: string|null,
     *     placeholders: list<array{key: string, label: string, sample: string}>
     * }>
     */
    public function listForSatker(Satker $satker): array
    {
        $saved = MessageTemplate::withoutGlobalScope(SatkerScope::class)
            ->with('editor:id,full_name')
            ->where('satker_id', $satker->id)
            ->get()
            ->keyBy(fn (MessageTemplate $item): string => "{$item->channel}:{$item->template_key}");

        $items = [];
        foreach ($this->catalog() as $channel => $templates) {
            foreach ($templates as $key => $definition) {
                /** @var MessageTemplate|null $override */
                $override = $saved->get("{$channel}:{$key}");

                $items[] = [
                    'channel' => $channel,
                    'template_key' => $key,
                    'title' => $definition['title'],
                    'description' => $definition['description'],
                    'subject' => $override?->subject ?? $definition['default_subject'],
                    'body' => $override?->body ?? $definition['default_body'],
                    'default_subject' => $definition['default_subject'],
                    'default_body' => $definition['default_body'],
                    'is_custom' => $override !== null,
                    'updated_at' => $override?->updated_at?->toIso8601String(),
                    'updated_by_name' => $override?->editor?->full_name,
                    'placeholders' => $definition['placeholders'],
                ];
            }
        }

        return $items;
    }

    /**
     * @return array{subject: string|null, body: string}
     */
    private function resolveTemplate(Satker $satker, string $channel, string $templateKey): array
    {
        $definition = $this->catalog()[$channel][$templateKey] ?? null;

        $override = MessageTemplate::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->where('channel', $channel)
            ->where('template_key', $templateKey)
            ->first();

        if ($override instanceof MessageTemplate) {
            return [
                'subject' => $override->subject ?? ($definition['default_subject'] ?? null),
                'body' => $override->body,
            ];
        }

        return [
            'subject' => $definition['default_subject'] ?? null,
            'body' => $definition['default_body'] ?? '',
        ];
    }

    /**
     * Replace {{key}} placeholders safely.
     *
     * @param  array<string, string>  $variables
     */
    public function interpolate(string $template, array $variables): string
    {
        $replacements = [];
        foreach ($variables as $key => $value) {
            $replacements['{{'.$key.'}}'] = $value;
        }

        $rendered = strtr($template, $replacements);

        return trim((string) preg_replace("/\n{3,}/", "\n\n", $rendered));
    }
}
