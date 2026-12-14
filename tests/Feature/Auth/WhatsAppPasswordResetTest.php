<?php

namespace Tests\Feature\Auth;

use App\Enums\RoleEnum;
use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Models\Satker;
use App\Models\User;
use App\Models\WaNotificationLog;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class WhatsAppPasswordResetTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_whatsapp_forgot_password_validates_matching_username_and_phone_sends_temp_password_and_forces_change_after_login(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $user = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'username' => 'pegawai.demo',
            'full_name' => 'Pegawai Demo',
            'phone_wa' => '081234569876',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        // 1. Mismatched phone_wa is rejected
        $this->post(route('password.whatsapp'), [
            'username' => 'pegawai.demo',
            'phone_wa' => '081999999999',
        ])->assertSessionHasErrors('username');

        $this->assertFalse($user->refresh()->must_change_password);
        $this->assertSame(0, WaNotificationLog::withoutGlobalScopes()->count());

        // 2. Matching username (case-insensitive) + phone_wa (+62 format) sends temporary password via WA and sets must_change_password
        $this->post(route('password.whatsapp'), [
            'username' => 'PEGAWAI.DEMO',
            'phone_wa' => '+62 812-3456-9876',
        ])
            ->assertRedirect(route('login'))
            ->assertSessionHas('status');

        $user->refresh();
        $this->assertTrue($user->must_change_password);

        $waLog = WaNotificationLog::withoutGlobalScopes()
            ->where('template_type', WaTemplateTypeEnum::RESET_PASSWORD)
            ->firstOrFail();

        $this->assertSame('081234569876', $waLog->recipient_phone);
        $this->assertSame(WaLogStatusEnum::SENT, $waLog->status);

        preg_match('/MYR-[A-Z0-9]{6}/', $waLog->message_body, $matches);
        $this->assertNotEmpty($matches, 'Temporary password should be present in WA message.');
        $tempPassword = $matches[0];
        $this->assertTrue(Hash::check($tempPassword, $user->password));

        // 3. User logs in with temporary password -> redirected to force-password-change when accessing dashboard or settings
        $this->post(route('login.store'), [
            'username' => 'pegawai.demo',
            'password' => $tempPassword,
        ])->assertRedirect(route('dashboard', absolute: false));

        $this->get(route('dashboard'))
            ->assertRedirect(route('password.force-change'));

        $this->get(route('profile.edit'))
            ->assertRedirect(route('password.force-change'));

        $this->get(route('password.force-change'))
            ->assertOk();

        // 4. Reusing temporary password as new password is rejected
        $this->put(route('password.force-change.update'), [
            'current_password' => $tempPassword,
            'password' => $tempPassword,
            'password_confirmation' => $tempPassword,
        ])->assertSessionHasErrors('password');

        // 5. Updating to a new strong password clears must_change_password and grants dashboard access
        $this->put(route('password.force-change.update'), [
            'current_password' => $tempPassword,
            'password' => 'NewSecurePass#2026',
            'password_confirmation' => 'NewSecurePass#2026',
        ])
            ->assertRedirect(route('dashboard'))
            ->assertSessionHas('success');

        $user->refresh();
        $this->assertFalse($user->must_change_password);
        $this->assertTrue(Hash::check('NewSecurePass#2026', $user->password));

        $this->get(route('dashboard'))->assertOk();
    }

    public function test_inactive_user_cannot_reset_password_via_whatsapp(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'username' => 'pegawai.nonaktif',
            'phone_wa' => '081234560000',
            'is_active' => false,
        ]);

        $this->post(route('password.whatsapp'), [
            'username' => 'pegawai.nonaktif',
            'phone_wa' => '081234560000',
        ])->assertSessionHasErrors('username');

        $this->assertSame(0, WaNotificationLog::withoutGlobalScopes()->count());
    }
}
