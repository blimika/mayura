<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <title>Tiket Permintaan Layanan — {{ $serviceRequest->ticket_number }}</title>
</head>
<body style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; color: #1f2937; line-height: 1.6; margin: 0; padding: 24px; background-color: #f8fafc;">
    <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background-color: #0b2447; color: #ffffff; padding: 20px 24px;">
            <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.8px; color: #5eead4;">
                Tiket Permintaan Layanan · {{ $satker->name }} ({{ $satker->code }})
            </div>
            <h1 style="margin: 6px 0 0; font-size: 18px; font-weight: 700;">
                {{ $serviceRequest->ticket_number }}
            </h1>
        </div>

        <div style="padding: 24px;">
            <p style="margin-top: 0;">
                Yth. <strong>{{ $visitor?->full_name ?? 'Pemohon' }}</strong>
                @if($visitor?->institution_name)
                    <br><span style="color: #475569; font-size: 13px;">{{ $visitor->institution_name }}</span>
                @endif
            </p>

            <div style="margin: 12px 0 16px; white-space: pre-line;">{!! nl2br(e($customBody ?? 'Permintaan layanan Anda telah kami terima.')) !!}</div>

            <table style="width: 100%; border-collapse: collapse; margin: 16px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; width: 155px; color: #334155;">Nomor Tiket</td>
                    <td style="padding: 8px 12px; font-family: monospace; font-size: 15px; font-weight: bold; color: #0f766e;">
                        {{ $serviceRequest->ticket_number }}
                    </td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">PIN Lacak</td>
                    <td style="padding: 8px 12px; font-family: monospace; font-size: 15px; font-weight: bold; color: #0b2447;">
                        {{ $serviceRequest->tracking_pin }}
                    </td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Jenis Layanan</td>
                    <td style="padding: 8px 12px;">{{ $serviceType?->name ?? 'Layanan PST' }}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Subjek</td>
                    <td style="padding: 8px 12px;">{{ $serviceRequest->subject }}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Estimasi Selesai</td>
                    <td style="padding: 8px 12px;">{{ $dueDateLabel }}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Status Awal</td>
                    <td style="padding: 8px 12px;">{{ $serviceRequest->current_status->label() }}</td>
                </tr>
            </table>

            <div style="margin: 20px 0; text-align: center;">
                <a href="{{ $trackingUrl }}" style="display: inline-block; background-color: #0d9488; color: #ffffff; text-decoration: none; font-weight: 700; padding: 12px 24px; border-radius: 8px;">
                    Lacak Status Permintaan
                </a>
            </div>

            <p style="font-size: 12px; color: #64748b; word-break: break-all;">
                Atau buka tautan pelacakan berikut:<br>
                <a href="{{ $trackingUrl }}" style="color: #0f766e;">{{ $trackingUrl }}</a>
            </p>

            <p style="margin-top: 24px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px;">
                {{ $satker->name }}<br>
                {{ $satker->address }}@if($satker->phone) · Telp. {{ $satker->phone }}@endif
            </p>
        </div>
    </div>
</body>
</html>
