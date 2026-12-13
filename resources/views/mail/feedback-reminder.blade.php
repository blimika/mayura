<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <title>Terima Kasih &amp; Survei Kepuasan Masyarakat — {{ $referenceCode }}</title>
</head>
<body style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; color: #1f2937; line-height: 1.6; margin: 0; padding: 24px; background-color: #f8fafc;">
    <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background-color: #0b2447; color: #ffffff; padding: 20px 24px;">
            <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.8px; color: #5eead4;">
                Survei Kepuasan Masyarakat (SKM) · {{ $satker->name }} ({{ $satker->code }})
            </div>
            <h1 style="margin: 6px 0 0; font-size: 18px; font-weight: 700;">
                Terima Kasih &amp; Penilaian Layanan
            </h1>
        </div>

        <div style="padding: 24px;">
            <p style="margin-top: 0;">
                Yth. <strong>{{ $visitor?->full_name ?? 'Pengunjung' }}</strong>
            </p>

            <div style="margin: 12px 0 16px; white-space: pre-line;">{!! nl2br(e($customBody ?? 'Terima kasih telah menggunakan layanan kami. Mohon kesediaan Anda mengisi Survei Kepuasan Masyarakat.')) !!}</div>

            <table style="width: 100%; border-collapse: collapse; margin: 16px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; width: 155px; color: #334155;">{{ $referenceLabel }}</td>
                    <td style="padding: 8px 12px; font-family: monospace; font-weight: bold; color: #0f766e;">{{ $referenceCode }}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Jenis Layanan</td>
                    <td style="padding: 8px 12px;">{{ $serviceName }}</td>
                </tr>
                @if($serviceRequest && filled($subjectLine))
                    <tr>
                        <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Subjek Layanan</td>
                        <td style="padding: 8px 12px;">{{ $subjectLine }}</td>
                    </tr>
                @endif
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">{{ $dateLabel }}</td>
                    <td style="padding: 8px 12px;">{{ $dateValue }}</td>
                </tr>
            </table>

            <div style="margin: 20px 0; text-align: center;">
                <a href="{{ $surveyUrl }}" style="display: inline-block; background-color: #0d9488; color: #ffffff; text-decoration: none; font-weight: 700; padding: 12px 24px; border-radius: 8px;">
                    Isi Survei Kepuasan Masyarakat
                </a>
            </div>

            <p style="font-size: 12px; color: #64748b; word-break: break-all;">
                Atau salin tautan berikut ke peramban Anda:<br>
                <a href="{{ $surveyUrl }}" style="color: #0f766e;">{{ $surveyUrl }}</a>
            </p>

            <p style="margin-top: 24px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px;">
                {{ $satker->name }}<br>
                {{ $satker->address }}@if($satker->phone) · Telp. {{ $satker->phone }}@endif
            </p>
        </div>
    </div>
</body>
</html>
