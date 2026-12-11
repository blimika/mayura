<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <title>@yield('title', 'Laporan MAYURA')</title>
    <style>
        @page {
            margin: 16mm 14mm 24mm 14mm;
        }
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 9.5px;
            color: #1f2937;
            margin: 0;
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
        .mayura-pdf-footer {
            position: fixed;
            left: 0;
            right: 0;
            bottom: -17mm;
            height: 13mm;
            border-top: 1px solid #cbd5e1;
            padding-top: 5px;
            font-size: 7.5px;
            color: #475569;
        }
        .mayura-pdf-footer-table {
            width: 100%;
            border-collapse: collapse;
        }
        .mayura-pdf-footer-left {
            text-align: left;
            vertical-align: top;
            width: 64%;
            line-height: 1.4;
        }
        .mayura-pdf-footer-right {
            text-align: right;
            vertical-align: top;
            width: 36%;
            line-height: 1.4;
        }
        .mayura-pdf-brand {
            color: #0f294a;
        }
        .mayura-pdf-slogan {
            color: #0f766e;
            font-style: italic;
        }
    </style>
</head>
<body>
    @include('pdf.partials.footer-mayura', ['satker' => $satker, 'generatedAt' => $generatedAt])

    @include('pdf.partials.kop-satker', ['satker' => $satker])

    @yield('content')
</body>
</html>
