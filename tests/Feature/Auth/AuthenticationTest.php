<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\RateLimiter;
use Laravel\Fortify\Features;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_screen_can_be_rendered(): void
    {
        $response = $this->get(route('login'));

        $response->assertOk();
        $this->assertFalse(Features::canManagePasskeys());
        $this->get('/.well-known/passkey-endpoints')->assertNotFound();
    }

    public function test_users_can_authenticate_using_username(): void
    {
        $user = User::factory()->create([
            'username' => 'pegawai5271',
        ]);

        $response = $this->post(route('login.store'), [
            'username' => 'pegawai5271',
            'password' => 'password',
        ]);

        $this->assertAuthenticatedAs($user);
        $response->assertRedirect(route('dashboard', absolute: false));
    }

    public function test_successful_login_records_last_login_timestamp_and_ip_address(): void
    {
        $user = User::factory()->create([
            'username' => 'pegawai.ip',
        ]);

        $this->assertNull($user->last_login_at);
        $this->assertNull($user->last_login_ip);

        // Failed login must not record last login metadata
        $this->withServerVariables(['REMOTE_ADDR' => '10.20.30.40'])
            ->post(route('login.store'), [
                'username' => 'pegawai.ip',
                'password' => 'wrong-password',
            ]);

        $user->refresh();
        $this->assertNull($user->last_login_at);
        $this->assertNull($user->last_login_ip);

        // Successful login records timestamp and IP
        $this->withServerVariables(['REMOTE_ADDR' => '192.168.52.71'])
            ->post(route('login.store'), [
                'username' => 'pegawai.ip',
                'password' => 'password',
            ])
            ->assertRedirect(route('dashboard', absolute: false));

        $user->refresh();
        $this->assertNotNull($user->last_login_at);
        $this->assertSame('192.168.52.71', $user->last_login_ip);
    }

    public function test_users_authenticate_case_insensitively_with_username_and_cannot_use_email_or_nip(): void
    {
        $user = User::factory()->create([
            'username' => 'budi.pst',
            'email' => 'budi@bps.go.id',
            'nip' => '199001012015031099',
        ]);

        // Email cannot be used as login identifier anymore
        $this->post(route('login.store'), [
            'username' => $user->email,
            'password' => 'password',
        ])->assertSessionHasErrors('username');
        $this->assertGuest();

        // NIP cannot be used as login identifier anymore
        $this->post(route('login.store'), [
            'username' => (string) $user->nip,
            'password' => 'password',
        ])->assertSessionHasErrors('username');
        $this->assertGuest();

        // Case-insensitive username succeeds
        $response = $this->post(route('login.store'), [
            'username' => 'BUDI.PST',
            'password' => 'password',
        ]);

        $this->assertAuthenticatedAs($user);
        $response->assertRedirect(route('dashboard', absolute: false));
    }

    public function test_inactive_users_cannot_authenticate(): void
    {
        $user = User::factory()->inactive()->create([
            'username' => 'nonaktif5271',
        ]);

        $response = $this->from(route('login'))->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'password',
        ]);

        $this->assertGuest();
        $response->assertSessionHasErrors('username');
    }

    public function test_users_with_two_factor_enabled_are_redirected_to_two_factor_challenge(): void
    {
        $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

        Features::twoFactorAuthentication([
            'confirm' => true,
            'confirmPassword' => true,
        ]);

        $user = User::factory()->withTwoFactor()->create();

        $response = $this->post(route('login'), [
            'username' => $user->username,
            'password' => 'password',
        ]);

        $response->assertRedirect(route('two-factor.login'));
        $response->assertSessionHas('login.id', $user->id);
        $this->assertGuest();
    }

    public function test_users_can_not_authenticate_with_invalid_password(): void
    {
        $user = User::factory()->create();

        $this->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'wrong-password',
        ]);

        $this->assertGuest();
    }

    public function test_users_can_logout(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->post(route('logout'));

        $response->assertRedirect(route('home'));

        $this->assertGuest();
    }

    public function test_users_are_rate_limited(): void
    {
        $user = User::factory()->create();

        RateLimiter::increment(md5('login'.implode('|', [$user->username, '127.0.0.1'])), amount: 5);

        $response = $this->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'wrong-password',
        ]);

        $response->assertTooManyRequests();
    }
}
