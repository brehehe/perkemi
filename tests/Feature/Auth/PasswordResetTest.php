<?php

use App\Mail\PasswordResetLink;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Notifications\SendQueuedNotifications;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Queue;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

test('password recovery sends a link only to an existing account and keeps the response generic', function () {
    Notification::fake();
    config()->set('app.url', 'https://perkemi.example');
    $user = User::factory()->create(['email' => 'anggota@example.test']);
    $deleted = User::factory()->create();
    $deleted->delete();

    $this->get(route('password.request'))->assertInertia(fn (Assert $page) => $page
        ->component('Auth/PasswordRecovery')
        ->missing('token'));

    $sent = $this->post(route('password.email'), ['email' => 'ANGGOTA@example.test'])->assertRedirect(route('password.request'));
    $message = session('status');
    $sent->assertSessionHas('status', $message);
    $this->post(route('password.email'), ['email' => 'tidak-terdaftar@example.test'])
        ->assertRedirect(route('password.request'))->assertSessionHas('status', $message);
    $this->post(route('password.email'), ['email' => $deleted->email])
        ->assertRedirect(route('password.request'))->assertSessionHas('status', $message);
    $this->post(route('password.email'), ['email' => $user->email])
        ->assertRedirect(route('password.request'))->assertSessionHas('status', $message);

    Notification::assertCount(1);
    $link = Notification::sent($user, PasswordResetLink::class)->sole();
    expect($link->toMail($user)->actionUrl)->toStartWith('https://perkemi.example/reset-password/')
        ->and($link->shouldSend($user, 'mail'))->toBeTrue();
    $this->assertDatabaseHas('password_reset_tokens', ['email' => $user->email]);
    $this->assertDatabaseMissing('password_reset_tokens', ['token' => $link->token]);

    $user->delete();
    expect($link->shouldSend($user, 'mail'))->toBeFalse();
});

test('a valid reset token replaces the password and remember token once', function () {
    $user = User::factory()->create();
    $otherUser = User::factory()->create();
    $oldRememberToken = $user->getRememberToken();
    $token = Password::createToken($user);
    $resetPage = route('password.reset', ['token' => $token, 'email' => $user->email]);
    $password = 'KataSandiBaru!42';
    $credentials = ['token' => $token, 'email' => $user->email, 'password' => $password, 'password_confirmation' => $password];

    $this->get($resetPage)->assertOk()->assertHeader('Cache-Control', 'no-store, private')
        ->assertInertia(fn (Assert $page) => $page->component('Auth/PasswordRecovery')->where('email', $user->email));
    $this->from($resetPage)->post(route('password.update'), array_replace($credentials, ['email' => $otherUser->email]))
        ->assertSessionHasErrors('email')->assertSessionMissing('_old_input.token');

    $this->post(route('password.update'), $credentials)->assertRedirect(route('login'))->assertSessionHas('status');
    expect(Hash::check($password, $user->fresh()->password))->toBeTrue()
        ->and($user->fresh()->getRememberToken())->not->toBe($oldRememberToken);
    $this->assertDatabaseMissing('password_reset_tokens', ['email' => $user->email]);
    $this->from($resetPage)->post(route('password.update'), $credentials)->assertSessionHasErrors('email');
});

test('password reset delivery queues an encrypted mail notification', function () {
    Queue::fake();
    $user = User::factory()->create();

    $this->post(route('password.email'), ['email' => $user->email])->assertRedirect(route('password.request'));
    Queue::assertPushed(SendQueuedNotifications::class, fn (SendQueuedNotifications $job): bool => $job->shouldBeEncrypted
        && $job->notification instanceof PasswordResetLink
        && $job->notifiables->sole()->is($user)
        && $job->channels === ['mail']);
});

test('an expired reset token keeps the existing password', function () {
    $user = User::factory()->create();
    $token = Password::createToken($user);
    $oldPassword = $user->password;
    $this->travel(config('auth.passwords.users.expire') + 1)->minutes();

    $this->post(route('password.update'), [
        'token' => $token, 'email' => $user->email,
        'password' => 'KataSandiBaru!42', 'password_confirmation' => 'KataSandiBaru!42',
    ])->assertSessionHasErrors('email');
    expect($user->fresh()->password)->toBe($oldPassword);
});

test('login ignores a malformed event ID', function () {
    DB::enableQueryLog();
    try {
        $this->get('/login?event_id=bukan-uuid')->assertInertia(fn (Assert $page) => $page
            ->component('Auth/Login')
            ->where('targetEvent', null));
        expect(collect(DB::getQueryLog())->pluck('query')->implode(' '))->not->toContain('from "events"');
    } finally {
        DB::disableQueryLog();
        DB::flushQueryLog();
    }
});
