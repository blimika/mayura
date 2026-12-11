<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <title>{{ $guide['meta']['title'] }} — {{ $moduleLabel }}</title>
    <style>
        @page {
            margin: 18mm 16mm 18mm 16mm;
        }
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 9.5px;
            color: #1f2937;
            line-height: 1.5;
            margin: 0;
        }
        .cover {
            background-color: #0b2447;
            color: #ffffff;
            padding: 24px 26px;
            border-radius: 8px;
            margin-bottom: 16px;
            border-bottom: 5px solid #0d9488;
        }
        .cover-eyebrow {
            font-size: 8.5px;
            letter-spacing: 1px;
            text-transform: uppercase;
            color: #5eead4;
            font-weight: bold;
        }
        .cover-title {
            font-size: 19px;
            font-weight: bold;
            margin: 6px 0 4px 0;
            color: #ffffff;
        }
        .cover-subtitle {
            font-size: 10px;
            color: #cbd5e1;
            margin: 0 0 12px 0;
        }
        .cover-meta {
            font-size: 8.5px;
            color: #e2e8f0;
            border-top: 1px solid #334155;
            padding-top: 8px;
        }
        .section-heading {
            font-size: 12.5px;
            font-weight: bold;
            color: #0b2447;
            border-bottom: 2px solid #0d9488;
            padding-bottom: 4px;
            margin: 16px 0 8px 0;
            page-break-after: avoid;
        }
        .module-banner {
            background-color: #f0fdfa;
            border: 1px solid #99f6e4;
            border-left: 5px solid #0d9488;
            padding: 10px 12px;
            margin: 14px 0 10px 0;
            page-break-after: avoid;
        }
        .module-banner.navy {
            background-color: #eff6ff;
            border-color: #bfdbfe;
            border-left-color: #0b2447;
        }
        .module-banner.gold {
            background-color: #fffbeb;
            border-color: #fde68a;
            border-left-color: #d97706;
        }
        .module-banner.orange {
            background-color: #fff7ed;
            border-color: #fed7aa;
            border-left-color: #ea580c;
        }
        .module-title {
            font-size: 13px;
            font-weight: bold;
            color: #0b2447;
            margin: 0;
        }
        .module-badge {
            font-size: 8px;
            color: #0f766e;
            font-weight: bold;
            text-transform: uppercase;
            margin-top: 2px;
        }
        .module-intro {
            font-size: 9px;
            color: #334155;
            margin: 5px 0 0 0;
        }
        .topic-card {
            border: 1px solid #e2e8f0;
            border-radius: 5px;
            padding: 10px 12px;
            margin-bottom: 10px;
            page-break-inside: avoid;
        }
        .topic-header {
            margin-bottom: 5px;
        }
        .topic-code {
            display: inline-block;
            background-color: #0b2447;
            color: #ffffff;
            font-size: 8px;
            font-weight: bold;
            padding: 2px 6px;
            border-radius: 3px;
            margin-right: 6px;
        }
        .topic-title {
            font-size: 10.5px;
            font-weight: bold;
            color: #0f172a;
        }
        .topic-menu {
            font-size: 8.5px;
            color: #0f766e;
            font-weight: bold;
            margin-top: 2px;
        }
        .topic-purpose {
            font-size: 9px;
            color: #475569;
            margin: 4px 0 6px 0;
        }
        ol.steps {
            margin: 4px 0 6px 0;
            padding-left: 16px;
        }
        ol.steps li {
            margin-bottom: 3px;
            font-size: 9px;
        }
        .tip-box {
            background-color: #f8fafc;
            border-left: 3px solid #d97706;
            padding: 5px 8px;
            font-size: 8.5px;
            color: #334155;
            margin-top: 6px;
        }
        table.clean-table {
            width: 100%;
            border-collapse: collapse;
            margin: 8px 0 12px 0;
            font-size: 8.5px;
        }
        table.clean-table th,
        table.clean-table td {
            border: 1px solid #cbd5e1;
            padding: 5px 7px;
            text-align: left;
            vertical-align: top;
        }
        table.clean-table th {
            background-color: #0b2447;
            color: #ffffff;
            font-size: 8px;
            text-transform: uppercase;
        }
        table.clean-table tr:nth-child(even) td {
            background-color: #f8fafc;
        }
        .faq-item {
            border: 1px solid #e2e8f0;
            border-radius: 4px;
            padding: 7px 10px;
            margin-bottom: 7px;
            page-break-inside: avoid;
        }
        .faq-q {
            font-weight: bold;
            color: #0b2447;
            font-size: 9.2px;
            margin-bottom: 2px;
        }
        .faq-a {
            font-size: 8.8px;
            color: #374151;
        }
        .page-break {
            page-break-before: always;
        }
        .footer-note {
            margin-top: 16px;
            padding-top: 6px;
            border-top: 1px solid #cbd5e1;
            font-size: 8px;
            color: #64748b;
            text-align: center;
        }
    </style>
