<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <title>{{ $presentation['meta']['title'] }}</title>
    <style>
        @page {
            margin: 0;
        }
        * {
            box-sizing: border-box;
        }
        body {
            font-family: DejaVu Sans, sans-serif;
            margin: 0;
            padding: 0;
            color: #0f172a;
            background-color: #ffffff;
        }
        .slide {
            width: 297mm;
            height: 209mm;
            position: relative;
            overflow: hidden;
            page-break-after: always;
            background-color: #f8fafc;
        }
        .slide:last-child {
            page-break-after: auto;
        }
        .top-bar {
            height: 5mm;
            background-color: #0d9488;
        }
        .slide-cover {
            background-color: #0b2447;
            color: #ffffff;
        }
        .slide-inner {
            padding: 12mm 16mm 14mm 16mm;
        }
        .eyebrow {
            font-size: 9pt;
            font-weight: bold;
            letter-spacing: 1px;
            text-transform: uppercase;
            color: #0d9488;
            margin-bottom: 4mm;
        }
        .slide-cover .eyebrow {
            color: #5eead4;
        }
        .audience-pill {
            display: inline-block;
            padding: 2mm 4.5mm;
            border-radius: 10px;
            font-size: 8.5pt;
            font-weight: bold;
            background-color: #e0f2fe;
            color: #0b2447;
            float: right;
        }
        .slide-cover .audience-pill {
            background-color: #1e3a5f;
            color: #fde68a;
        }
        .slide-title {
            font-size: 24pt;
            font-weight: bold;
            color: #0b2447;
            margin: 0 0 3mm 0;
            line-height: 1.2;
        }
        .slide-cover .slide-title {
            font-size: 34pt;
            color: #ffffff;
            margin-top: 12mm;
            margin-bottom: 5mm;
        }
        .slide-subtitle {
            font-size: 12pt;
            color: #475569;
            margin: 0 0 8mm 0;
            line-height: 1.45;
        }
        .slide-cover .slide-subtitle {
            font-size: 14pt;
            color: #cbd5e1;
            max-width: 230mm;
            margin-bottom: 12mm;
        }
        .cover-highlight {
            background-color: #13315c;
            border-left: 4px solid #fbbf24;
            padding: 4mm 6mm;
            margin-bottom: 4mm;
            font-size: 11.5pt;
            color: #f8fafc;
            border-radius: 4px;
        }
        table.grid {
            width: 100%;
            border-collapse: separate;
            border-spacing: 5mm;
            margin: -5mm;
        }
        .card {
            background-color: #ffffff;
            border: 1px solid #cbd5e1;
            border-top: 4px solid #0d9488;
            border-radius: 6px;
            padding: 5.5mm;
            vertical-align: top;
        }
        .card.navy {
            border-top-color: #0b2447;
        }
        .card.gold {
            border-top-color: #d97706;
        }
        .card.orange {
            border-top-color: #ea580c;
        }
        .card-badge {
            display: inline-block;
            font-size: 8.5pt;
            font-weight: bold;
            color: #0f766e;
            background-color: #ccfbf1;
            padding: 1.2mm 3.5mm;
            border-radius: 4px;
            margin-bottom: 3mm;
        }
        .card-title {
            font-size: 13pt;
            font-weight: bold;
            color: #0b2447;
            margin: 0 0 2.5mm 0;
        }
        .card-desc {
            font-size: 10.5pt;
            color: #334155;
            line-height: 1.45;
            margin: 0;
        }
        ul.bullet-list {
            margin: 3mm 0 0 0;
            padding-left: 5.5mm;
        }
        ul.bullet-list li {
            font-size: 10.5pt;
            color: #334155;
            margin-bottom: 3mm;
            line-height: 1.4;
        }
        .callout {
            margin-top: 7mm;
            background-color: #fffbeb;
            border: 1px solid #fde68a;
            border-left: 4px solid #d97706;
            padding: 4mm 6mm;
            border-radius: 4px;
            font-size: 10pt;
            color: #78350f;
        }
        .links-bar {
            margin-top: 6mm;
            background-color: #0b2447;
            color: #ffffff;
            padding: 5mm 6mm;
            border-radius: 6px;
            font-size: 9.5pt;
            line-height: 1.6;
        }
        .slide-footer {
            position: absolute;
            left: 16mm;
            right: 16mm;
            bottom: 6mm;
            border-top: 1px solid #cbd5e1;
            padding-top: 2.5mm;
            font-size: 8.5pt;
            color: #64748b;
        }
        .slide-cover .slide-footer {
            border-top-color: #334155;
            color: #94a3b8;
        }
        .slide-num {
            float: right;
            font-weight: bold;
        }
    </style>
