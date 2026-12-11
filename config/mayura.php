<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Official Application Identity
    |--------------------------------------------------------------------------
    |
    | Centralized official branding for MAYURA (name, acronym, slogan, logo,
    | 2-color system, and philosophy), shared across Inertia views, public
    | portals, TV display, and PDF reports without hardcoding satker text.
    |
    */
    'name' => env('MAYURA_NAME', 'MAYURA'),

    'acronym' => env('MAYURA_ACRONYM', 'Manajemen Akses Yang Unggul, Ramah, dan Akuntabel'),

    'slogan' => env('MAYURA_SLOGAN', 'Satu Pintu untuk Semua Layanan dan Kunjungan'),

    'logo_path' => env('MAYURA_LOGO_PATH', 'images/mayura-logo.png'),

    'brand_colors' => [
        [
            'key' => 'primary',
            'name' => 'Deep Navy Blue',
            'hex' => '#0F294A',
            'ratio' => '70%',
            'role' => 'Warna Primer (Dominasi)',
            'meaning' => 'Melambangkan integritas, akurasi data statistik, ketegasan profesionalisme, akuntabilitas, serta standar mutu pelayanan publik BPS.',
        ],
        [
            'key' => 'accent',
            'name' => 'Warm Gold',
            'hex' => '#D97706',
            'ratio' => '30%',
            'role' => 'Warna Aksen',
            'meaning' => 'Melambangkan kehangatan penyambutan tamu, keramahan pelayanan prima, serta kemuliaan ornamen arsitektur Bale Kembang Taman Mayura.',
        ],
    ],

    'philosophy' => [
        'history_title' => 'Akar Sejarah Taman Mayura & Bale Kembang (1744)',
        'history_summary' => 'Terinspirasi dari Taman Mayura dan Bale Kembang yang dibangun pada tahun 1744 di Cakranegara, Mataram — sebuah ruang terbuka di tengah kolam air yang tenang, tempat musyawarah, keadilan, dan penyambutan tamu kehormatan berlangsung dengan penuh keramahan. Nilai luhur tersebut dihidupkan kembali melalui MAYURA sebagai gerbang layanan terpadu BPS yang unggul, ramah, dan akuntabel.',
        'elements' => [
            [
                'key' => 'roof',
                'title' => 'Atap Bertingkat Bale Kembang',
                'subtitle' => 'Warisan Budaya & Pengayoman',
                'description' => 'Atap bertingkat dua berujung mustaka terinspirasi dari Bale Kembang Taman Mayura (1744), melambangkan warisan budaya lokal, pengayoman, serta keramahan tulus dalam menyambut setiap tamu dan pengguna data.',
            ],
            [
                'key' => 'portal',
                'title' => 'Gerbang Portal Melengkung',
                'subtitle' => 'Pelayanan Satu Pintu (One-Stop Service)',
                'description' => 'Lengkungan simetris di bagian tengah merepresentasikan keterbukaan akses dan integrasi layanan dalam satu pintu — mulai dari buku tamu, konsultasi statistik, permintaan data, hingga survei kepuasan.',
            ],
            [
                'key' => 'pillars',
                'title' => 'Pilar Grafik Batang Statistik',
                'subtitle' => 'Akurasi Data & Mutu Terukur (ISO 9001:2015)',
                'description' => 'Enam pilar vertikal berjenjang (tiga di sisi kiri dan tiga di sisi kanan) yang menyerupai grafik batang statistik menopang atap, menggambarkan tugas pokok BPS serta peningkatan kualitas layanan yang terukur dan berkelanjutan.',
            ],
            [
                'key' => 'wave',
                'title' => 'Satu Gelombang Air Landai',
                'subtitle' => 'Keluwesan Pelayanan & Kesinambungan',
                'description' => 'Garis gelombang air tunggal di bagian dasar merefleksikan kolam tenang Taman Mayura, menyimbolkan keluwesan pelayanan (hospitality), ketenangan, serta kesinambungan alur proses layanan dari awal hingga selesai.',
            ],
            [
                'key' => 'typography',
                'title' => 'Tipografi MAYURA',
                'subtitle' => 'Ketegasan & Keterpercayaan Institusi',
                'description' => 'Wordmark MAYURA menggunakan huruf kapital bold geometric sans-serif dengan jarak antarhuruf lega, menghadirkan kesan modern, tegas, stabil, dan mudah dibaca pada berbagai media cetak maupun digital.',
            ],
        ],
        'guidelines' => [
            'dos' => [
                'Gunakan komposisi 2 warna resmi: Deep Navy Blue (#0F294A) dan Warm Gold (#D97706) pada latar terang.',
                'Gunakan varian inverted (putih + aksen emas) pada latar gelap seperti Sidebar Navy dan Display TV.',
                'Gunakan varian monochrome 1 warna untuk pencetakan struk antrian thermal 58mm/80mm.',
                'Tampilkan nama dan kode satuan kerja (satker) secara terpisah dan dinamis di samping logo agar tetap netral multi-satker.',
            ],
            'donts' => [
                'Dilarang menambahkan teks nama satker (mis. "BPS Kota Mataram") atau kode satker (mis. "5271") ke dalam grafis logo.',
                'Dilarang mengubah proporsi, meregangkan secara tidak simetris, atau memiringkan logo.',
                'Dilarang menambahkan efek 3D, gradasi warna berlebih, bayangan tebal, atau outline asing.',
                'Dilarang mengganti skema warna resmi dengan warna lain di luar standar identitas MAYURA.',
            ],
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Multi-Satker Feature Toggle
    |--------------------------------------------------------------------------
    |
    | When disabled, MAYURA operates strictly in single-satker mode using the
    | primary satker resolved via default_satker_code. Multi-satker CRUD,
    | session context switching, and cross-satker UI controls are disabled.
    |
    */
    'multi_satker' => filter_var(env('MAYURA_MULTI_SATKER', false), FILTER_VALIDATE_BOOLEAN),

    /*
    |--------------------------------------------------------------------------
    | Primary Satker Code (Single-Satker Mode)
    |--------------------------------------------------------------------------
    */
    'default_satker_code' => env('MAYURA_DEFAULT_SATKER_CODE', '5271'),
];
