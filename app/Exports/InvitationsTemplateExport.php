<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\WithHeadings;

class InvitationsTemplateExport implements FromArray, WithHeadings
{
    /**
     * @return list<string>
     */
    public function headings(): array
    {
        return [
            'invitee_name',
            'invitee_gender',
            'invitee_institution',
            'invitee_position',
            'invitee_phone_wa',
            'invitee_email',
        ];
    }

    /**
     * @return list<list<string>>
     */
    public function array(): array
    {
        return [
            ['Drs. Ahmad Fauzi', 'L', 'Bappeda Kota Mataram', 'Kepala Bidang', '081234567890', 'ahmad.fauzi@example.com'],
            ['Ni Luh Putu Sari', 'P', 'Dinas Kominfo Kota Mataram', 'Pranata Komputer', '081345678901', ''],
        ];
    }
}