</head>
<body>
    @php($totalSlides = count($slides))
    @foreach($slides as $index => $slide)
        @php($isCover = ($slide['layout'] ?? '') === 'cover')
        <div class="slide {{ $isCover ? 'slide-cover' : '' }}">
            <div class="top-bar"></div>
            <div class="slide-inner">
                <div>
                    <span class="audience-pill">{{ $slide['audience_label'] }}</span>
                    <div class="eyebrow">{{ $slide['eyebrow'] }}</div>
                </div>

                <h1 class="slide-title">{{ $slide['title'] }}</h1>
                <p class="slide-subtitle">{{ $slide['subtitle'] }}</p>

                @if($slide['layout'] === 'cover')
                    @foreach($slide['highlights'] as $item)
                        <div class="cover-highlight">&#10003;&nbsp;&nbsp;{{ $item }}</div>
                    @endforeach
                @elseif($slide['layout'] === 'comparison')
                    <table class="grid">
                        <tr>
                            <td class="card orange" style="width: 50%;">
                                <div class="card-title">{{ $slide['left_title'] }}</div>
                                <ul class="bullet-list">
                                    @foreach($slide['left_items'] as $item)
                                        <li>{{ $item }}</li>
                                    @endforeach
                                </ul>
                            </td>
                            <td class="card" style="width: 50%;">
                                <div class="card-title">{{ $slide['right_title'] }}</div>
                                <ul class="bullet-list">
                                    @foreach($slide['right_items'] as $item)
                                        <li>{{ $item }}</li>
                                    @endforeach
                                </ul>
                            </td>
                        </tr>
                    </table>
                @elseif($slide['layout'] === 'grid4')
                    <table class="grid">
                        <tr>
                            @foreach(array_slice($slide['cards'], 0, 2) as $cIdx => $card)
                                <td class="card {{ $cIdx === 0 ? '' : 'navy' }}" style="width: 50%;">
                                    <div class="card-badge">{{ $card['badge'] }}</div>
                                    <div class="card-title">{{ $card['title'] }}</div>
                                    <p class="card-desc">{{ $card['desc'] }}</p>
                                </td>
                            @endforeach
                        </tr>
                        <tr>
                            @foreach(array_slice($slide['cards'], 2, 2) as $cIdx => $card)
                                <td class="card {{ $cIdx === 0 ? 'gold' : 'orange' }}" style="width: 50%;">
                                    <div class="card-badge">{{ $card['badge'] }}</div>
                                    <div class="card-title">{{ $card['title'] }}</div>
                                    <p class="card-desc">{{ $card['desc'] }}</p>
                                </td>
                            @endforeach
                        </tr>
                    </table>
                @elseif($slide['layout'] === 'steps')
                    <table class="grid">
                        <tr>
                            @foreach($slide['steps'] as $sIdx => $step)
                                <td class="card {{ $sIdx === 0 ? 'navy' : ($sIdx === 1 ? '' : 'gold') }}" style="width: 33.33%;">
                                    <div class="card-badge">{{ $step['step'] }}</div>
                                    <div class="card-title">{{ $step['title'] }}</div>
                                    <p class="card-desc">{{ $step['desc'] }}</p>
                                </td>
                            @endforeach
                        </tr>
                    </table>
                    @if(!empty($slide['callout']))
                        <div class="callout">
                            <strong>Catatan Praktis:</strong> {{ $slide['callout'] }}
                        </div>
                    @endif
                @elseif($slide['layout'] === 'closing')
                    <table class="grid">
                        <tr>
                            @foreach($slide['roles'] as $rIdx => $role)
                                <td class="card {{ $rIdx === 0 ? 'navy' : ($rIdx === 1 ? '' : 'gold') }}" style="width: 33.33%;">
                                    <div class="card-badge">Peran {{ $role['name'] }}</div>
                                    <div class="card-title">{{ $role['name'] }}</div>
                                    <p class="card-desc">{{ $role['desc'] }}</p>
                                </td>
                            @endforeach
                        </tr>
                    </table>
                    <div class="links-bar">
                        <strong style="color: #5eead4;">Tautan Cepat Layanan:</strong>&nbsp;&nbsp;
                        {{ implode('  |  ', $slide['links']) }}
                    </div>
                @endif
            </div>

            <div class="slide-footer">
                <span class="slide-num">Slide {{ $index + 1 }} / {{ $totalSlides }}</span>
                <span>{{ $presentation['meta']['app_name'] }} · {{ $presentation['meta']['satker_name'] }} ({{ $presentation['meta']['satker_code'] }}) · {{ $generatedAt->format('d/m/Y') }}</span>
            </div>
        </div>
    @endforeach
</body>
</html>
