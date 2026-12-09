<?php

namespace App\Support;

use chillerlan\QRCode\Common\EccLevel;
use chillerlan\QRCode\Output\QRGdImagePNG;
use chillerlan\QRCode\Output\QRMarkupSVG;
use chillerlan\QRCode\QRCode;
use chillerlan\QRCode\QROptions;

class QrCodeRenderer
{
    /**
     * Render raw SVG or PNG QR code binary content from a payload string.
     */
    public static function render(string $payload, string $format = 'svg', bool $base64DataUri = false): string
    {
        $isPng = strtolower($format) === 'png';

        $options = new QROptions([
            'outputInterface' => $isPng ? QRGdImagePNG::class : QRMarkupSVG::class,
            'outputBase64' => $base64DataUri,
            'eccLevel' => EccLevel::M,
            'scale' => $isPng ? 8 : 6,
            'addQuietzone' => true,
            'quietzoneSize' => 2,
        ]);

        return (string) (new QRCode($options))->render($payload);
    }
}
