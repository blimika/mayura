<?php

namespace App\Http\Controllers;

use App\Enums\RoleEnum;
use App\Exports\UsersTemplateExport;
use App\Http\Requests\Master\ImportUsersRequest;
use App\Http\Requests\Master\UserRequest;
use App\Imports\UsersImport;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\Unit;
use App\Models\User;
use App\Support\AuditLogger;
use App\Support\SatkerContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class UserController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', User::class);

        /** @var User $actor */
        $actor = $request->user();
        $multiSatker = SatkerContext::isMultiSatkerEnabled();
        $isSuperAdmin = $actor->hasRole(RoleEnum::SUPER_ADMIN);
        $activeSatkerId = SatkerContext::currentId();

        $search = trim((string) $request->string('search'));
        $roleFilter = $request->string('role')->toString();

        $users = User::query()
            ->with(['satker:id,code,name', 'unit:id,satker_id,code,name', 'roles:id,name'])
            ->when(
                ! $isSuperAdmin,
                fn (Builder $query) => $query
                    ->where('satker_id', $actor->satker_id)
                    ->whereDoesntHave('roles', fn (Builder $roleQuery) => $roleQuery->where('name', RoleEnum::SUPER_ADMIN->value)),
                function (Builder $query) use ($multiSatker, $activeSatkerId): void {
                    if (! $multiSatker) {
                        $query->where(function (Builder $subQuery) use ($activeSatkerId): void {
                            if ($activeSatkerId !== null) {
                                $subQuery->where('satker_id', $activeSatkerId);
                            } else {
                                $subQuery->whereRaw('1 = 0');
                            }

                            $subQuery->orWhere(function (Builder $superAdminQuery): void {
                                $superAdminQuery->whereNull('satker_id')
                                    ->whereHas('roles', fn (Builder $roleQuery) => $roleQuery->where('name', RoleEnum::SUPER_ADMIN->value));
                            });
                        });

                        return;
                    }

                    if ($activeSatkerId !== null) {
                        $query->where('satker_id', $activeSatkerId);
                    }
                },
            )
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $subQuery) use ($search): void {
                    $subQuery->where('full_name', 'like', "%{$search}%")
                        ->orWhere('username', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%")
                        ->orWhere('nip', 'like', "%{$search}%")
                        ->orWhere('phone_wa', 'like', "%{$search}%")
                        ->orWhere('last_login_ip', 'like', "%{$search}%");
                });
            })
            ->when(
                in_array($roleFilter, RoleEnum::values(), true),
                fn (Builder $query) => $query->role($roleFilter),
            )
            ->orderBy('full_name')
            ->paginate(15)
            ->withQueryString();

        $users->setCollection(
            $users->getCollection()->map(function (User $managedUser): array {
                $roleValue = $managedUser->getRoleNames()->first();
                $roleLabel = is_string($roleValue)
                    ? RoleEnum::tryFrom($roleValue)?->label()
                    : null;

                return [
                    'id' => $managedUser->id,
                    'satker_id' => $managedUser->satker_id,
                    'unit_id' => $managedUser->unit_id,
                    'nip' => $managedUser->nip,
                    'username' => $managedUser->username,
                    'full_name' => $managedUser->full_name,
                    'email' => $managedUser->email,
                    'phone_wa' => $managedUser->phone_wa,
                    'is_active' => $managedUser->is_active,
                    'role' => $roleValue,
                    'role_label' => $roleLabel,
                    'last_login_at' => $managedUser->last_login_at?->toIso8601String(),
                    'last_login_ip' => $managedUser->last_login_ip,
                    'satker' => $managedUser->satker ? [
                        'id' => $managedUser->satker->id,
                        'code' => $managedUser->satker->code,
                        'name' => $managedUser->satker->name,
                    ] : null,
                    'unit' => $managedUser->unit ? [
                        'id' => $managedUser->unit->id,
                        'code' => $managedUser->unit->code,
                        'name' => $managedUser->unit->name,
                    ] : null,
                ];
            }),
        );

        $availableRoles = array_values(array_filter(
            RoleEnum::cases(),
            fn (RoleEnum $role): bool => $isSuperAdmin || $role !== RoleEnum::SUPER_ADMIN,
        ));

        $unitsQuery = $multiSatker && $isSuperAdmin
            ? Unit::withoutGlobalScope(SatkerScope::class)
            : Unit::query();

        return Inertia::render('users/index', [
            'users' => $users,
            'filters' => [
                'search' => $search,
                'role' => $roleFilter,
            ],
            'roles' => array_map(
                fn (RoleEnum $role): array => [
                    'value' => $role->value,
                    'label' => $role->label(),
                ],
                $availableRoles,
            ),
            'satkers' => ($multiSatker && $isSuperAdmin)
                ? Satker::query()->where('is_active', true)->orderBy('code')->get(['id', 'code', 'name'])
                : [],
            'units' => $unitsQuery
                ->where('is_active', true)
                ->orderBy('code')
                ->get(['id', 'satker_id', 'code', 'name']),
            'defaultSatkerId' => $activeSatkerId,
            'importSummary' => $request->session()->get('importSummary'),
        ]);
    }

    public function downloadTemplate(): BinaryFileResponse
    {
        $this->authorize('create', User::class);

        return Excel::download(new UsersTemplateExport, 'template-pegawai-mayura.xlsx');
    }

    public function import(ImportUsersRequest $request): RedirectResponse
    {
        $this->authorize('create', User::class);

        /** @var User $actor */
        $actor = $request->user();
        $isSuperAdmin = $actor->hasRole(RoleEnum::SUPER_ADMIN);
        $targetSatker = $isSuperAdmin
            ? (SatkerContext::current() ?? SatkerContext::primarySatker())
            : $actor->satker;

        abort_unless($targetSatker instanceof Satker, 404);

        /** @var UploadedFile $file */
        $file = $request->file('file');

        $import = new UsersImport;
        Excel::import($import, $file);

        $rows = $import->rows();
        if ($rows === []) {
            return back()->with('error', 'Tidak ada baris data pegawai yang ditemukan pada file Excel/CSV.');
        }

        $allowedRoles = $isSuperAdmin
            ? RoleEnum::values()
            : [
                RoleEnum::ADMIN->value,
                RoleEnum::OPERATOR->value,
                RoleEnum::VIEWER->value,
            ];

        $units = Unit::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $targetSatker->id)
            ->get(['id', 'code', 'name']);

        /** @var array<string, int> $unitsByKey */
        $unitsByKey = [];
        foreach ($units as $unit) {
            $unitsByKey[Str::lower(trim($unit->code))] = $unit->id;
            $unitsByKey[Str::lower(trim($unit->name))] = $unit->id;
        }

        /** @var array<string, bool> $existingUsernames */
        $existingUsernames = array_fill_keys(
            User::query()->pluck('username')->map(fn (string $v): string => Str::lower(trim($v)))->all(),
            true,
        );
        /** @var array<string, bool> $existingEmails */
        $existingEmails = array_fill_keys(
            User::query()->pluck('email')->map(fn (string $v): string => Str::lower(trim($v)))->all(),
            true,
        );
        /** @var array<string, bool> $existingNips */
        $existingNips = array_fill_keys(
            User::query()->whereNotNull('nip')->pluck('nip')->map(fn (string $v): string => Str::lower(trim($v)))->all(),
            true,
        );

        $imported = 0;
        $skipped = 0;
        $errors = [];

        foreach ($rows as $row) {
            $rowNum = $row['row_number'];

            if ($row['username'] === '' || $row['full_name'] === '' || $row['email'] === '' || $row['phone_wa'] === '') {
                $skipped++;
                $errors[] = "Baris {$rowNum}: Kolom username, full_name, email, dan phone_wa wajib diisi.";

                continue;
            }

            if (mb_strlen($row['username']) < 3 || preg_match('/^[a-z0-9._-]+$/', $row['username']) !== 1) {
                $skipped++;
                $errors[] = "Baris {$rowNum}: Username '{$row['username']}' tidak valid (minimal 3 karakter, hanya huruf kecil, angka, titik, garis bawah, strip).";

                continue;
            }

            if (filter_var($row['email'], FILTER_VALIDATE_EMAIL) === false) {
                $skipped++;
                $errors[] = "Baris {$rowNum}: Alamat email '{$row['email']}' tidak valid.";

                continue;
            }

            if (! in_array($row['role'], $allowedRoles, true)) {
                $skipped++;
                $errors[] = "Baris {$rowNum}: Peran '{$row['role']}' tidak valid atau tidak diizinkan untuk akun Anda.";

                continue;
            }

            if (isset($existingUsernames[$row['username']])) {
                $skipped++;
                $errors[] = "Baris {$rowNum}: Username '{$row['username']}' sudah terdaftar.";

                continue;
            }

            if (isset($existingEmails[$row['email']])) {
                $skipped++;
                $errors[] = "Baris {$rowNum}: Email '{$row['email']}' sudah terdaftar.";

                continue;
            }

            if ($row['nip'] !== null && isset($existingNips[Str::lower($row['nip'])])) {
                $skipped++;
                $errors[] = "Baris {$rowNum}: NIP '{$row['nip']}' sudah terdaftar.";

                continue;
            }

            $unitId = null;
            if ($row['unit_code'] !== null) {
                $unitKey = Str::lower(trim($row['unit_code']));
                if (! isset($unitsByKey[$unitKey])) {
                    $skipped++;
                    $errors[] = "Baris {$rowNum}: Unit/tim kerja '{$row['unit_code']}' tidak ditemukan pada satker aktif.";

                    continue;
                }
                $unitId = $unitsByKey[$unitKey];
            }

            $createdUser = User::query()->create([
                'satker_id' => $row['role'] === RoleEnum::SUPER_ADMIN->value ? null : $targetSatker->id,
                'unit_id' => $row['role'] === RoleEnum::SUPER_ADMIN->value ? null : $unitId,
                'nip' => $row['nip'],
                'username' => $row['username'],
                'full_name' => $row['full_name'],
                'email' => $row['email'],
                'email_verified_at' => now(),
                'phone_wa' => $row['phone_wa'],
                'password' => $row['password'],
                'is_active' => $row['is_active'],
            ]);

            $createdUser->syncRoles([$row['role']]);

            $existingUsernames[$row['username']] = true;
            $existingEmails[$row['email']] = true;
            if ($row['nip'] !== null) {
                $existingNips[Str::lower($row['nip'])] = true;
            }

            $imported++;
        }

        if ($imported > 0) {
            AuditLogger::record(
                $request,
                $actor,
                'IMPORT_USERS',
                'users',
                null,
                $targetSatker->id,
                [
                    'imported' => $imported,
                    'skipped' => $skipped,
                ],
            );
        }

        $summary = [
            'imported' => $imported,
            'skipped' => $skipped,
            'errors' => array_slice($errors, 0, 20),
        ];

        if ($imported === 0) {
            return to_route('users.index')
                ->with('error', "Impor selesai tanpa data baru ({$skipped} baris dilewati karena duplikat atau tidak valid).")
                ->with('importSummary', $summary);
        }

        $message = "Berhasil mengimpor {$imported} data pegawai.";
        if ($skipped > 0) {
            $message .= " {$skipped} baris dilewati.";
        }

        return to_route('users.index')
            ->with('success', $message)
            ->with('importSummary', $summary);
    }

    public function store(UserRequest $request): RedirectResponse
    {
        $this->authorize('create', User::class);

        $validated = $request->validated();
        $role = (string) $validated['role'];
        unset($validated['role']);

        $validated['email_verified_at'] = now();

        $createdUser = User::query()->create($validated);
        $createdUser->syncRoles([$role]);

        AuditLogger::record(
            $request,
            $request->user(),
            'CREATE',
            'users',
            $createdUser->id,
            $createdUser->satker_id,
            [
                'nip' => $createdUser->nip,
                'username' => $createdUser->username,
                'full_name' => $createdUser->full_name,
                'email' => $createdUser->email,
                'role' => $role,
                'satker_id' => $createdUser->satker_id,
            ],
        );

        return to_route('users.index')->with('success', "Pegawai {$createdUser->full_name} berhasil ditambahkan.");
    }

    public function update(UserRequest $request, User $user): RedirectResponse
    {
        $this->authorize('update', $user);

        /** @var User $actor */
        $actor = $request->user();
        $validated = $request->validated();
        $role = (string) $validated['role'];
        unset($validated['role']);

        if (empty($validated['password'])) {
            unset($validated['password']);
        }

        if ($actor->id === $user->id && ! (bool) $validated['is_active']) {
            return back()->with('error', 'Anda tidak dapat menonaktifkan akun Anda sendiri.');
        }

        $before = [
            'satker_id' => $user->satker_id,
            'unit_id' => $user->unit_id,
            'nip' => $user->nip,
            'username' => $user->username,
            'full_name' => $user->full_name,
            'email' => $user->email,
            'phone_wa' => $user->phone_wa,
            'is_active' => $user->is_active,
            'role' => $user->getRoleNames()->first(),
        ];

        $user->update($validated);
        $user->syncRoles([$role]);

        AuditLogger::record(
            $request,
            $actor,
            'UPDATE',
            'users',
            $user->id,
            $user->satker_id,
            [
                'before' => $before,
                'after' => [
                    'satker_id' => $user->satker_id,
                    'unit_id' => $user->unit_id,
                    'nip' => $user->nip,
                    'username' => $user->username,
                    'full_name' => $user->full_name,
                    'email' => $user->email,
                    'phone_wa' => $user->phone_wa,
                    'is_active' => $user->is_active,
                    'role' => $role,
                ],
            ],
        );

        return to_route('users.index')->with('success', "Data pegawai {$user->full_name} berhasil diperbarui.");
    }

    public function destroy(Request $request, User $user): RedirectResponse
    {
        $this->authorize('delete', $user);

        if (
            $user->createdEvents()->exists()
            || $user->assignedRequests()->exists()
            || $user->handledVisits()->exists()
            || $user->targetVisits()->exists()
        ) {
            return back()->with('error', 'Pegawai tidak dapat dihapus karena masih terkait dengan riwayat layanan atau kegiatan. Nonaktifkan akun sebagai gantinya.');
        }

        $deletedId = $user->id;
        $satkerId = $user->satker_id;
        $fullName = $user->full_name;

        $user->delete();

        AuditLogger::record(
            $request,
            $request->user(),
            'DELETE',
            'users',
            $deletedId,
            $satkerId,
            ['full_name' => $fullName],
        );

        return to_route('users.index')->with('success', "Akun {$fullName} berhasil dihapus.");
    }
}
