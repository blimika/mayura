@extends('pdf.reports.layout')

@section('title', 'Laporan Layanan & Kepatuhan SLA')

@section('content')
    <div class="doc-title">Laporan Permintaan Layanan &amp; Kepatuhan SLA</div>
    <div class="doc-subtitle">
        Periode: {{ $filters['date_from'] ?: 'Awal' }} s.d. {{ $filters['date_to'] ?: 'Sekarang' }}
        @if(!empty($filters['request_status']))
            · Status: {{ $filters['request_status'] }}
        @endif
    </div>

    <div class="summary-box">
        <strong>Total Tiket:</strong> {{ $rows->count() }} ·
        Tepat Waktu: {{ $rows->where('sla_compliance', 'Tepat Waktu')->count() }} ·
        Terlambat: {{ $rows->whereIn('sla_compliance', ['Terlambat', 'Terlambat (Aktif)'])->count() }}
    </div>

    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 24px;" class="text-center">No</th>
                <th>Nomor Tiket</th>
                <th>Tgl Ajuan</th>
                <th>Pemohon</th>
                <th>Layanan PST &amp; Subjek</th>
                <th>Unit &amp; PIC</th>
                <th>Target SLA</th>
                <th>Status</th>
                <th>Kepatuhan SLA</th>
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $i => $row)
                <tr>
                    <td class="text-center">{{ $i + 1 }}</td>
                    <td class="mono">{{ $row['ticket_number'] }}</td>
                    <td>{{ $row['created_at'] }}</td>
                    <td>{{ $row['visitor_name'] }}</td>
                    <td>
                        <strong>{{ $row['service_name'] }}</strong><br>
                        {{ $row['subject'] }}
                    </td>
                    <td>
                        {{ $row['unit'] }}<br>
                        PIC: {{ $row['assignee'] }}
                    </td>
                    <td>{{ $row['due_date'] }}</td>
                    <td>{{ $row['status'] }}</td>
                    <td><strong>{{ $row['sla_compliance'] }}</strong></td>
                </tr>
            @empty
                <tr>
                    <td colspan="9" class="text-center">Tidak ada data tiket layanan pada rentang filter ini.</td>
                </tr>
            @endforelse
        </tbody>
    </table>
@endsection
