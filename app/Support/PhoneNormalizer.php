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
     * Format Indonesian WhatsApp/phone numbers to international 62... digits (without "+") for WA Gateway APIs.
     */
    public static function toInternational(string $phone): string
    {
        $digits = preg_replace('/\D/', '', trim($phone)) ?? '';

        if ($digits === '') {
            return '';
        }

        if (str_starts_with($digits, '00')) {
            $digits = substr($digits, 2);
        }

        if (str_starts_with($digits, '0')) {
            return '62'.substr($digits, 1);
        }

        if (str_starts_with($digits, '8')) {
            return '62'.$digits;
        }

        return $digits;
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
