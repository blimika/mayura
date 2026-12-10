<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <title>Undangan Kegiatan — {{ $event->title }}</title>
</head>
<body style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; color: #1f2937; line-height: 1.6; margin: 0; padding: 24px; background-color: #f8fafc;">
    <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background-color: #0b2447; color: #ffffff; padding: 20px 24px;">
            <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.8px; color: #5eead4;">
                Undangan Resmi · {{ $satker->name }} ({{ $satker->code }})
            </div>
            <h1 style="margin: 6px 0 0; font-size: 18px; font-weight: 700;">
                {{ $event->title }}
            </h1>
        </div>

        <div style="padding: 24px;">
            <p style="margin-top: 0;">
                Yth. <strong>{{ $invitation->invitee_name }}</strong>
                @if($invitation->invitee_position)
                    <br><span style="color: #475569; font-size: 13px;">{{ $invitation->invitee_position }}</span>
                @endif
                @if($invitation->invitee_institution)
                    <br><span style="color: #475569; font-size: 13px;">{{ $invitation->invitee_institution }}</span>
                @endif
            </p>

            <div style="margin: 12px 0 16px; white-space: pre-line;">{!! nl2br(e($customBody ?? 'Dengan hormat, Bapak/Ibu diundang untuk menghadiri kegiatan berikut:')) !!}</div>

            <table style="width: 100%; border-collapse: collapse; margin: 16px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; width: 140px; color: #334155;">Kegiatan</td>
                    <td style="padding: 8px 12px;">{{ $event->title }}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Tanggal</td>
                    <td style="padding: 8px 12px;">{{ $event->event_date->format('d/m/Y') }}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Waktu</td>
                    <td style="padding: 8px 12px;">
                        {{ substr($event->start_time, 0, 5) }}@if($event->end_time) - {{ substr($event->end_time, 0, 5) }}@endif WITA
                    </td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Lokasi</td>
                    <td style="padding: 8px 12px;">{{ $event->location }}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 12px; font-weight: bold; color: #334155;">Kode Undangan</td>
                    <td style="padding: 8px 12px; font-family: monospace; font-size: 15px; font-weight: bold; color: #0f766e;">
                        {{ $invitation->invite_code }}
                    </td>
                </tr>
            </table>

            <p style="margin-top: 24px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px;">
                {{ $satker->name }}<br>
                {{ $satker->address }}@if($satker->phone) · Telp. {{ $satker->phone }}@endif
            </p>
        </div>
    </div>
</body>
</html>
