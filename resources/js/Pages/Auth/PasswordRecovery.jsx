import { Head, Link, useForm } from '@inertiajs/react';
import { Button, Input, ThemeToggle } from '@/Components/UI';

export default function PasswordRecovery({ token = null, email = '', status = '' }) {
    const isReset = Boolean(token);
    const title = isReset ? 'Atur ulang kata sandi' : 'Lupa kata sandi';
    const form = useForm(isReset
        ? { token, email, password: '', password_confirmation: '' }
        : { email: '' });

    function submit(event) {
        event.preventDefault();
        form.post(isReset ? '/reset-password' : '/forgot-password', {
            onFinish: () => {
                if (isReset) form.reset('password', 'password_confirmation');
            },
        });
    }

    return (
        <>
            <Head title={`${title} — SMART-PERKEMI`} />
            <main className="auth-page font-dm flex min-h-screen items-center justify-center px-4 py-8">
                <ThemeToggle className="fixed right-4 top-4 z-50 sm:right-6 sm:top-6" />
                <section aria-labelledby="recovery-title" className="login-card w-full max-w-md rounded-2xl border">
                    <header className="card-divider border-b px-5 py-6 sm:px-8">
                        <h1 id="recovery-title" className="card-h1 font-cinzel text-xl font-bold dark:text-white">{title}</h1>
                        <p className="card-p mt-2 text-sm dark:text-[#b5afa6]">
                            {isReset ? 'Masukkan kata sandi baru untuk akun Anda.' : 'Masukkan email yang Anda gunakan untuk mendaftar.'}
                        </p>
                    </header>
                    <form onSubmit={submit} className="space-y-5 px-5 py-6 sm:px-8">
                        {status && <p role="status" className="card-p rounded-lg border border-current px-3 py-2 text-sm">{status}</p>}
                        <Input id="recovery-email" type="email" label="Alamat email" autoComplete="email" required maxLength={255}
                            value={form.data.email} onChange={(event) => form.setData('email', event.target.value)} error={form.errors.email} />
                        {isReset && (
                            <>
                                <Input id="recovery-password" type="password" label="Kata sandi baru" autoComplete="new-password" required
                                    value={form.data.password} onChange={(event) => form.setData('password', event.target.value)} error={form.errors.password} />
                                <Input id="recovery-password-confirmation" type="password" label="Ulangi kata sandi baru" autoComplete="new-password" required
                                    value={form.data.password_confirmation} onChange={(event) => form.setData('password_confirmation', event.target.value)}
                                    error={form.errors.password_confirmation} />
                                {form.errors.token && <p role="alert" className="text-sm text-red-700 dark:text-red-300">Tautan tidak valid. Minta tautan baru untuk melanjutkan.</p>}
                            </>
                        )}
                        <Button type="submit" className="min-h-11 w-full" disabled={form.processing}>
                            {form.processing ? 'Memproses…' : isReset ? 'Simpan kata sandi' : 'Kirim tautan pemulihan'}
                        </Button>
                        <div className="flex flex-wrap justify-between gap-3">
                            <Link href="/login" className="card-p rounded text-sm underline focus-visible:outline-2 focus-visible:outline-offset-2">Kembali ke Login</Link>
                            {isReset && <Link href="/forgot-password" className="card-p rounded text-sm underline focus-visible:outline-2 focus-visible:outline-offset-2">Minta tautan baru</Link>}
                        </div>
                    </form>
                </section>
            </main>
        </>
    );
}
