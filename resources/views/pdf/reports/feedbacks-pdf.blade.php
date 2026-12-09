@extends('pdf.reports.layout')

@section('title', 'Laporan Survei Kepuasan Layanan')

@section('content')
    <div class="doc-title">Laporan Rekap Survei Kepuasan Layanan</div>
    <div class="doc-subtitle">
        Periode: {{ $filters['date_from'] ?: 'Awal' }} s.d. {{ $filters['date_to'] ?: 'Sekarang' }}
    </div>

    @php
        $avgRating = $rows->isNotEmpty() ? number_format((float) $rows->avg('rating'), 2) : '0.00';
        $avgStaffRating = $rows->isNotEmpty() ? number_format((float) $rows->avg('staff_rating'), 2) : '0.00';
        $avgFacilityRating = $rows->isNotEmpty() ? number_format((float) $rows->avg('facility_rating'), 2) : '0.00';
    @endphp

    <div class="summary-box">
        <strong>Total Responden:</strong> {{ $rows->count() }} ·
        <strong>Petugas:</strong> {{ $avgStaffRating }} / 5.00 ·
        <strong>Sarana &amp; Prasarana:</strong> {{ $avgFacilityRating }} / 5.00 ·
        <strong>Rata-Rata Keseluruhan:</strong> {{ $avgRating }} / 5.00
    </div>

    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 24px;" class="text-center">No</th>
                <th>Tanggal</th>
                <th>Sumber &amp; Kode</th>
                <th>Pengunjung / Pemohon</th>
                <th>Layanan</th>
                <th class="text-center">Petugas</th>
                <th class="text-center">Sarpras</th>
                <th class="text-center">Rata-Rata</th>
                <th>Komentar / Saran</th>
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $i => $row)
                <tr>
                    <td class="text-center">{{ $i + 1 }}</td>
                    <td>{{ $row['created_at'] }}</td>
                    <td>
                        {{ $row['source_type'] }}<br>
                        <span class="mono">{{ $row['reference_code'] }}</span>
                    </td>
                    <td>{{ $row['visitor_name'] }}</td>
                    <td>{{ $row['service_name'] }}</td>
                    <td class="text-center">{{ $row['staff_rating'] }} / 5</td>
                    <td class="text-center">{{ $row['facility_rating'] }} / 5</td>
                    <td class="text-center"><strong>{{ $row['rating'] }} / 5</strong></td>
                    <td>{{ $row['comment'] }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="9" class="text-center">Belum ada respon survei kepuasan pada rentang filter ini.</td>
                </tr>
            @endforelse
        </tbody>
    </table>
@endsection
