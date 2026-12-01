<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class PasswordResetController extends Controller
{
    public function requestLink(Request $request): Response
    {
        return Inertia::render('Auth/PasswordRecovery', ['status' => $request->session()->get('status')]);
    }

    public function sendLink(Request $request): RedirectResponse
    {
        $credentials = $this->validateEmail($request);

        try {
            Password::sendResetLink($credentials);
        } catch (\Exception $exception) {
            report($exception);
        }

        return redirect()->route('password.request')->with(
            'status',
            'Jika email terdaftar, tautan untuk mengatur ulang kata sandi akan dikirim.',
        );
    }

    public function edit(Request $request, string $token): HttpResponse
    {
        $email = $request->query('email');
        Inertia::encryptHistory();

        $response = Inertia::render('Auth/PasswordRecovery', [
            'token' => $token,
            'email' => is_string($email) ? mb_substr($email, 0, 255) : '',
        ])->toResponse($request);
        $response->headers->set('Cache-Control', 'no-store, private');

        return $response;
    }

    public function update(Request $request): RedirectResponse
    {
        $email = $this->validateEmail($request);
        $credentials = $request->validate([
            'token' => ['required', 'string', 'size:64', 'regex:/\A[a-f0-9]+\z/'],
            'password' => ['required', 'string', 'confirmed', PasswordRule::defaults(), function (string $attribute, mixed $value, \Closure $fail): void {
                if (is_string($value) && strlen($value) > 72) {
                    $fail('Kata sandi tidak boleh melebihi 72 byte.');
                }
            }],
        ]);

        $status = Password::reset($email + $credentials, function (User $user, string $password): void {
            $user->password = $password;
            $user->setRememberToken(Str::random(60));
            $user->save();

            event(new PasswordReset($user));
        });

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages([
                'email' => 'Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru untuk melanjutkan.',
            ]);
        }

        return redirect()->route('login')->with('status', 'Kata sandi berhasil diperbarui. Silakan masuk.');
    }

    /** @return array{email: string} */
    private function validateEmail(Request $request): array
    {
        $credentials = $request->validate(['email' => ['required', 'string', 'email', 'max:255']], [], ['email' => 'alamat email']);

        return ['email' => Str::lower($credentials['email'])];
    }
}
