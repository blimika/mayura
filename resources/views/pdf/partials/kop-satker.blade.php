@php
    $mayuraLogoDataUri = \App\Support\MayuraLogoHelper::pdfDataUri();
    $mayuraName = ($satker instanceof \App\Models\Satker && filled($satker->app_name))
        ? $satker->app_name
        : (string) config('mayura.name', 'MAYURA');
@endphp

<div class="kop">
    <table style="width: 100%; border-collapse: collapse;">
        <tr>
            <td style="width: 62px; vertical-align: middle; text-align: left; padding-right: 10px;">
                <img
                    src="{{ $mayuraLogoDataUri }}"
                    alt="Logo {{ $mayuraName }}"
                    style="width: 54px; height: auto; display: block;"
                />
            </td>
            <td style="vertical-align: middle; text-align: center;">
                <div class="kop-agency">BADAN PUSAT STATISTIK</div>
                @if($satker)
                    <div class="kop-satker">{{ $satker->name }} ({{ $satker->code }})</div>
                    <div class="kop-contact">{{ $satker->address }} · Telp. {{ $satker->phone }}</div>
                @else
                    <div class="kop-satker">REKAPITULASI LINTAS SATUAN KERJA — {{ $mayuraName }}</div>
                    <div class="kop-contact">Laporan Konsolidasi Nasional / Multi-Satker</div>
                @endif
            </td>
            <td style="width: 62px;"></td>
        </tr>
    </table>
</div>
