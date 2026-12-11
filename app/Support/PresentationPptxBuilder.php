<?php

namespace App\Support;

use RuntimeException;
use ZipArchive;

class PresentationPptxBuilder
{
    private const SLIDE_WIDTH_EMU = 12192000;  // 13.333 in (16:9 Widescreen)

    private const SLIDE_HEIGHT_EMU = 6858000;  // 7.5 in

    private const EMU_PER_INCH = 914400;

    private const FONT_FAMILY = 'Calibri';

    /**
     * Build a native 16:9 .pptx binary from MayuraDocumentation::presentation() payload.
     *
     * @param  array<string, mixed>  $presentation
     * @param  list<array<string, mixed>>  $slides
     */
    public function build(array $presentation, array $slides): string
    {
        $tempPath = tempnam(sys_get_temp_dir(), 'mayura_pptx_');
        if ($tempPath === false) {
            throw new RuntimeException('Gagal membuat berkas sementara PPTX.');
        }

        $zip = new ZipArchive;
        if ($zip->open($tempPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            @unlink($tempPath);
            throw new RuntimeException('Gagal membuka arsip PPTX.');
        }

        $slideCount = max(1, count($slides));
        $meta = $presentation['meta'] ?? [];
        $title = (string) ($meta['title'] ?? 'Materi Presentasi MAYURA');
        $satkerName = (string) ($meta['satker_name'] ?? 'Badan Pusat Statistik');
        $satkerCode = (string) ($meta['satker_code'] ?? 'BPS');
        $appName = (string) ($meta['app_name'] ?? 'MAYURA');

        $zip->addFromString('[Content_Types].xml', $this->contentTypesXml($slideCount));
        $zip->addFromString('_rels/.rels', $this->rootRelsXml());
        $zip->addFromString('docProps/core.xml', $this->corePropsXml($title, $satkerName));
        $zip->addFromString('docProps/app.xml', $this->appPropsXml($slideCount, $satkerName));
        $zip->addFromString('ppt/presentation.xml', $this->presentationXml($slideCount));
        $zip->addFromString('ppt/_rels/presentation.xml.rels', $this->presentationRelsXml($slideCount));
        $zip->addFromString('ppt/presProps.xml', $this->presPropsXml());
        $zip->addFromString('ppt/viewProps.xml', $this->viewPropsXml());
        $zip->addFromString('ppt/tableStyles.xml', $this->tableStylesXml());
        $zip->addFromString('ppt/theme/theme1.xml', $this->themeXml());
        $zip->addFromString('ppt/slideMasters/slideMaster1.xml', $this->slideMasterXml());
        $zip->addFromString('ppt/slideMasters/_rels/slideMaster1.xml.rels', $this->slideMasterRelsXml());
        $zip->addFromString('ppt/slideLayouts/slideLayout1.xml', $this->slideLayoutXml());
        $zip->addFromString('ppt/slideLayouts/_rels/slideLayout1.xml.rels', $this->slideLayoutRelsXml());

        foreach ($slides as $index => $slide) {
            $slideNo = $index + 1;
            $slideXml = $this->renderSlideXml(
                slide: $slide,
                slideIndex: $slideNo,
                totalSlides: $slideCount,
                appName: $appName,
                satkerName: $satkerName,
                satkerCode: $satkerCode,
            );
            $zip->addFromString("ppt/slides/slide{$slideNo}.xml", $slideXml);
            $zip->addFromString("ppt/slides/_rels/slide{$slideNo}.xml.rels", $this->slideRelsXml());
        }

        $zip->close();

        $binary = file_get_contents($tempPath);
        @unlink($tempPath);

        if (! is_string($binary) || $binary === '') {
            throw new RuntimeException('Gagal membaca konten berkas PPTX.');
        }

        return $binary;
    }

    /**
     * @param  array<string, mixed>  $slide
     */
    private function renderSlideXml(
        array $slide,
        int $slideIndex,
        int $totalSlides,
        string $appName,
        string $satkerName,
        string $satkerCode,
    ): string {
        $layout = (string) ($slide['layout'] ?? 'steps');
        $isCover = $layout === 'cover';
        $bgHex = $isCover ? '0B2447' : 'F8FAFC';

        $shapes = [];
        $nextId = 2;
        $addShape = function (string $xml) use (&$shapes): void {
            $shapes[] = $xml;
        };

        // Top Accent Bar
        $addShape($this->rectShape($nextId++, 'TopBar', 0.0, 0.0, 13.333, 0.14, '0D9488'));

        // Eyebrow
        $addShape($this->textBox(
            id: $nextId++,
            name: 'Eyebrow',
            x: 0.65,
            y: 0.38,
            w: 9.2,
            h: 0.32,
            paragraphs: [
                ['text' => (string) ($slide['eyebrow'] ?? ''), 'size' => 11, 'bold' => true, 'color' => $isCover ? '5EEAD4' : '0D9488'],
            ],
        ));

        // Audience Pill
        $audience = (string) ($slide['audience'] ?? 'all');
        $pillFill = $isCover
            ? '1E3A5F'
            : ($audience === 'pengunjung' ? 'FFEDD5' : ($audience === 'operator' ? 'CCFBF1' : 'E2E8F0'));
        $pillText = $isCover
            ? 'FDE68A'
            : ($audience === 'pengunjung' ? '9A3412' : ($audience === 'operator' ? '115E59' : '1E293B'));

        $addShape($this->roundedBoxWithText(
            id: $nextId++,
            name: 'AudiencePill',
            x: 10.35,
            y: 0.34,
            w: 2.33,
            h: 0.36,
            fillHex: $pillFill,
            borderHex: null,
            paragraphs: [
                ['text' => (string) ($slide['audience_label'] ?? ''), 'size' => 10, 'bold' => true, 'color' => $pillText, 'align' => 'ctr'],
            ],
            valign: 'ctr',
        ));

        // Main Title & Subtitle
        if ($isCover) {
            $addShape($this->textBox(
                id: $nextId++,
                name: 'CoverTitle',
                x: 0.65,
                y: 1.15,
                w: 11.8,
                h: 0.95,
                paragraphs: [
                    ['text' => (string) ($slide['title'] ?? ''), 'size' => 38, 'bold' => true, 'color' => 'FFFFFF'],
                ],
            ));

            $addShape($this->textBox(
                id: $nextId++,
                name: 'CoverSubtitle',
                x: 0.65,
                y: 2.15,
                w: 11.4,
                h: 0.95,
                paragraphs: [
                    ['text' => (string) ($slide['subtitle'] ?? ''), 'size' => 16, 'bold' => false, 'color' => 'CBD5E1'],
                ],
            ));

            $highlights = is_array($slide['highlights'] ?? null) ? $slide['highlights'] : [];
            $y = 3.45;
            foreach ($highlights as $idx => $item) {
                $addShape($this->rectShape($nextId++, "HighlightAccent{$idx}", 0.65, $y, 0.1, 0.72, 'FBBF24'));
                $addShape($this->roundedBoxWithText(
                    id: $nextId++,
                    name: "HighlightBox{$idx}",
                    x: 0.75,
                    y: $y,
                    w: 10.8,
                    h: 0.72,
                    fillHex: '13315C',
                    borderHex: '244B7A',
                    paragraphs: [
                        ['text' => '✓  '.(string) $item, 'size' => 14, 'bold' => false, 'color' => 'F8FAFC'],
                    ],
                    valign: 'ctr',
                    padX: 0.22,
                ));
                $y += 0.92;
            }
        } else {
            $addShape($this->textBox(
                id: $nextId++,
                name: 'SlideTitle',
                x: 0.65,
                y: 0.74,
                w: 12.0,
                h: 0.65,
                paragraphs: [
                    ['text' => (string) ($slide['title'] ?? ''), 'size' => 26, 'bold' => true, 'color' => '0B2447'],
                ],
            ));

            $addShape($this->textBox(
                id: $nextId++,
                name: 'SlideSubtitle',
                x: 0.65,
                y: 1.40,
                w: 12.0,
                h: 0.50,
                paragraphs: [
                    ['text' => (string) ($slide['subtitle'] ?? ''), 'size' => 13, 'bold' => false, 'color' => '475569'],
                ],
            ));

            if ($layout === 'comparison') {
                $leftItems = is_array($slide['left_items'] ?? null) ? $slide['left_items'] : [];
                $rightItems = is_array($slide['right_items'] ?? null) ? $slide['right_items'] : [];

                // Left Card (Orange accent)
                $addShape($this->rectShape($nextId++, 'LeftTopAccent', 0.65, 2.08, 5.85, 0.09, 'EA580C'));
                $addShape($this->roundedBoxWithText(
                    id: $nextId++,
                    name: 'LeftCard',
                    x: 0.65,
                    y: 2.17,
                    w: 5.85,
                    h: 4.45,
                    fillHex: 'FFFFFF',
                    borderHex: 'FDBA74',
                    paragraphs: array_merge(
                        [['text' => (string) ($slide['left_title'] ?? ''), 'size' => 16, 'bold' => true, 'color' => '0B2447', 'spaceAfter' => 10]],
                        array_map(
                            fn ($item): array => ['text' => '•  '.(string) $item, 'size' => 12.5, 'bold' => false, 'color' => '334155', 'spaceAfter' => 8],
                            $leftItems,
                        ),
                    ),
                    padX: 0.25,
                    padY: 0.22,
                ));

                // Right Card (Teal accent)
                $addShape($this->rectShape($nextId++, 'RightTopAccent', 6.83, 2.08, 5.85, 0.09, '0D9488'));
                $addShape($this->roundedBoxWithText(
                    id: $nextId++,
                    name: 'RightCard',
                    x: 6.83,
                    y: 2.17,
                    w: 5.85,
                    h: 4.45,
                    fillHex: 'F0FDFA',
                    borderHex: '5EEAD4',
                    paragraphs: array_merge(
                        [['text' => (string) ($slide['right_title'] ?? ''), 'size' => 16, 'bold' => true, 'color' => '0B2447', 'spaceAfter' => 10]],
                        array_map(
                            fn ($item): array => ['text' => '✓  '.(string) $item, 'size' => 12.5, 'bold' => false, 'color' => '1E293B', 'spaceAfter' => 8],
                            $rightItems,
                        ),
                    ),
                    padX: 0.25,
                    padY: 0.22,
                ));
            } elseif ($layout === 'grid4') {
                $cards = is_array($slide['cards'] ?? null) ? $slide['cards'] : [];
                $accents = ['0D9488', '0B2447', 'D97706', 'EA580C'];
                $positions = [
                    [0.65, 2.08],
                    [6.83, 2.08],
                    [0.65, 4.45],
                    [6.83, 4.45],
                ];

                foreach (array_slice($cards, 0, 4) as $cIdx => $card) {
                    [$cx, $cy] = $positions[$cIdx];
                    $accent = $accents[$cIdx % 4];
                    $addShape($this->rectShape($nextId++, "GridAccent{$cIdx}", $cx, $cy, 5.85, 0.08, $accent));
                    $addShape($this->roundedBoxWithText(
                        id: $nextId++,
                        name: "GridCard{$cIdx}",
                        x: $cx,
                        y: $cy + 0.08,
                        w: 5.85,
                        h: 2.05,
                        fillHex: 'FFFFFF',
                        borderHex: 'CBD5E1',
                        paragraphs: [
                            ['text' => (string) ($card['badge'] ?? ''), 'size' => 10, 'bold' => true, 'color' => $accent, 'spaceAfter' => 4],
                            ['text' => (string) ($card['title'] ?? ''), 'size' => 15.5, 'bold' => true, 'color' => '0B2447', 'spaceAfter' => 6],
                            ['text' => (string) ($card['desc'] ?? ''), 'size' => 12, 'bold' => false, 'color' => '334155'],
                        ],
                        padX: 0.24,
                        padY: 0.18,
                    ));
                }
            } elseif ($layout === 'steps') {
                $steps = is_array($slide['steps'] ?? null) ? $slide['steps'] : [];
                $accents = ['0B2447', '0D9488', 'D97706'];
                $colWidth = 3.84;
                $gap = 0.255;

                foreach (array_slice($steps, 0, 3) as $sIdx => $step) {
                    $sx = 0.65 + ($sIdx * ($colWidth + $gap));
                    $accent = $accents[$sIdx % 3];
                    $addShape($this->rectShape($nextId++, "StepAccent{$sIdx}", $sx, 2.08, $colWidth, 0.09, $accent));
                    $addShape($this->roundedBoxWithText(
                        id: $nextId++,
                        name: "StepCard{$sIdx}",
                        x: $sx,
                        y: 2.17,
                        w: $colWidth,
                        h: 3.32,
                        fillHex: 'FFFFFF',
                        borderHex: 'CBD5E1',
                        paragraphs: [
                            ['text' => (string) ($step['step'] ?? ''), 'size' => 10.5, 'bold' => true, 'color' => $accent, 'spaceAfter' => 6],
                            ['text' => (string) ($step['title'] ?? ''), 'size' => 15, 'bold' => true, 'color' => '0B2447', 'spaceAfter' => 8],
                            ['text' => (string) ($step['desc'] ?? ''), 'size' => 12, 'bold' => false, 'color' => '334155'],
                        ],
                        padX: 0.22,
                        padY: 0.20,
                    ));
                }

                if (! empty($slide['callout'])) {
                    $addShape($this->rectShape($nextId++, 'CalloutBar', 0.65, 5.74, 0.1, 0.82, 'D97706'));
                    $addShape($this->roundedBoxWithText(
                        id: $nextId++,
                        name: 'CalloutBox',
                        x: 0.75,
                        y: 5.74,
                        w: 11.93,
                        h: 0.82,
                        fillHex: 'FFFBEB',
                        borderHex: 'FDE68A',
                        paragraphs: [
                            ['text' => 'Catatan Praktis: '.(string) $slide['callout'], 'size' => 11.5, 'bold' => false, 'color' => '78350F'],
                        ],
                        valign: 'ctr',
                        padX: 0.22,
                    ));
                }
            } elseif ($layout === 'closing') {
                $roles = is_array($slide['roles'] ?? null) ? $slide['roles'] : [];
                $links = is_array($slide['links'] ?? null) ? $slide['links'] : [];
                $accents = ['0B2447', '0D9488', 'D97706'];
                $colWidth = 3.84;
                $gap = 0.255;

                foreach (array_slice($roles, 0, 3) as $rIdx => $role) {
                    $rx = 0.65 + ($rIdx * ($colWidth + $gap));
                    $accent = $accents[$rIdx % 3];
                    $addShape($this->rectShape($nextId++, "RoleAccent{$rIdx}", $rx, 2.08, $colWidth, 0.09, $accent));
                    $addShape($this->roundedBoxWithText(
                        id: $nextId++,
                        name: "RoleCard{$rIdx}",
                        x: $rx,
                        y: 2.17,
                        w: $colWidth,
                        h: 3.10,
                        fillHex: 'FFFFFF',
                        borderHex: 'CBD5E1',
                        paragraphs: [
                            ['text' => 'PERAN '.strtoupper((string) ($role['name'] ?? '')), 'size' => 10, 'bold' => true, 'color' => $accent, 'spaceAfter' => 5],
                            ['text' => (string) ($role['name'] ?? ''), 'size' => 16, 'bold' => true, 'color' => '0B2447', 'spaceAfter' => 8],
                            ['text' => (string) ($role['desc'] ?? ''), 'size' => 12, 'bold' => false, 'color' => '334155'],
                        ],
                        padX: 0.22,
                        padY: 0.20,
                    ));
                }

                if ($links !== []) {
                    $addShape($this->roundedBoxWithText(
                        id: $nextId++,
                        name: 'LinksBar',
                        x: 0.65,
                        y: 5.52,
                        w: 12.03,
                        h: 1.05,
                        fillHex: '0B2447',
                        borderHex: null,
                        paragraphs: [
                            ['text' => 'Tautan Cepat Layanan:', 'size' => 10.5, 'bold' => true, 'color' => '5EEAD4', 'spaceAfter' => 4],
                            ['text' => implode('   |   ', array_map('strval', $links)), 'size' => 10.5, 'bold' => false, 'color' => 'FFFFFF'],
                        ],
                        valign: 'ctr',
                        padX: 0.24,
                    ));
                }
            }
        }

        // Footer Divider & Text
        $addShape($this->rectShape($nextId++, 'FooterLine', 0.65, 6.92, 12.03, 0.015, $isCover ? '334155' : 'CBD5E1'));
        $addShape($this->textBox(
            id: $nextId++,
            name: 'FooterLeft',
            x: 0.65,
            y: 6.98,
            w: 9.5,
            h: 0.34,
            paragraphs: [
                ['text' => "{$appName} · {$satkerName} ({$satkerCode})", 'size' => 9.5, 'bold' => false, 'color' => $isCover ? '94A3B8' : '64748B'],
            ],
        ));
        $addShape($this->textBox(
            id: $nextId++,
            name: 'FooterRight',
            x: 10.5,
            y: 6.98,
            w: 2.18,
            h: 0.34,
            paragraphs: [
                ['text' => "Slide {$slideIndex} / {$totalSlides}", 'size' => 9.5, 'bold' => true, 'color' => $isCover ? 'CBD5E1' : '475569', 'align' => 'r'],
            ],
        ));

        $shapesXml = implode("\n", $shapes);

        return <<<XML
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
       xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
       xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg>
      <p:bgPr>
        <a:solidFill><a:srgbClr val="{$bgHex}"/></a:solidFill>
        <a:effectLst/>
      </p:bgPr>
    </p:bg>
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr>
        <a:xfrm>
          <a:off x="0" y="0"/>
          <a:ext cx="0" cy="0"/>
          <a:chOff x="0" y="0"/>
          <a:chExt cx="0" cy="0"/>
        </a:xfrm>
      </p:grpSpPr>
      {$shapesXml}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>
XML;
    }

    private function rectShape(
        int $id,
        string $name,
        float $x,
        float $y,
        float $w,
        float $h,
        string $fillHex,
    ): string {
        $xe = $this->emu($x);
        $ye = $this->emu($y);
        $we = $this->emu($w);
        $he = $this->emu($h);
        $safeName = $this->xmlEscape($name);

        return <<<XML
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="{$id}" name="{$safeName}"/>
          <p:cNvSpPr/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="{$xe}" y="{$ye}"/><a:ext cx="{$we}" cy="{$he}"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          <a:solidFill><a:srgbClr val="{$fillHex}"/></a:solidFill>
          <a:ln><a:noFill/></a:ln>
        </p:spPr>
        <p:txBody>
          <a:bodyPr/>
          <a:lstStyle/>
          <a:p><a:endParaRPr lang="id-ID"/></a:p>
        </p:txBody>
      </p:sp>
XML;
    }

    /**
     * @param  list<array{text: string, size: int|float, bold?: bool, color: string, align?: string, spaceAfter?: int}>  $paragraphs
     */
    private function textBox(
        int $id,
        string $name,
        float $x,
        float $y,
        float $w,
        float $h,
        array $paragraphs,
        string $valign = 't',
    ): string {
        $xe = $this->emu($x);
        $ye = $this->emu($y);
        $we = $this->emu($w);
        $he = $this->emu($h);
        $safeName = $this->xmlEscape($name);
        $pXml = $this->paragraphsXml($paragraphs);

        return <<<XML
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="{$id}" name="{$safeName}"/>
          <p:cNvSpPr txBox="1"/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="{$xe}" y="{$ye}"/><a:ext cx="{$we}" cy="{$he}"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          <a:noFill/>
          <a:ln><a:noFill/></a:ln>
        </p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="{$valign}"/>
          <a:lstStyle/>
          {$pXml}
        </p:txBody>
      </p:sp>
XML;
    }

    /**
     * @param  list<array{text: string, size: int|float, bold?: bool, color: string, align?: string, spaceAfter?: int}>  $paragraphs
     */
    private function roundedBoxWithText(
        int $id,
        string $name,
        float $x,
        float $y,
        float $w,
        float $h,
        string $fillHex,
        ?string $borderHex,
        array $paragraphs,
        string $valign = 't',
        float $padX = 0.16,
        float $padY = 0.12,
    ): string {
        $xe = $this->emu($x);
        $ye = $this->emu($y);
        $we = $this->emu($w);
        $he = $this->emu($h);
        $lIns = $this->emu($padX);
        $tIns = $this->emu($padY);
        $safeName = $this->xmlEscape($name);
        $pXml = $this->paragraphsXml($paragraphs);

        $lineXml = $borderHex !== null
            ? "<a:ln w=\"12700\"><a:solidFill><a:srgbClr val=\"{$borderHex}\"/></a:solidFill></a:ln>"
            : '<a:ln><a:noFill/></a:ln>';

        return <<<XML
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="{$id}" name="{$safeName}"/>
          <p:cNvSpPr/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="{$xe}" y="{$ye}"/><a:ext cx="{$we}" cy="{$he}"/></a:xfrm>
          <a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 4000"/></a:avLst></a:prstGeom>
          <a:solidFill><a:srgbClr val="{$fillHex}"/></a:solidFill>
          {$lineXml}
        </p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square" lIns="{$lIns}" tIns="{$tIns}" rIns="{$lIns}" bIns="{$tIns}" anchor="{$valign}"/>
          <a:lstStyle/>
          {$pXml}
        </p:txBody>
      </p:sp>
XML;
    }

    /**
     * @param  list<array{text: string, size: int|float, bold?: bool, color: string, align?: string, spaceAfter?: int}>  $paragraphs
     */
    private function paragraphsXml(array $paragraphs): string
    {
        if ($paragraphs === []) {
            return '<a:p><a:endParaRPr lang="id-ID"/></a:p>';
        }

        $chunks = [];
        foreach ($paragraphs as $para) {
            $text = $this->xmlEscape($para['text']);
            $sz = (int) round(((float) $para['size']) * 100);
            $bold = ! empty($para['bold']) ? ' b="1"' : '';
            $color = strtoupper($para['color']);
            $align = $para['align'] ?? 'l';
            $spaceAfter = isset($para['spaceAfter']) ? ((int) $para['spaceAfter']) * 100 : 0;
            $spcAftXml = $spaceAfter > 0
                ? "<a:spcAft><a:spcPts val=\"{$spaceAfter}\"/></a:spcAft>"
                : '';

            $font = self::FONT_FAMILY;

            $chunks[] = <<<XML
          <a:p>
            <a:pPr algn="{$align}">{$spcAftXml}</a:pPr>
            <a:r>
              <a:rPr lang="id-ID" sz="{$sz}"{$bold} dirty="0">
                <a:solidFill><a:srgbClr val="{$color}"/></a:solidFill>
                <a:latin typeface="{$font}"/>
                <a:cs typeface="{$font}"/>
              </a:rPr>
              <a:t>{$text}</a:t>
            </a:r>
          </a:p>
XML;
        }

        return implode("\n", $chunks);
    }

    private function emu(float $inches): int
    {
        return (int) round($inches * self::EMU_PER_INCH);
    }

    private function xmlEscape(string $value): string
    {
        return htmlspecialchars($value, ENT_XML1 | ENT_QUOTES, 'UTF-8');
    }

    private function contentTypesXml(int $slideCount): string
    {
        $slideOverrides = [];
        for ($i = 1; $i <= $slideCount; $i++) {
            $slideOverrides[] = "  <Override PartName=\"/ppt/slides/slide{$i}.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.presentationml.slide+xml\"/>";
        }
        $slidesXml = implode("\n", $slideOverrides);

        return <<<XML
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  <Override PartName="/ppt/presProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presProps+xml"/>
  <Override PartName="/ppt/viewProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.viewProps+xml"/>
  <Override PartName="/ppt/tableStyles.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.tableStyles+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
{$slidesXml}
</Types>
XML;
    }

    private function rootRelsXml(): string
    {
        return <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>
XML;
    }

    private function corePropsXml(string $title, string $creator): string
    {
        $safeTitle = $this->xmlEscape($title);
        $safeCreator = $this->xmlEscape($creator);
        $isoDate = gmdate('Y-m-d\TH:i:s\Z');

        return <<<XML
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"
                   xmlns:dc="http://purl.org/dc/elements/1.1/"
                   xmlns:dcterms="http://purl.org/dc/terms/"
                   xmlns:dcmitype="http://purl.org/dc/dcmitype/"
                   xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>{$safeTitle}</dc:title>
  <dc:creator>{$safeCreator}</dc:creator>
  <cp:lastModifiedBy>{$safeCreator}</cp:lastModifiedBy>
  <dcterms:created xsi:type="dcterms:W3CDTF">{$isoDate}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">{$isoDate}</dcterms:modified>
</cp:coreProperties>
XML;
    }

    private function appPropsXml(int $slideCount, string $company): string
    {
        $safeCompany = $this->xmlEscape($company);

        return <<<XML
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"
            xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>MAYURA</Application>
  <PresentationFormat>Widescreen</PresentationFormat>
  <Slides>{$slideCount}</Slides>
  <Notes>0</Notes>
  <HiddenSlides>0</HiddenSlides>
  <Company>{$safeCompany}</Company>
</Properties>
XML;
    }

    private function presentationXml(int $slideCount): string
    {
        $slideIds = [];
        for ($i = 1; $i <= $slideCount; $i++) {
            $id = 255 + $i;
            $rId = 'rId'.($i + 1);
            $slideIds[] = "    <p:sldId id=\"{$id}\" r:id=\"{$rId}\"/>";
        }
        $slideIdsXml = implode("\n", $slideIds);
        $cx = self::SLIDE_WIDTH_EMU;
        $cy = self::SLIDE_HEIGHT_EMU;

        return <<<XML
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
                xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
                xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
                saveSubsetFonts="1">
  <p:sldMasterIdLst>
    <p:sldMasterId id="2147483648" r:id="rId1"/>
  </p:sldMasterIdLst>
  <p:sldIdLst>
{$slideIdsXml}
  </p:sldIdLst>
  <p:sldSz cx="{$cx}" cy="{$cy}"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>
XML;
    }

    private function presentationRelsXml(int $slideCount): string
    {
        $rels = [
            '  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>',
        ];
        for ($i = 1; $i <= $slideCount; $i++) {
            $rId = 'rId'.($i + 1);
            $rels[] = "  <Relationship Id=\"{$rId}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide\" Target=\"slides/slide{$i}.xml\"/>";
        }
        $next = $slideCount + 2;
        $rels[] = '  <Relationship Id="rId'.$next.'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/presProps" Target="presProps.xml"/>';
        $rels[] = '  <Relationship Id="rId'.($next + 1).'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/viewProps" Target="viewProps.xml"/>';
        $rels[] = '  <Relationship Id="rId'.($next + 2).'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/tableStyles" Target="tableStyles.xml"/>';
        $rels[] = '  <Relationship Id="rId'.($next + 3).'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>';

        $relsXml = implode("\n", $rels);

        return <<<XML
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
{$relsXml}
</Relationships>
XML;
    }

    private function presPropsXml(): string
    {
        return <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentationPr xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
                  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
                  xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>
XML;
    }

    private function viewPropsXml(): string
    {
        return <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:viewPr xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
          xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
          xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:normalViewPr>
    <p:restoredLeft sz="15620"/>
    <p:restoredTop sz="94660"/>
  </p:normalViewPr>
  <p:slideViewPr>
    <p:cSldViewPr>
      <p:cViewPr varScale="1">
        <p:scale>
          <a:sx n="100" d="100"/>
          <a:sy n="100" d="100"/>
        </p:scale>
        <p:origin x="0" y="0"/>
      </p:cViewPr>
    </p:cSldViewPr>
  </p:slideViewPr>
</p:viewPr>
XML;
    }

    private function tableStylesXml(): string
    {
        return <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>
XML;
    }

    private function themeXml(): string
    {
        return <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="MAYURA Theme">
  <a:themeElements>
    <a:clrScheme name="MAYURA">
      <a:dk1><a:srgbClr val="0B2447"/></a:dk1>
      <a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="1E293B"/></a:dk2>
      <a:lt2><a:srgbClr val="F8FAFC"/></a:lt2>
      <a:accent1><a:srgbClr val="0D9488"/></a:accent1>
      <a:accent2><a:srgbClr val="D97706"/></a:accent2>
      <a:accent3><a:srgbClr val="EA580C"/></a:accent3>
      <a:accent4><a:srgbClr val="0B2447"/></a:accent4>
      <a:accent5><a:srgbClr val="4F46E5"/></a:accent5>
      <a:accent6><a:srgbClr val="059669"/></a:accent6>
      <a:hlink><a:srgbClr val="0D9488"/></a:hlink>
      <a:folHlink><a:srgbClr val="0F766E"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="MAYURA">
      <a:majorFont>
        <a:latin typeface="Calibri"/>
        <a:ea typeface=""/>
        <a:cs typeface=""/>
      </a:majorFont>
      <a:minorFont>
        <a:latin typeface="Calibri"/>
        <a:ea typeface=""/>
        <a:cs typeface=""/>
      </a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="MAYURA">
      <a:fillStyleLst>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
      </a:fillStyleLst>
      <a:lnStyleLst>
        <a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>
        <a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>
        <a:ln w="25400"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>
      </a:lnStyleLst>
      <a:effectStyleLst>
        <a:effectStyle><a:effectLst/></a:effectStyle>
        <a:effectStyle><a:effectLst/></a:effectStyle>
        <a:effectStyle><a:effectLst/></a:effectStyle>
      </a:effectStyleLst>
      <a:bgFillStyleLst>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
      </a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>
XML;
    }

    private function slideMasterXml(): string
    {
        return <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
             xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
             xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg>
      <p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef>
    </p:bg>
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr>
        <a:xfrm>
          <a:off x="0" y="0"/>
          <a:ext cx="0" cy="0"/>
          <a:chOff x="0" y="0"/>
          <a:chExt cx="0" cy="0"/>
        </a:xfrm>
      </p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst>
    <p:sldLayoutId id="2147483649" r:id="rId1"/>
  </p:sldLayoutIdLst>
  <p:txStyles>
    <p:titleStyle>
      <a:lvl1pPr algn="l"><a:defRPr sz="3200" b="1"/></a:lvl1pPr>
    </p:titleStyle>
    <p:bodyStyle>
      <a:lvl1pPr algn="l"><a:defRPr sz="1400"/></a:lvl1pPr>
    </p:bodyStyle>
    <p:otherStyle>
      <a:defPPr><a:defRPr lang="id-ID"/></a:defPPr>
    </p:otherStyle>
  </p:txStyles>
</p:sldMaster>
XML;
    }

    private function slideMasterRelsXml(): string
    {
        return <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>
XML;
    }

    private function slideLayoutXml(): string
    {
        return <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
             xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
             xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
             type="blank" preserve="1">
  <p:cSld name="Blank">
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr>
        <a:xfrm>
          <a:off x="0" y="0"/>
          <a:ext cx="0" cy="0"/>
          <a:chOff x="0" y="0"/>
          <a:chExt cx="0" cy="0"/>
        </a:xfrm>
      </p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>
XML;
    }

    private function slideLayoutRelsXml(): string
    {
        return <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>
XML;
    }

    private function slideRelsXml(): string
    {
        return <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>
XML;
    }
}
