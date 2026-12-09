<?php

namespace App\Support;

final class PhoneNormalizer
{
    /**
     * Normalize Indonesian WhatsApp/phone numbers to local 08... format when applicable.
     */
    public static function normalize(string $phone): string
    {
        $cleaned = preg_replace('/[^\d+]/', '', trim($phone)) ?? '';

        if ($cleaned === '') {
            return '';
        }

        if (str_starts_with($cleaned, '+62')) {
            $cleaned = '0'.substr($cleaned, 3);
        } elseif (str_starts_with($cleaned, '62')) {
            $cleaned = '0'.substr($cleaned, 2);
        }

        return ltrim($cleaned, '+');
    }

    /**
     * Extract the last 4 digits of a phone number for tracking PIN.
     */
    public static function lastFourDigits(string $phone): string
    {
        $digits = preg_replace('/\D/', '', $phone) ?? '';
        $padded = str_pad($digits, 4, '0', STR_PAD_LEFT);

        return substr($padded, -4);
    }
}
