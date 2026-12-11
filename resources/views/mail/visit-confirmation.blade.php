<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <title>Bukti Kunjungan Langsung — {{ $queueLabel }}</title>
</head>
<body style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; color: #1f2937; line-height: 1.6; margin: 0; padding: 24px; background-color: #f8fafc;">
    <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background-color: #0b2447; color: #ffffff; padding: 20px 24px;">
            <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.8px; color: #5eead4;">
                Bukti Kunjungan Langsung · {{ $satker->name }} ({{ $satker->code }})
            </div>
            <h1 style="margin: 6px 0 0; font-size: 20px; font-weight: 700; letter-spacing: 0.5px;">
                Nomor Antrian: {{ $queueLabel }}
            </h1>
        </div>

        <div style="padding: 24px;">
            <p style="margin-top: 0;">
                Yth. <strong>{{ $visitor?->full_name ?? 'Pengunjung' }}</strong>
                @if($visitor?->institution_name)
                    <br><span style="color: #475569; font-size: 13px;">{{ $visitor->institution_name }}</span>
                @endif
            </p>

            <div style="margin: 12px 0 16px; white-space: pre-line;">{!! nl2br(e($customBody ?? 'Pendaftaran kunjungan langsung Anda telah tercatat.')) !!}</div>

            <table style="width: 100%; border-collapse: collapse; margin: 16px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; width: 155px; color: #334155;">Nomor Antrian</td>
                    <td style="padding: 8px 12px; font-family: monospace; font-size: 16px; font-weight: bold; color: #0f766e;">
                        {{ $queueLabel }}
                    </td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Kode Kunjungan</td>
                    <td style="padding: 8px 12px; font-family: monospace;">{{ $visit->visit_code }}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Kategori</td>
                    <td style="padding: 8px 12px;">{{ $visit->visit_category->label() }}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Layanan / Keperluan</td>
                    <td style="padding: 8px 12px;">{{ $serviceName }}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Tujuan</td>
                    <td style="padding: 8px 12px;">{{ $targetLabel }}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Waktu Check-in</td>
                    <td style="padding: 8px 12px;">{{ $visit->checkin_at->format('d/m/Y H:i') }} WITA</td>
                </tr>
                @if($visit->purpose_detail)
                    <tr>
                        <td style="padding: 8px 12px; font-weight: bold; color: #334155; vertical-align: top;">Catatan</td>
                        <td style="padding: 8px 12px;">{{ $visit->purpose_detail }}</td>
                    </tr>
                @endif
            </table>

            <p style="margin-top: 24px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px;">
                {{ $satker->name }}<br>
                {{ $satker->address }}@if($satker->phone) · Telp. {{ $satker->phone }}@endif
            </p>
        </div>
    </div>
</body>
</html>
