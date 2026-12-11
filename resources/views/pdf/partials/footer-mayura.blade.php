@php
    $mayuraName = ($satker instanceof \App\Models\Satker && filled($satker->app_name))
        ? $satker->app_name
        : (string) config('mayura.name', 'MAYURA');
    $mayuraAcronym = (string) config('mayura.acronym', 'Manajemen Akses Yang Unggul, Ramah, dan Akuntabel');
    $mayuraSlogan = (string) config('mayura.slogan', 'Satu Pintu untuk Semua Layanan dan Kunjungan');
    $satkerLabel = $satker instanceof \App\Models\Satker
        ? "{$satker->name} ({$satker->code})"
        : 'Lintas Satuan Kerja BPS';
@endphp

<div class="mayura-pdf-footer">
    <table class="mayura-pdf-footer-table">
        <tr>
            <td class="mayura-pdf-footer-left">
                <strong class="mayura-pdf-brand">{{ $mayuraName }}</strong> — <em>{{ $mayuraAcronym }}</em><br>
                <span class="mayura-pdf-slogan">&ldquo;{{ $mayuraSlogan }}&rdquo;</span>
            </td>
            <td class="mayura-pdf-footer-right">
                <strong>{{ $satkerLabel }}</strong> · {{ $generatedAt->format('d/m/Y H:i') }} WITA<br>
                <span style="color: transparent;">Halaman 99 dari 99</span>
            </td>
        </tr>
    </table>
</div>
