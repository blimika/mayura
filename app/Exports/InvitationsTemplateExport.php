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
            'invitee_institution',
            'invitee_phone_wa',
        ];
    }

    /**
     * @return list<list<string>>
     */
    public function array(): array
    {
        return [
            ['Drs. Ahmad Fauzi', 'Bappeda Kota Mataram', '081234567890'],
            ['Ni Luh Putu Sari', 'Dinas Kominfo Kota Mataram', '081345678901'],
        ];
    }
}
