<?php

namespace App\Imports;

use Illuminate\Support\Collection;
use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;

class InvitationsImport implements ToCollection, WithHeadingRow
{
    /**
     * @var list<array{
     *     invitee_name: string,
     *     invitee_gender: string|null,
     *     invitee_institution: string|null,
     *     invitee_position: string|null,
     *     invitee_phone_wa: string,
     *     invitee_email: string|null
     * }>
     */
    private array $rows = [];

    /**
     * @param  Collection<array-key, mixed>  $collection
     */
    public function collection(Collection $collection): void
    {
        foreach ($collection as $item) {
            $row = is_array($item) ? $item : ($item instanceof Collection ? $item->toArray() : []);

            $name = $this->firstNonEmpty($row, ['invitee_name', 'nama', 'nama_lengkap', 'nama_peserta', 'name']);
            $phone = $this->firstNonEmpty($row, ['invitee_phone_wa', 'phone_wa', 'no_wa', 'nomor_whatsapp', 'whatsapp', 'telepon', 'hp']);
            $rawGender = $this->firstNonEmpty($row, ['invitee_gender', 'gender', 'jenis_kelamin', 'jk']);
            $institution = $this->firstNonEmpty($row, ['invitee_institution', 'instansi', 'institution', 'asal_instansi']);
            $position = $this->firstNonEmpty($row, ['invitee_position', 'jabatan', 'position']);
            $email = $this->firstNonEmpty($row, ['invitee_email', 'email', 'surel']);

            if ($name === '' || $phone === '') {
                continue;
            }

            $normalizedGender = $this->normalizeGender($rawGender);

            $this->rows[] = [
                'invitee_name' => mb_substr($name, 0, 120),
                'invitee_gender' => $normalizedGender,
                'invitee_institution' => $institution !== '' ? mb_substr($institution, 0, 255) : null,
                'invitee_position' => $position !== '' ? mb_substr($position, 0, 150) : null,
                'invitee_phone_wa' => mb_substr($phone, 0, 20),
                'invitee_email' => $email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL) !== false
                    ? mb_substr($email, 0, 150)
                    : null,
            ];
        }
    }

    /**
     * @return list<array{
     *     invitee_name: string,
     *     invitee_gender: string|null,
     *     invitee_institution: string|null,
     *     invitee_position: string|null,
     *     invitee_phone_wa: string,
     *     invitee_email: string|null
     * }>
     */
    public function rows(): array
    {
        return $this->rows;
    }

    private function normalizeGender(string $raw): ?string
    {
        $upper = strtoupper(trim($raw));
        if (in_array($upper, ['L', 'LAKI-LAKI', 'LAKI', 'PRIA', 'M', 'MALE'], true)) {
            return 'L';
        }
        if (in_array($upper, ['P', 'PEREMPUAN', 'WANITA', 'F', 'FEMALE'], true)) {
            return 'P';
        }

        return null;
    }

    /**
     * @param  array<array-key, mixed>  $row
     * @param  list<string>  $keys
     */
    private function firstNonEmpty(array $row, array $keys): string
    {
        foreach ($keys as $key) {
            if (isset($row[$key]) && trim((string) $row[$key]) !== '') {
                return trim((string) $row[$key]);
            }
        }

        return '';
    }
}
