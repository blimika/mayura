<?php

namespace App\Support;

class MayuraLogoHelper
{
    /**
     * Return a DomPDF-safe base64 data URI for the MAYURA logo:
     * prefers public/images/mayura-logo.png, falling back to an exact 2-color inline SVG.
     */
    public static function pdfDataUri(): string
    {
        $relativePath = ltrim((string) config('mayura.logo_path', 'images/mayura-logo.png'), '/');
        $fullPath = public_path($relativePath);

        if ($relativePath !== '' && is_file($fullPath)) {
            $binary = file_get_contents($fullPath);
            if (is_string($binary) && $binary !== '') {
                $extension = strtolower(pathinfo($fullPath, PATHINFO_EXTENSION));
                $mime = match ($extension) {
                    'jpg', 'jpeg' => 'image/jpeg',
                    'svg' => 'image/svg+xml',
                    'webp' => 'image/webp',
                    default => 'image/png',
                };

                return "data:{$mime};base64,".base64_encode($binary);
            }
        }

        return 'data:image/svg+xml;base64,'.base64_encode(self::fallbackSvg());
    }

    public static function fallbackSvg(): string
    {
        return <<<'SVG'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 128" width="120" height="128">
  <path d="M60 7 C55.5 13.5 50 16.5 44 17.5 L44 20 L76 20 L76 17.5 C70 16.5 64.5 13.5 60 7 Z" fill="#0F294A"/>
  <path d="M44 23 L76 23 C81.5 27.5 87 29.5 92 28.2 C90 32.2 86.2 34 81.5 34 L38.5 34 C33.8 34 30 32.2 28 28.2 C33 29.5 38.5 27.5 44 23 Z" fill="#D97706"/>
  <path d="M35 37 L85 37 C91.5 42 98 44 104 42.2 C101.2 46.8 97 48.5 91.5 48.5 L28.5 48.5 C23 48.5 18.8 46.8 16 42.2 C22 44 28.5 42 35 37 Z" fill="#D97706"/>
  <rect x="17" y="69" width="6.5" height="17" fill="#0F294A"/>
  <rect x="27" y="60" width="6.5" height="24" fill="#D97706"/>
  <rect x="37" y="51" width="6.5" height="33" fill="#0F294A"/>
  <rect x="76.5" y="51" width="6.5" height="37" fill="#0F294A"/>
  <rect x="86.5" y="60" width="6.5" height="28.5" fill="#D97706"/>
  <rect x="96.5" y="69" width="6.5" height="18.5" fill="#0F294A"/>
  <path d="M47 51 L54 51 C50.8 53 48.5 55.6 47 59 Z" fill="#0F294A"/>
  <path d="M73 51 L66 51 C69.2 53 71.5 55.6 73 59 Z" fill="#D97706"/>
  <path d="M47 84.5 L47 64 C47 55.8 52.8 51 60 51 L60 57 C55.8 57 53 60.2 53 64.5 L53 84.5 Z" fill="#D97706"/>
  <path d="M60 51 C67.2 51 73 55.8 73 64 L73 88 L67 88 L67 64.5 C67 60.2 64.2 57 60 57 Z" fill="#0F294A"/>
  <path d="M9 95.5 C27 85.5 44 86.2 62 92 C78.5 97.4 95.5 97.2 112 88.8 C98.5 100.5 78.5 102.2 58 96.4 C41 91.5 24.5 90.5 9 95.5 Z" fill="#0F294A"/>
  <text x="60" y="121" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-size="16" font-weight="bold" letter-spacing="4" fill="#0F294A">MAYURA</text>
</svg>
SVG;
    }
}
