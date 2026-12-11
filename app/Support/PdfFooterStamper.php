<?php

namespace App\Support;

use Barryvdh\DomPDF\PDF as DomPdfWrapper;

class PdfFooterStamper
{
    /**
     * Render the PDF and stamp "Halaman X dari Y" on every page inside the right side of the repeating MAYURA footer.
     */
    public static function stampPageNumbers(
        DomPdfWrapper $pdf,
        float $rightMarginMm = 14.0,
        float $bottomOffsetPt = 27.0,
    ): DomPdfWrapper {
        $pdf->render();

        $dompdf = $pdf->getDomPDF();
        $canvas = $dompdf->getCanvas();
        $fontMetrics = $dompdf->getFontMetrics();
        $font = $fontMetrics->getFont('Helvetica', 'bold');

        $fontSize = 7.5;
        $sampleWidth = $fontMetrics->getTextWidth('Halaman 99 dari 99', $font, $fontSize);
        $rightMarginPt = ($rightMarginMm * 72.0) / 25.4;

        $x = max(20.0, $canvas->get_width() - $rightMarginPt - $sampleWidth);
        $y = max(20.0, $canvas->get_height() - $bottomOffsetPt);

        $canvas->page_text(
            $x,
            $y,
            'Halaman {PAGE_NUM} dari {PAGE_COUNT}',
            $font,
            $fontSize,
            [0.28, 0.33, 0.41],
        );

        return $pdf;
    }
}
