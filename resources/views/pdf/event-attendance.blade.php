<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <title>Daftar Hadir — {{ $event->event_code }}</title>
    <style>
        @page {
            margin: 16mm 14mm 24mm 14mm;
        }
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 10px;
            color: #1f2937;
            margin: 0;
        }
        .kop {
            border-bottom: 3px double #111827;
            padding-bottom: 10px;
            margin-bottom: 14px;
            text-align: center;
        }
        .kop-agency {
            font-size: 13px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.4px;
        }
        .kop-satker {
            font-size: 14px;
            font-weight: bold;
            text-transform: uppercase;
            margin-top: 2px;
        }
        .kop-contact {
            font-size: 9.5px;
            color: #4b5563;
            margin-top: 3px;
        }
        .doc-title {
            text-align: center;
            font-size: 12.5px;
            font-weight: bold;
            text-transform: uppercase;
            margin-bottom: 12px;
        }
        .meta-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 12px;
        }
        .meta-table td {
            padding: 3px 6px;
            vertical-align: top;
        }
        .meta-label {
            width: 145px;
            font-weight: bold;
            color: #374151;
        }
        .summary-box {
            background-color: #f3f4f6;
            border: 1px solid #d1d5db;
            padding: 7px 10px;
            margin-bottom: 14px;
            font-size: 9.5px;
        }
        .section-heading {
            font-size: 10.5px;
            font-weight: bold;
            margin: 12px 0 6px;
            padding: 4px 8px;
            background-color: #e5e7eb;
            border-left: 4px solid #111827;
        }
        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }
        table.data-table th,
        table.data-table td {
            border: 1px solid #9ca3af;
            padding: 5px 6px;
            text-align: left;
            vertical-align: middle;
        }
        table.data-table th {
            background-color: #f9fafb;
            font-size: 9px;
            text-transform: uppercase;
        }
        .text-center {
            text-align: center !important;
        }
        .mono {
            font-family: DejaVu Sans Mono, monospace;
            font-size: 9px;
        }
        .sig-cell {
            width: 110px;
            height: 36px;
            text-align: center !important;
        }
        .sig-img {
            max-height: 34px;
            max-width: 102px;
        }
        .signature-block {
            margin-top: 22px;
            width: 100%;
        }
        .signature-right {
            width: 45%;
            margin-left: auto;
            text-align: center;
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

    @php
        $totalColSpan = 2 + count($selectedColumns);
    @endphp

    @include('pdf.partials.kop-satker', ['satker' => $satker])

    <div class="doc-title">Daftar Hadir Peserta Kegiatan (SPJ)</div>

    <table class="meta-table">
        <tr>
            <td class="meta-label">Kode Kegiatan</td>
            <td>: <span class="mono">{{ $event->event_code }}</span></td>
            <td class="meta-label">Status Kegiatan</td>
            <td>: {{ $event->status->value }}</td>
        </tr>
        <tr>
            <td class="meta-label">Nama Kegiatan</td>
            <td colspan="3">: <strong>{{ $event->title }}</strong></td>
        </tr>
        <tr>
            <td class="meta-label">Tanggal &amp; Waktu</td>
            <td>: {{ $event->event_date->format('d/m/Y') }}, {{ substr($event->start_time, 0, 5) }}@if($event->end_time) - {{ substr($event->end_time, 0, 5) }}@endif WITA</td>
            <td class="meta-label">Unit Penyelenggara</td>
            <td>: {{ $event->unit?->name ?? '-' }}</td>
        </tr>
        <tr>
            <td class="meta-label">Lokasi</td>
            <td colspan="3">: {{ $event->location }}</td>
        </tr>
    </table>

    <div class="summary-box">
        <strong>Ringkasan Kehadiran:</strong>
        Total Undangan: {{ $attended->count() + $absent->count() }}@if($event->max_participants) / {{ $event->max_participants }}@endif peserta ·
        <strong>Hadir: {{ $attended->count() }}</strong> ·
        <strong>Belum Hadir: {{ $absent->count() }}</strong>
    </div>

    <div class="section-heading">A. Peserta Hadir ({{ $attended->count() }})</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 28px;" class="text-center">No</th>
                <th>Nama Lengkap</th>
                @foreach($selectedColumns as $colKey)
                    <th class="{{ in_array($colKey, ['gender', 'signature'], true) ? 'text-center' : '' }}">
                        {{ $columnLabels[$colKey] ?? $colKey }}
                    </th>
                @endforeach
            </tr>
        </thead>
        <tbody>
            @forelse($attended as $index => $item)
                <tr>
                    <td class="text-center">{{ $index + 1 }}</td>
                    <td><strong>{{ $item->invitee_name }}</strong></td>
                    @foreach($selectedColumns as $colKey)
                        @if($colKey === 'gender')
                            <td class="text-center">{{ $item->invitee_gender ?? '-' }}</td>
                        @elseif($colKey === 'institution')
                            <td>{{ $item->invitee_institution ?? '-' }}</td>
                        @elseif($colKey === 'position')
                            <td>{{ $item->invitee_position ?? '-' }}</td>
                        @elseif($colKey === 'phone_wa')
                            <td class="mono">{{ $item->invitee_phone_wa }}</td>
                        @elseif($colKey === 'email')
                            <td>{{ $item->invitee_email ?? '-' }}</td>
                        @elseif($colKey === 'invite_code')
                            <td class="mono">{{ $item->invite_code }}</td>
                        @elseif($colKey === 'checkin_at')
                            <td>{{ $item->checkin_at?->format('d/m/Y H:i') ?? '-' }}</td>
                        @elseif($colKey === 'verifier')
                            <td>{{ $item->verifier?->full_name ?? '-' }}</td>
                        @elseif($colKey === 'signature')
                            <td class="sig-cell">
                                @if(isset($signatureDataUris[$item->id]))
                                    <img src="{{ $signatureDataUris[$item->id] }}" alt="TTD" class="sig-img" />
                                @else
                                    <span style="color: #9ca3af; font-size: 8.5px;">{{ $index + 1 }}. ...............</span>
                                @endif
                            </td>
                        @endif
                    @endforeach
                </tr>
            @empty
                <tr>
                    <td colspan="{{ $totalColSpan }}" class="text-center">Belum ada peserta yang melakukan check-in.</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <div class="section-heading">B. Peserta Belum Hadir ({{ $absent->count() }})</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 28px;" class="text-center">No</th>
                <th>Nama Lengkap</th>
                @foreach($selectedColumns as $colKey)
                    <th class="{{ in_array($colKey, ['gender', 'signature'], true) ? 'text-center' : '' }}">
                        {{ $columnLabels[$colKey] ?? $colKey }}
                    </th>
                @endforeach
            </tr>
        </thead>
        <tbody>
            @forelse($absent as $index => $item)
                <tr>
                    <td class="text-center">{{ $index + 1 }}</td>
                    <td>{{ $item->invitee_name }}</td>
                    @foreach($selectedColumns as $colKey)
                        @if($colKey === 'gender')
                            <td class="text-center">{{ $item->invitee_gender ?? '-' }}</td>
                        @elseif($colKey === 'institution')
                            <td>{{ $item->invitee_institution ?? '-' }}</td>
                        @elseif($colKey === 'position')
                            <td>{{ $item->invitee_position ?? '-' }}</td>
                        @elseif($colKey === 'phone_wa')
                            <td class="mono">{{ $item->invitee_phone_wa }}</td>
                        @elseif($colKey === 'email')
                            <td>{{ $item->invitee_email ?? '-' }}</td>
                        @elseif($colKey === 'invite_code')
                            <td class="mono">{{ $item->invite_code }}</td>
                        @elseif($colKey === 'checkin_at')
                            <td>-</td>
                        @elseif($colKey === 'verifier')
                            <td>-</td>
                        @elseif($colKey === 'signature')
                            <td class="sig-cell">
                                <span style="color: #9ca3af; font-size: 8.5px;">{{ $index + 1 }}. ...............</span>
                            </td>
                        @endif
                    @endforeach
                </tr>
            @empty
                <tr>
                    <td colspan="{{ $totalColSpan }}" class="text-center">Seluruh peserta undangan telah hadir.</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <div class="signature-block">
        <div class="signature-right">
            <div>Dicetak pada {{ $generatedAt->format('d/m/Y H:i') }} WITA</div>
            <div style="margin-top: 4px;">Penanggung Jawab Kegiatan,</div>
            <div style="height: 52px;"></div>
            <div><strong>( ___________________________ )</strong></div>
            <div>{{ $satker->name }}</div>
        </div>
    </div>
</body>
</html>
