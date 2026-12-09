<div class="kop">
    <div class="kop-agency">BADAN PUSAT STATISTIK</div>
    @if($satker)
        <div class="kop-satker">{{ $satker->name }} ({{ $satker->code }})</div>
        <div class="kop-contact">{{ $satker->address }} · Telp. {{ $satker->phone }}</div>
    @else
        <div class="kop-satker">REKAPITULASI LINTAS SATUAN KERJA — MAYURA</div>
        <div class="kop-contact">Laporan Konsolidasi Nasional / Multi-Satker</div>
    @endif
</div>
