<?php

namespace App\Console\Commands;

use App\Models\Event;
use App\Services\Tournament\KoniFestivalDummyService;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

class SeedPialaKoniFestivalDummyCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'perkemi:seed-koni-dummy
                            {--reset : Hapus seluruh data dummy festival (kontingen, atlet, teknik, dan petugas)}
                            {--fresh : Hapus seluruh data dummy terlebih dahulu lalu buat ulang secara lengkap}
                            {--event=piala-koni-surabaya-2026 : Slug atau UUID event target}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Buat atau reset data dummy 12 kontingen, atlet, teknik embu lengkap, dan perangkat pertandingan (Arbitrase, Wasit, Koorcourt, Panitera) untuk Piala KONI Surabaya 2026';

    /**
     * Execute the console command.
     */
    public function handle(KoniFestivalDummyService $service): int
    {
        $eventIdentifier = (string) $this->option('event');
        $event = Str::isUuid($eventIdentifier)
            ? Event::query()->where('id', $eventIdentifier)->first()
            : Event::query()->where('slug', $eventIdentifier)->first();

        if (! $event) {
            $this->error("Event dengan identifier '{$eventIdentifier}' tidak ditemukan. Pastikan seeder event telah dijalankan.");

            return self::FAILURE;
        }

        $this->info('=== SMART PERKEMI: Generator Dummy Data Festival Piala KONI 2026 ===');
        $this->line("Target Event: <comment>{$event->name}</comment> ({$event->slug})");
        $this->newLine();

        if ($this->option('reset')) {
            $this->warn('Menjalankan RESET seluruh data dummy festival...');
            $result = $service->resetAll($event);

            $this->info('Berhasil mereset seluruh data dummy festival:');
            $this->table(
                ['Komponen Data', 'Jumlah Dihapus'],
                [
                    ['Pertandingan / Partai (Matches)', $result['matches']],
                    ['Bagan / Undian (Drawings)', $result['drawings']],
                    ['Rincian Teknik Embu (EmbuTeamTechnique)', $result['embu_team_techniques']],
                    ['Entri Peserta Kategori (Entries)', $result['entries']],
                    ['Kenshi / Atlet Dummy', $result['athletes']],
                    ['Kontingen / Dojo Dummy', $result['contingents']],
                    ['Registrasi & Tagihan (Registrations)', $result['registrations']],
                    ['Official Kontingen (Manajer & Pelatih)', $result['contingent_officials']],
                    ['Dewan Arbitrase Dummy', $result['arbitrators']],
                    ['Wasit & Juri Dummy', $result['referees']],
                    ['Koordinator Lapangan Dummy', $result['field_coordinators']],
                    ['Panitera Meja Dummy', $result['clerks']],
                    ['Akun Login Petugas & Manajer', $result['staff_users']],
                ]
            );

            $this->info('Kondisi event kembali bersih (clean state).');

            return self::SUCCESS;
        }

        $isFresh = (bool) $this->option('fresh');
        if ($isFresh) {
            $this->warn('Opsi --fresh aktif: membersihkan data dummy lama terlebih dahulu...');
        } else {
            $this->line('Menyiapkan dan melengkapi data dummy festival...');
        }

        $result = $service->seedAll($event, $isFresh);

        $this->info('Data dummy Kejuaraan Shorinji Kempo Festival Piala KONI 2026 berhasil dibuat:');
        $this->newLine();

        $this->table(
            ['Komponen Data', 'Keterangan / Jumlah'],
            [
                ['Event', $result['event_name']],
                ['Total Kontingen / Dojo', "{$result['contingents']} Dojo Kota Surabaya"],
                ['Registrasi Kontingen (Status & Tagihan)', "{$result['registrations']} Registrasi Terverifikasi Lunas (Total Rp ".number_format($result['registration_amount'], 0, ',', '.').')'],
                ['Total Kenshi / Atlet', "{$result['athletes']} Atlet (Lengkap NIK, BPJS, Sekolah)"],
                ['Maks. Nomor per Atlet', "Maksimal {$result['max_categories_per_athlete']} Nomor Tanding per Atlet (Sesuai Aturan Event)"],
                ['Nomor Pertandingan Terisi', "{$result['categories_filled']} / 648 Nomor Tanding"],
                ['Total Entri Peserta', "{$result['entries']} Entri Tim & Randori"],
                ['Komposisi Teknik Embu (Waza)', "{$result['embu_team_techniques']} Teknik (4, 5, 6 Komposisi Lengkap)"],
                ['Dewan Arbitrase Resmi', "{$result['arbitrators']} Personil (Shihan M. Djamhuri, Bernard L., Bambang A.)"],
                ['Wasit & Juri Ditugaskan', "{$result['referees']} Personil (5 Wasit Court A + 5 Wasit Court B)"],
                ['Koordinator Lapangan', "{$result['field_coordinators']} Personil (Court A & Court B)"],
                ['Panitera Meja', "{$result['clerks']} Personil (Pencatat Nilai & Waktu Court A & B)"],
                ['Password Akun Dummy', "<comment>{$result['default_password']}</comment>"],
            ]
        );

        $this->newLine();
        $this->info('Daftar Akun Login Petugas Resmi (Arbitrase, Wasit, Koordinator, Panitera):');
        $this->table(
            ['Peran / Posisi', 'Nama Petugas', 'Email Login', 'Penugasan Court'],
            array_map(
                fn (array $acc): array => [
                    $acc['role'],
                    $acc['name'],
                    $acc['email'],
                    $acc['court'],
                ],
                $result['accounts']
            )
        );

        $this->newLine();
        $this->info('Daftar Akun Login Manajer Kontingen (12 Dojo):');
        $this->line('Format email: <comment>manager.koni01@example.test</comment> s/d <comment>manager.koni12@example.test</comment>');
        $this->line('Password semua akun dummy: <comment>password</comment>');
        $this->newLine();
        $this->line('Tips: Anda dapat mereset data ini kapan saja dengan perintah:');
        $this->line('<comment>php artisan perkemi:seed-koni-dummy --reset</comment>');
        $this->line('Atau reset dan buat ulang dari nol:');
        $this->line('<comment>php artisan perkemi:seed-koni-dummy --fresh</comment>');

        return self::SUCCESS;
    }
}
