<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <title>Survei Kebutuhan Data (SKD) — {{ $referenceCode }}</title>
</head>
<body style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; color: #1f2937; line-height: 1.6; margin: 0; padding: 24px; background-color: #f8fafc;">
    <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background-color: #0b2447; color: #ffffff; padding: 20px 24px;">
            <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.8px; color: #5eead4;">
                Survei Kebutuhan Data (SKD) · {{ $satker->name }} ({{ $satker->code }})
            </div>
            <h1 style="margin: 6px 0 0; font-size: 18px; font-weight: 700;">
                Undangan Responden Survei Kebutuhan Data (SKD)
            </h1>
        </div>

        <div style="padding: 24px;">
            <p style="margin-top: 0;">
                Yth. <strong>{{ $visitor->full_name ?: 'Pengunjung' }}</strong>
                @if($visitor->institution_name)
                    <br><span style="color: #475569; font-size: 13px;">{{ $visitor->institution_name }}</span>
                @endif
            </p>

            <div style="margin: 12px 0 16px; white-space: pre-line;">{!! nl2br(e($customBody ?? 'Terima kasih telah menerima layanan kami. Mohon kesediaan Anda mengisi Survei Kebutuhan Data (SKD) BPS.')) !!}</div>

            <table style="width: 100%; border-collapse: collapse; margin: 16px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; width: 155px; color: #334155;">Kode Layanan</td>
                    <td style="padding: 8px 12px; font-family: monospace; font-weight: bold; color: #0f766e;">{{ $referenceCode }}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Sumber Layanan</td>
                    <td style="padding: 8px 12px;">{{ $sourceLabel }}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Jenis Layanan</td>
                    <td style="padding: 8px 12px;">{{ $serviceName }}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Tanggal Layanan</td>
                    <td style="padding: 8px 12px;">{{ $serviceDateLabel }}</td>
                </tr>
            </table>

            <div style="margin: 20px 0; text-align: center;">
                <a href="{{ $skdUrl }}" style="display: inline-block; background-color: #4f46e5; color: #ffffff; text-decoration: none; font-weight: 700; padding: 12px 24px; border-radius: 8px;">
                    Isi Survei Kebutuhan Data (SKD)
                </a>
            </div>

            <p style="font-size: 12px; color: #64748b; word-break: break-all;">
                Atau salin tautan SKD berikut ke peramban Anda:<br>
                <a href="{{ $skdUrl }}" style="color: #4f46e5;">{{ $skdUrl }}</a>
            </p>

            @if(!empty($bpsWebsiteUrl))
                <div style="margin-top: 16px; padding: 12px 14px; background-color: #f0fdfa; border: 1px solid #99f6e4; border-radius: 8px; font-size: 13px;">
                    <strong style="color: #0f766e;">Website Resmi {{ $satker->name }}:</strong><br>
                    <a href="{{ $bpsWebsiteUrl }}" style="color: #0f766e; word-break: break-all;">{{ $bpsWebsiteUrl }}</a>
                </div>
            @endif

            <p style="margin-top: 24px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px;">
                {{ $satker->name }}<br>
                {{ $satker->address }}@if($satker->phone) · Telp. {{ $satker->phone }}@endif
            </p>
        </div>
    </div>
</body>
</html>