</head>
<body>
    @include('pdf.partials.kop-satker', ['satker' => $satker])

    <div class="cover">
        <div class="cover-eyebrow">PEDOMAN PENGGUNAAN RESMI · {{ $guide['meta']['version'] }}</div>
        <div class="cover-title">{{ $guide['meta']['title'] }}</div>
        <div class="cover-subtitle">Cakupan Dokumen: {{ $moduleLabel }}</div>
        <div class="cover-meta">
            Satuan Kerja: <strong>{{ $guide['meta']['satker_name'] }} ({{ $guide['meta']['satker_code'] }})</strong>
            @if($satker && !empty($satker->bps_website_url))
                &nbsp;·&nbsp; Website: {{ $satker->bps_website_url }}
            @endif
            <br>
            Dicetak oleh: {{ $generatedBy }} &nbsp;·&nbsp; Tanggal: {{ $generatedAt->format('d/m/Y H:i') }} WITA
        </div>
    </div>

    <div class="section-heading">1. Gambaran Umum Aplikasi</div>
    <p style="margin: 0 0 8px 0;">{{ $guide['overview']['summary'] }}</p>

    @if($selectedModule === 'all')
        <table class="clean-table">
            <thead>
                <tr>
                    <th style="width: 24%;">Peran Pengguna</th>
                    <th style="width: 28%;">Fokus Utama</th>
                    <th>Ringkasan Kewenangan</th>
                </tr>
            </thead>
            <tbody>
                @foreach($guide['overview']['roles'] as $role)
                    <tr>
                        <td><strong>{{ $role['name'] }}</strong></td>
                        <td>{{ $role['tagline'] }}</td>
                        <td>{{ $role['summary'] }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>

        <div class="section-heading">2. Tautan Cepat Portal Publik</div>
        <table class="clean-table">
            <thead>
                <tr>
                    <th style="width: 26%;">Layanan</th>
                    <th style="width: 22%;">Alamat URL</th>
                    <th>Fungsi</th>
                </tr>
            </thead>
            <tbody>
                @foreach($guide['overview']['shortcuts'] as $shortcut)
                    <tr>
                        <td><strong>{{ $shortcut['label'] }}</strong></td>
                        <td style="font-family: DejaVu Sans Mono, monospace;">{{ $shortcut['path'] }}</td>
                        <td>{{ $shortcut['description'] }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    @foreach($modules as $idx => $mod)
        @if($idx > 0 || $selectedModule === 'all')
            <div class="page-break"></div>
        @endif

        <div class="module-banner {{ $mod['accent'] }}">
            <div class="module-title">{{ $mod['role'] }}</div>
            <div class="module-badge">{{ $mod['badge'] }}</div>
            <p class="module-intro">{{ $mod['intro'] }}</p>
        </div>

        @foreach($mod['sections'] as $section)
            <div class="topic-card">
                <div class="topic-header">
                    <span class="topic-code">{{ $section['code'] }}</span>
                    <span class="topic-title">{{ $section['title'] }}</span>
                    <div class="topic-menu">Menu: {{ $section['menu'] }}</div>
                </div>
                <div class="topic-purpose">{{ $section['purpose'] }}</div>
                <ol class="steps">
                    @foreach($section['steps'] as $step)
                        <li>{{ $step }}</li>
                    @endforeach
                </ol>
                @if(!empty($section['tips']))
                    <div class="tip-box">
                        <strong>Tips:</strong> {{ $section['tips'] }}
                    </div>
                @endif
            </div>
        @endforeach
    @endforeach

    @if($selectedModule === 'all')
        <div class="page-break"></div>
        <div class="section-heading">Matriks Hak Akses per Peran (RBAC)</div>
        <table class="clean-table">
            <thead>
                <tr>
                    <th style="width: 46%;">Modul / Fitur</th>
                    <th style="width: 18%;">Admin</th>
                    <th style="width: 18%;">Operator</th>
                    <th style="width: 18%;">Viewer</th>
                </tr>
            </thead>
            <tbody>
                @foreach($guide['permission_matrix'] as $row)
                    <tr>
                        <td><strong>{{ $row['feature'] }}</strong></td>
                        <td>{{ $row['admin'] }}</td>
                        <td>{{ $row['operator'] }}</td>
                        <td>{{ $row['viewer'] }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>

        <div class="section-heading">Pertanyaan yang Sering Diajukan (FAQ)</div>
        @foreach($guide['faqs'] as $faq)
            <div class="faq-item">
                <div class="faq-q">T: {{ $faq['q'] }}</div>
                <div class="faq-a">J: {{ $faq['a'] }}</div>
            </div>
        @endforeach
    @endif

    <div class="footer-note">
        {{ $guide['meta']['title'] }} — {{ $guide['meta']['satker_name'] }} ({{ $guide['meta']['satker_code'] }}) · Dihasilkan otomatis pada {{ $generatedAt->format('d/m/Y H:i') }} WITA.
    </div>
</body>
</html>
