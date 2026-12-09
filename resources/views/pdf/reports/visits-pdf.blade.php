@extends('pdf.reports.layout')

@section('title', 'Laporan Rekap Buku Tamu')

@section('content')
    <div class="doc-title">Laporan Rekapitulasi E-Buku Tamu</div>
    <div class="doc-subtitle">
        Periode: {{ $filters['date_from'] ?: 'Awal' }} s.d. {{ $filters['date_to'] ?: 'Sekarang' }}
        @if(!empty($filters['visit_category']))
            · Kategori: {{ $filters['visit_category'] }}
        @endif
    </div>

    <div class="summary-box">
        <strong>Total Kunjungan:</strong> {{ $rows->count() }} ·
        PST: {{ $rows->where('category', 'PST')->count() }} ·
        Urusan Kantor: {{ $rows->where('category', 'URUSAN_KANTOR')->count() }} ·
        Undangan: {{ $rows->where('category', 'UNDANGAN')->count() }}
    </div>

    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 24px;" class="text-center">No</th>
                <th>Kode</th>
                <th>Waktu Check-In</th>
                <th>Pengunjung &amp; WA</th>
                <th>Instansi</th>
                <th>Kategori &amp; Jenis</th>
                <th>Layanan / Keperluan</th>
                <th>Tujuan &amp; Operator</th>
                <th>Status &amp; Tindak Lanjut</th>
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $i => $row)
                <tr>
                    <td class="text-center">{{ $i + 1 }}</td>
                    <td class="mono">{{ $row['visit_code'] }}</td>
                    <td>{{ $row['checkin_at'] }}</td>
                    <td>
                        <strong>{{ $row['visitor_name'] }}</strong><br>
                        <span class="mono">{{ $row['phone_wa'] }}</span>
                    </td>
                    <td>{{ $row['institution'] }}</td>
                    <td>
                        {{ $row['category'] }}<br>
                        <small>{{ $row['party_type'] ?? 'Perorangan' }}</small>
                    </td>
                    <td>{{ $row['service_name'] }}</td>
                    <td>
                        {{ $row['target'] }}<br>
                        <small>Op: {{ $row['handler'] }}</small>
                    </td>
                    <td>
                        <strong>{{ $row['status'] }}</strong>
                        @if(!empty($row['follow_up_note']) && $row['follow_up_note'] !== '-')
                            <br><small>{{ $row['follow_up_note'] }}</small>
                        @endif
                    </td>
                </tr>
            @empty
                <tr>
                    <td colspan="9" class="text-center">Tidak ada data kunjungan pada rentang filter ini.</td>
                </tr>
            @endforelse
        </tbody>
    </table>
@endsection
