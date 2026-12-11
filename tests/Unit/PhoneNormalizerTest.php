<?php

namespace Tests\Unit;

use App\Support\PhoneNormalizer;
use PHPUnit\Framework\TestCase;

class PhoneNormalizerTest extends TestCase
{
    public function test_normalizes_indonesian_numbers_to_local_zero_prefix(): void
    {
        $this->assertSame('081234567890', PhoneNormalizer::normalize('081234567890'));
        $this->assertSame('081234567890', PhoneNormalizer::normalize('+6281234567890'));
        $this->assertSame('081234567890', PhoneNormalizer::normalize('+62 812-3456-7890'));
        $this->assertSame('081234567890', PhoneNormalizer::normalize('+62 0812-3456-7890'));
        $this->assertSame('081234567890', PhoneNormalizer::normalize('006281234567890'));
        $this->assertSame('081234567890', PhoneNormalizer::normalize('6281234567890'));
        $this->assertSame('081234567890', PhoneNormalizer::normalize('81234567890'));
    }

    public function test_normalizes_non_indonesian_international_numbers_to_e164_with_plus(): void
    {
        // Singapore, Malaysia, Australia, US, UK
        $this->assertSame('+6591234567', PhoneNormalizer::normalize('+65 9123 4567'));
        $this->assertSame('+6591234567', PhoneNormalizer::normalize('0065 9123 4567'));
        $this->assertSame('+6591234567', PhoneNormalizer::normalize('6591234567'));
        $this->assertSame('+60123456789', PhoneNormalizer::normalize('+60 12-345 6789'));
        $this->assertSame('+61412345678', PhoneNormalizer::normalize('+61 412 345 678'));
        $this->assertSame('+14155552671', PhoneNormalizer::normalize('+1 (415) 555-2671'));
        $this->assertSame('+447911123456', PhoneNormalizer::normalize('+44 7911 123456'));

        // Country codes starting with 8 (Japan, South Korea, China, Vietnam) must NOT be mangled as +62
        $this->assertSame('+819012345678', PhoneNormalizer::normalize('+81 90-1234-5678'));
        $this->assertSame('+819012345678', PhoneNormalizer::normalize('0081 90-1234-5678'));
        $this->assertSame('+821012345678', PhoneNormalizer::normalize('+82 10-1234-5678'));
        $this->assertSame('+8613800138000', PhoneNormalizer::normalize('+86 138 0013 8000'));
    }

    public function test_converts_indonesian_and_international_numbers_to_gateway_digits(): void
    {
        $this->assertSame('6281234567890', PhoneNormalizer::toInternational('081234567890'));
        $this->assertSame('6281234567890', PhoneNormalizer::toInternational('+62 812-3456-7890'));
        $this->assertSame('6281234567890', PhoneNormalizer::toInternational('+62081234567890'));
        $this->assertSame('6281234567890', PhoneNormalizer::toInternational('006281234567890'));

        // International numbers (including +81, +82, +86) must keep their own country code
        $this->assertSame('6591234567', PhoneNormalizer::toInternational('+6591234567'));
        $this->assertSame('60123456789', PhoneNormalizer::toInternational('+60 12-345 6789'));
        $this->assertSame('819012345678', PhoneNormalizer::toInternational('+819012345678'));
        $this->assertSame('819012345678', PhoneNormalizer::toInternational('00819012345678'));
        $this->assertSame('8613800138000', PhoneNormalizer::toInternational('+8613800138000'));
        $this->assertSame('14155552671', PhoneNormalizer::toInternational('+1 (415) 555-2671'));
        $this->assertSame('447911123456', PhoneNormalizer::toInternational('+44 7911 123456'));
    }

    public function test_validates_indonesian_and_international_whatsapp_numbers(): void
    {
        $this->assertTrue(PhoneNormalizer::isValid('081234567890'));
        $this->assertTrue(PhoneNormalizer::isValid('+62 812-3456-7890'));
        $this->assertTrue(PhoneNormalizer::isValid('+65 9123 4567'));
        $this->assertTrue(PhoneNormalizer::isValid('+60 12-345 6789'));
        $this->assertTrue(PhoneNormalizer::isValid('+81 90-1234-5678'));
        $this->assertTrue(PhoneNormalizer::isValid('+1 (415) 555-2671'));
        $this->assertTrue(PhoneNormalizer::isValid('0044 7911 123456'));

        $this->assertFalse(PhoneNormalizer::isValid(''));
        $this->assertFalse(PhoneNormalizer::isValid('12345'));
        $this->assertFalse(PhoneNormalizer::isValid('abc12345678'));
        $this->assertFalse(PhoneNormalizer::isValid('+65-abc-1234'));
        $this->assertFalse(PhoneNormalizer::isValid('+1234567890123456789'));
    }
}
