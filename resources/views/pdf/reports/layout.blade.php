<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <title>@yield('title', 'Laporan MAYURA')</title>
    <style>
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 9.5px;
            color: #1f2937;
            margin: 18px 22px;
        }
        .kop {
            border-bottom: 3px double #111827;
            padding-bottom: 8px;
            margin-bottom: 14px;
            text-align: center;
        }
        .kop-agency {
            font-size: 12px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.4px;
        }
        .kop-satker {
            font-size: 13px;
            font-weight: bold;
            text-transform: uppercase;
            margin-top: 2px;
        }
        .kop-contact {
            font-size: 8.5px;
            color: #4b5563;
            margin-top: 2px;
        }
        .doc-title {
            text-align: center;
            font-size: 11.5px;
            font-weight: bold;
            text-transform: uppercase;
            margin-bottom: 4px;
        }
        .doc-subtitle {
            text-align: center;
            font-size: 9px;
            color: #4b5563;
            margin-bottom: 12px;
        }
        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 12px;
        }
        table.data-table th,
        table.data-table td {
            border: 1px solid #9ca3af;
            padding: 4px 5px;
            text-align: left;
            vertical-align: top;
        }
        table.data-table th {
            background-color: #f3f4f6;
            font-size: 8.5px;
            text-transform: uppercase;
        }
        .summary-box {
            background-color: #f9fafb;
            border: 1px solid #d1d5db;
            padding: 6px 10px;
            margin-bottom: 10px;
            font-size: 9px;
        }
        .text-center {
            text-align: center !important;
        }
        .mono {
            font-family: DejaVu Sans Mono, monospace;
            font-size: 8.5px;
        }
        .footer-note {
            margin-top: 14px;
            font-size: 8px;
            color: #6b7280;
            border-top: 1px solid #e5e7eb;
            padding-top: 5px;
        }
    </style>
</head>
<body>
    @include('pdf.partials.kop-satker', ['satker' => $satker])

    @yield('content')

    <div class="footer-note">
        Dicetak oleh {{ $generatedBy ?? 'Sistem MAYURA' }} pada {{ $generatedAt->format('d/m/Y H:i') }} WITA melalui MAYURA.
    </div>
</body>
</html>
