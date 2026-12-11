<?php

namespace App\Support;

final class PhoneNormalizer
{
    /**
     * Normalize WhatsApp/phone numbers for storage and deduplication.
     *
     * - Indonesian numbers (+62..., 0062..., 62..., 08..., bare 8...) normalize to local "0..." format.
     * - Non-Indonesian international numbers (+60..., +65..., +81..., +1..., 0065..., 60...) normalize to E.164 "+..." format.
     */
    public static function normalize(string $phone): string
    {
        $raw = trim($phone);

        if ($raw === '') {
            return '';
        }

        $hasLeadingPlus = str_starts_with($raw, '+');
        $digits = preg_replace('/\D/', '', $raw) ?? '';

        if ($digits === '') {
            return '';
        }

        $hasIddPrefix = ! $hasLeadingPlus && preg_match('/^00[1-9]/', $digits) === 1;
        if ($hasIddPrefix) {
            $digits = substr($digits, 2);
        }

        $isExplicitInternational = $hasLeadingPlus || $hasIddPrefix;

        if ($isExplicitInternational) {
            if (str_starts_with($digits, '62')) {
                $local = ltrim(substr($digits, 2), '0');

                return $local !== '' ? '0'.$local : '0';
            }

            return '+'.$digits;
        }

        if (str_starts_with($digits, '62') && strlen($digits) >= 9) {
            $local = ltrim(substr($digits, 2), '0');

            return $local !== '' ? '0'.$local : '0';
        }

        if (str_starts_with($digits, '0')) {
            return $digits;
        }

        if (str_starts_with($digits, '8')) {
            return '0'.$digits;
        }

        return '+'.$digits;
    }

    /**
     * Format WhatsApp/phone numbers to international digits (without "+") for WA Gateway APIs.
     *
     * Supports both Indonesian numbers (08... -> 628...) and non-Indonesian international numbers
     * (+65... -> 65..., +81... -> 81..., 0060... -> 60..., +1... -> 1...).
     */
    public static function toInternational(string $phone): string
    {
        $raw = trim($phone);

        if ($raw === '') {
            return '';
        }

        $hasLeadingPlus = str_starts_with($raw, '+');
        $digits = preg_replace('/\D/', '', $raw) ?? '';

        if ($digits === '') {
            return '';
        }

        if ($hasLeadingPlus) {
            if (str_starts_with($digits, '620')) {
                return '62'.ltrim(substr($digits, 2), '0');
            }

            return $digits;
        }

        if (preg_match('/^00[1-9]/', $digits) === 1) {
            $digits = substr($digits, 2);
            if (str_starts_with($digits, '620')) {
                return '62'.ltrim(substr($digits, 2), '0');
            }

            return $digits;
        }

        if (str_starts_with($digits, '0')) {
            return '62'.substr($digits, 1);
        }

        if (str_starts_with($digits, '620')) {
            return '62'.ltrim(substr($digits, 2), '0');
        }

        if (str_starts_with($digits, '8')) {
            return '62'.$digits;
        }

        return $digits;
    }

    /**
     * Validate whether a phone number is a plausible Indonesian or international WhatsApp number (E.164).
     */
    public static function isValid(string $phone): bool
    {
        $raw = trim($phone);

        if ($raw === '' || strlen($raw) > 25) {
            return false;
        }

        if (preg_match('/^\+?[\d\s().-]+$/', $raw) !== 1) {
            return false;
        }

        $normalized = self::normalize($raw);

        if (str_starts_with($normalized, '+')) {
            return preg_match('/^\+[1-9]\d{6,14}$/', $normalized) === 1;
        }

        return preg_match('/^0\d{7,14}$/', $normalized) === 1;
    }

    /**
     * Build equivalent phone number representations for database lookup & deduplication.
     *
     * @return list<string>
     */
    public static function lookupCandidates(string $phone): array
    {
        $rawTrimmed = trim($phone);
        $normalized = self::normalize($rawTrimmed);
        $international = self::toInternational($rawTrimmed);

        $candidates = [];

        foreach ([$normalized, $rawTrimmed, $international] as $value) {
            if ($value !== '' && ! in_array($value, $candidates, true)) {
                $candidates[] = $value;
            }
        }

        if ($normalized !== '' && str_starts_with($normalized, '+')) {
            $withoutPlus = ltrim($normalized, '+');
            if ($withoutPlus !== '' && ! in_array($withoutPlus, $candidates, true)) {
                $candidates[] = $withoutPlus;
            }
        }

        if ($international !== '') {
            $withPlus = '+'.$international;
            if (! in_array($withPlus, $candidates, true)) {
                $candidates[] = $withPlus;
            }
        }

        return $candidates;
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
