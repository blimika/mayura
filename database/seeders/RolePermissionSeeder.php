<?php

namespace Database\Seeders;

use App\Enums\RoleEnum;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolePermissionSeeder extends Seeder
{
    /**
     * All granular permissions grouped by module.
     *
     * @return list<string>
     */
    public static function allPermissions(): array
    {
        return [
            // Satkers (Multi-Satker management)
            'satkers.view',
            'satkers.create',
            'satkers.update',
            'satkers.delete',
            'satkers.switch',

            // Units
            'units.view',
            'units.create',
            'units.update',
            'units.delete',

            // Users / Employees
            'users.view',
            'users.create',
            'users.update',
            'users.delete',

            // Service Types
            'service_types.view',
            'service_types.create',
            'service_types.update',
            'service_types.delete',

            // Visitors & Visits (E-Buku Tamu)
            'visitors.view',
            'visitors.create',
            'visitors.update',
            'visits.view',
            'visits.create',
            'visits.update',
            'visits.checkout',
            'visits.export',

            // Events & Invitations (Verifikasi Undangan)
            'events.view',
            'events.create',
            'events.update',
            'events.delete',
            'invitations.view',
            'invitations.create',
            'invitations.delete',
            'invitations.verify',
            'invitations.send_wa',

            // Service Requests (Pelacakan Layanan Online)
            'service_requests.view',
            'service_requests.create',
            'service_requests.assign',
            'service_requests.update_status',
            'service_requests.upload_result',

            // Reports, Feedbacks, Notifications & Audit
            'reports.view',
            'reports.export',
            'feedbacks.view',
            'wa_logs.view',
            'wa_logs.retry',
            'audit_logs.view',
        ];
    }

    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $permissions = self::allPermissions();

        foreach ($permissions as $permissionName) {
            Permission::query()->firstOrCreate([
                'name' => $permissionName,
                'guard_name' => 'web',
            ]);
        }

        $rolePermissions = [
            RoleEnum::SUPER_ADMIN->value => $permissions,
            RoleEnum::ADMIN->value => [
                'units.view',
                'units.create',
                'units.update',
                'units.delete',
                'users.view',
                'users.create',
                'users.update',
                'users.delete',
                'service_types.view',
                'service_types.create',
                'service_types.update',
                'service_types.delete',
                'visitors.view',
                'visitors.create',
                'visitors.update',
                'visits.view',
                'visits.create',
                'visits.update',
                'visits.checkout',
                'visits.export',
                'events.view',
                'events.create',
                'events.update',
                'events.delete',
                'invitations.view',
                'invitations.create',
                'invitations.delete',
                'invitations.verify',
                'invitations.send_wa',
                'service_requests.view',
                'service_requests.create',
                'service_requests.assign',
                'service_requests.update_status',
                'service_requests.upload_result',
                'reports.view',
                'reports.export',
                'feedbacks.view',
                'wa_logs.view',
                'wa_logs.retry',
                'audit_logs.view',
            ],
            RoleEnum::OPERATOR->value => [
                'units.view',
                'service_types.view',
                'visitors.view',
                'visitors.create',
                'visitors.update',
                'visits.view',
                'visits.create',
                'visits.update',
                'visits.checkout',
                'events.view',
                'events.create',
                'events.update',
                'invitations.view',
                'invitations.create',
                'invitations.delete',
                'invitations.verify',
                'invitations.send_wa',
                'service_requests.view',
                'service_requests.create',
                'service_requests.update_status',
                'service_requests.upload_result',
                'feedbacks.view',
                'reports.view',
            ],
            RoleEnum::VIEWER->value => [
                'units.view',
                'service_types.view',
                'visitors.view',
                'visits.view',
                'events.view',
                'invitations.view',
                'service_requests.view',
                'reports.view',
                'reports.export',
                'feedbacks.view',
            ],
        ];

        foreach ($rolePermissions as $roleName => $assignedPermissions) {
            $role = Role::query()->firstOrCreate([
                'name' => $roleName,
                'guard_name' => 'web',
            ]);

            $role->syncPermissions($assignedPermissions);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
