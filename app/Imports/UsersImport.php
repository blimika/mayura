<?php

namespace App\Imports;

use App\Support\PhoneNormalizer;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;

class UsersImport implements ToCollection, WithHeadingRow
{
    public const string DEFAULT_PASSWORD = 'Mayura2026!';

    /**
     * @var list<array{
     *     row_number: int,
     *     username: string,
     *     full_name: string,
     *     email: string,
     *     phone_wa: string,
     *     nip: string|null,
     *     unit_code: string|null,
     *     role: string,
     *     password: string,
     *     is_active: bool
     * }>
     */
    private array $rows = [];

    /**
     * @param  Collection<array-key, mixed>  $collection
     */
    public function collection(Collection $collection): void
    {
        $rowIndex = 0;

        foreach ($collection as $item) {
            $rowNumber = $rowIndex + 2;
            $rowIndex++;

            $row = is_array($item) ? $item : ($item instanceof Collection ? $item->toArray() : []);

            $username = Str::lower($this->firstNonEmpty($row, ['username', 'nama_pengguna', 'user']));
            $fullName = $this->firstNonEmpty($row, ['full_name', 'nama_lengkap', 'nama', 'name']);
            $email = Str::lower($this->firstNonEmpty($row, ['email', 'alamat_email']));
            $rawPhone = $this->firstNonEmpty($row, ['phone_wa', 'no_wa', 'whatsapp', 'telepon', 'hp', 'no_hp']);
            $rawNip = $this->firstNonEmpty($row, ['nip']);
            $unitCode = $this->firstNonEmpty($row, ['unit_code', 'kode_unit', 'unit', 'tim_kerja']);
            $role = Str::lower($this->firstNonEmpty($row, ['role', 'peran']));
            $password = $this->firstNonEmpty($row, ['password', 'kata_sandi', 'sandi']);
            $rawActive = Str::lower($this->firstNonEmpty($row, ['is_active', 'aktif', 'status']));

            if (
                $username === ''
                && $fullName === ''
                && $email === ''
                && $rawPhone === ''
                && $rawNip === ''
            ) {
                continue;
            }

            // Excel sometimes drops the leading zero from Indonesian mobile numbers (e.g. 81234567890)
            if ($rawPhone !== '' && preg_match('/^8\d{7,14}$/', $rawPhone) === 1) {
                $rawPhone = '0'.$rawPhone;
            }

            $normalizedPhone = $rawPhone !== '' ? PhoneNormalizer::normalize($rawPhone) : '';

            $isActive = ! in_array($rawActive, ['0', 'false', 'tidak', 'nonaktif', 'inactive', 'no'], true);

            $this->rows[] = [
                'row_number' => $rowNumber,
                'username' => mb_substr($username, 0, 60),
                'full_name' => mb_substr($fullName, 0, 120),
                'email' => mb_substr($email, 0, 120),
                'phone_wa' => mb_substr($normalizedPhone, 0, 20),
                'nip' => $rawNip !== '' ? mb_substr($rawNip, 0, 30) : null,
                'unit_code' => $unitCode !== '' ? mb_substr($unitCode, 0, 100) : null,
                'role' => $role !== '' ? $role : 'operator',
                'password' => $password !== '' ? $password : self::DEFAULT_PASSWORD,
                'is_active' => $isActive,
            ];
        }
    }

    /**
     * @return list<array{
     *     row_number: int,
     *     username: string,
     *     full_name: string,
     *     email: string,
     *     phone_wa: string,
     *     nip: string|null,
     *     unit_code: string|null,
     *     role: string,
     *     password: string,
     *     is_active: bool
     * }>
     */
    public function rows(): array
    {
        return $this->rows;
    }

    /**
     * @param  array<array-key, mixed>  $row
     * @param  list<string>  $keys
     */
    private function firstNonEmpty(array $row, array $keys): string
    {
        foreach ($keys as $key) {
            if (! array_key_exists($key, $row) || $row[$key] === null) {
                continue;
            }

            $value = $row[$key];
            if (is_float($value) && floor($value) === $value) {
                $stringValue = sprintf('%.0f', $value);
            } else {
                $stringValue = trim((string) $value);
            }

            if ($stringValue !== '') {
                return $stringValue;
            }
        }

        return '';
    }
}
