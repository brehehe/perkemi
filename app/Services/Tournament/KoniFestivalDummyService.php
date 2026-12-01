<?php

namespace App\Services\Tournament;

use App\Enums\ContingentStatus;
use App\Enums\PaymentStatus;
use App\Enums\RefereeCourtRole;
use App\Enums\RegistrationStatus;
use App\Models\Arbitrator;
use App\Models\Athlete;
use App\Models\AthleteMatchCategoryEntry;
use App\Models\Clerk;
use App\Models\Contingent;
use App\Models\EmbuTeamTechnique;
use App\Models\Event;
use App\Models\EventCourtAssignment;
use App\Models\FieldCoordinator;
use App\Models\Official;
use App\Models\PaymentMethod;
use App\Models\Referee;
use App\Models\Registration;
use App\Models\Role;
use App\Models\Technique;
use App\Models\TournamentDrawing;
use App\Models\TournamentMatch;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class KoniFestivalDummyService
{
    public const DEFAULT_PASSWORD = 'password';

    /**
     * Official 12 Contingents / Dojos in Surabaya.
     *
     * @var list<array{name: string, city: string, email: string, manager: string, phone: string}>
     */
    public const CONTINGENTS = [
        ['name' => '[DUMMY KONI] Dojo Airlangga', 'city' => 'Kota Surabaya', 'email' => 'manager.koni01@example.test', 'manager' => 'Senpai Hendro Siswanto', 'phone' => '081234500001'],
        ['name' => '[DUMMY KONI] Dojo ITS Sukolilo', 'city' => 'Kota Surabaya', 'email' => 'manager.koni02@example.test', 'manager' => 'Senpai Dimas Pratama', 'phone' => '081234500002'],
        ['name' => '[DUMMY KONI] Dojo Unesa Ketintang', 'city' => 'Kota Surabaya', 'email' => 'manager.koni03@example.test', 'manager' => 'Senpai Rian Hidayat', 'phone' => '081234500003'],
        ['name' => '[DUMMY KONI] Dojo Kertajaya', 'city' => 'Kota Surabaya', 'email' => 'manager.koni04@example.test', 'manager' => 'Senpai Maya Kartika', 'phone' => '081234500004'],
        ['name' => '[DUMMY KONI] Dojo Gubeng', 'city' => 'Kota Surabaya', 'email' => 'manager.koni05@example.test', 'manager' => 'Senpai Aditya Nugraha', 'phone' => '081234500005'],
        ['name' => '[DUMMY KONI] Dojo Wonokromo', 'city' => 'Kota Surabaya', 'email' => 'manager.koni06@example.test', 'manager' => 'Senpai Fajar Ramadhan', 'phone' => '081234500006'],
        ['name' => '[DUMMY KONI] Dojo Rungkut', 'city' => 'Kota Surabaya', 'email' => 'manager.koni07@example.test', 'manager' => 'Senpai Dian Anggraini', 'phone' => '081234500007'],
        ['name' => '[DUMMY KONI] Dojo Tandes', 'city' => 'Kota Surabaya', 'email' => 'manager.koni08@example.test', 'manager' => 'Senpai Wahyu Triyono', 'phone' => '081234500008'],
        ['name' => '[DUMMY KONI] Dojo Sawahan', 'city' => 'Kota Surabaya', 'email' => 'manager.koni09@example.test', 'manager' => 'Senpai Aris Wibowo', 'phone' => '081234500009'],
        ['name' => '[DUMMY KONI] Dojo Tegalsari', 'city' => 'Kota Surabaya', 'email' => 'manager.koni10@example.test', 'manager' => 'Senpai Eko Prasetyo', 'phone' => '081234500010'],
        ['name' => '[DUMMY KONI] Dojo Kenjeran', 'city' => 'Kota Surabaya', 'email' => 'manager.koni11@example.test', 'manager' => 'Senpai Farhan Maulana', 'phone' => '081234500011'],
        ['name' => '[DUMMY KONI] Dojo Tambaksari', 'city' => 'Kota Surabaya', 'email' => 'manager.koni12@example.test', 'manager' => 'Senpai Rizky Ananda', 'phone' => '081234500012'],
    ];

    /**
     * Standard Shorinji Kempo Waza Curriculum for Embu.
     *
     * @var array{tandoku: list<array{name: string, desc: string}>, pasangan_goho: list<array{name: string, desc: string}>, pasangan_juho: list<array{name: string, desc: string}>}
     */
    public const WAZA_CURRICULUM = [
        'tandoku' => [
            ['name' => 'Tenchi ken dai ikkei', 'desc' => 'Rangkaian pukulan dan tangkisan dasar arah langit dan bumi ke-1'],
            ['name' => 'Tenchi ken dai nikei', 'desc' => 'Rangkaian pukulan dan tangkisan arah langit dan bumi ke-2'],
            ['name' => 'Tenchi ken dai sankei', 'desc' => 'Rangkaian pukulan ganda dan tangkisan ke-3'],
            ['name' => 'Tenchi ken dai yonkei', 'desc' => 'Rangkaian pukulan kombinasi dan tendangan ke-4'],
            ['name' => 'Tenchi ken dai gokei', 'desc' => 'Rangkaian pukulan dan tangkisan tingkat menengah ke-5'],
            ['name' => 'Tenchi ken dai rokkei', 'desc' => 'Rangkaian teknik kombinasi lanjutan ke-6'],
            ['name' => 'Giwa ken dai ikkei', 'desc' => 'Rangkaian jurus kebenaran dan keselarasan ke-1'],
            ['name' => 'Giwa ken dai nikei', 'desc' => 'Rangkaian jurus kebenaran dan keselarasan ke-2'],
            ['name' => 'Ryuo ken dai ikkei', 'desc' => 'Bentuk solo kote nuki dan pelepasan dasar'],
            ['name' => 'Ryu no kata', 'desc' => 'Bentuk solo gyaku gote maeyubi gatame & uragatame'],
            ['name' => 'Byakuren ken dai ikkei', 'desc' => 'Rangkaian teratai putih jurus serangan kombinasi'],
        ],
        'pasangan_goho' => [
            ['name' => 'Dan zuki (ren han ko)', 'desc' => 'Serangan beruntun chudan dan jodan dengan serangan balik'],
            ['name' => 'Harai uke dan zuki', 'desc' => 'Tangkisan sapuan bawah dilanjutkan pukulan ganda'],
            ['name' => 'Uchi uke dan zuki', 'desc' => 'Tangkisan dalam dilanjutkan pukulan kombinasi'],
            ['name' => 'Kusa geri', 'desc' => 'Tendangan sapuan bawah mengincar kuda-kuda lawan'],
            ['name' => 'Mawashi geri', 'desc' => 'Tendangan melingkar chudan dan jodan'],
            ['name' => 'Tenshin geri', 'desc' => 'Elakan memutar dilanjutkan tendangan balik'],
            ['name' => 'Furiko zuki', 'desc' => 'Pukulan pendulum cepat dengan peralihan berat badan'],
            ['name' => 'Chudan zuki gedan geri', 'desc' => 'Kombinasi pukulan tengah dan tendangan bawah'],
        ],
        'pasangan_juho' => [
            ['name' => 'Kote nuki', 'desc' => 'Pelepasan pegangan pergelangan tangan searah'],
            ['name' => 'Ryote yori kote nuki', 'desc' => 'Pelepasan pegangan dua tangan sekaligus'],
            ['name' => 'Gyaku gote maeyubi gatame', 'desc' => 'Kuncian pergelangan terbalik dengan kuncian jari depan'],
            ['name' => 'Gyaku gote uragaeshinage uragatame', 'desc' => 'Bantingan putar kuncian pergelangan dengan kuncian lantai'],
            ['name' => 'Maki gote', 'desc' => 'Kuncian melingkar pergelangan tangan'],
            ['name' => 'Ude juji gatame', 'desc' => 'Kuncian lengan silang'],
            ['name' => 'Okuri gote', 'desc' => 'Kuncian mengantar pergelangan tangan berputar'],
            ['name' => 'Hiki otoshi', 'desc' => 'Tarikan jatuhan bawah dengan memanfaatkan tenaga lawan'],
            ['name' => 'Johaku dori', 'desc' => 'Pelepasan pegangan lengan atas dan kuncian balik'],
        ],
    ];

    /**
     * Seed or update dummy contingents, athletes, entries, techniques, and officials.
     *
     * @return array<string, mixed>
     */
    public function seedAll(Event $event, bool $fresh = false): array
    {
        return DB::transaction(function () use ($event, $fresh): array {
            $event = Event::query()->lockForUpdate()->findOrFail($event->id);

            if ($fresh) {
                $this->resetAll($event);
            }

            // 1. Ensure Waza Curriculum in Database
            $techniques = $this->ensureWazaCurriculum();

            // 2. Ensure / Create 12 Contingents
            $contingents = $this->ensureContingents($event);

            // 3. Ensure Athletes and Entries across all 648 Categories
            $entriesResult = $this->ensureAthletesAndEntries($event, $contingents);

            // 4. Ensure Embu Team Techniques (4, 5, 6 Komposisi)
            $techniquesResult = $this->ensureEmbuTeamTechniques($event, $contingents, $techniques);

            // 5. Ensure Officials (Arbitrase, Wasit, Koorcourt, Panitera)
            $officialsResult = $this->ensureOfficials($event);

            // 6. Ensure Contingent Registrations (Invoice, Verification Code, Paid Status, Contingent Officials)
            $registrationsResult = $this->ensureRegistrations($event, $contingents);

            return [
                'event_name' => $event->name,
                'contingents' => $contingents->count(),
                'athletes' => $entriesResult['athletes_count'],
                'entries' => $entriesResult['entries_count'],
                'categories_filled' => $entriesResult['categories_filled'],
                'max_categories_per_athlete' => (int) ($event->max_match_categories_per_athlete ?: 3),
                'embu_team_techniques' => $techniquesResult['techniques_count'],
                'registrations' => $registrationsResult['registrations'],
                'registration_amount' => $registrationsResult['total_amount'],
                'arbitrators' => $officialsResult['arbitrators'],
                'referees' => $officialsResult['referees'],
                'field_coordinators' => $officialsResult['field_coordinators'],
                'clerks' => $officialsResult['clerks'],
                'staff_users' => $officialsResult['users'],
                'accounts' => $officialsResult['accounts'],
                'default_password' => self::DEFAULT_PASSWORD,
            ];
        });
    }

    /**
     * Completely remove all dummy data generated for this event.
     *
     * @return array<string, int>
     */
    public function resetAll(Event $event): array
    {
        return DB::transaction(function () use ($event): array {
            $event = Event::query()->lockForUpdate()->findOrFail($event->id);

            // 0. Delete registrations
            $registrationsCount = Registration::query()->where('event_id', $event->id)->forceDelete();

            // 1. Delete drawings & matches
            $matchesCount = TournamentMatch::query()->where('event_id', $event->id)->delete();
            $drawingsCount = TournamentDrawing::query()->where('event_id', $event->id)->delete();

            // 2. Delete Embu team techniques
            $techniquesCount = EmbuTeamTechnique::query()->where('event_id', $event->id)->delete();

            // 3. Delete athlete entries
            $entriesCount = AthleteMatchCategoryEntry::query()->where('event_id', $event->id)->delete();

            // 4. Find dummy contingents
            $dummyContingents = Contingent::withTrashed()
                ->where('event_id', $event->id)
                ->where(function ($q): void {
                    $q->where('name', 'like', '[DUMMY KONI]%')
                        ->orWhere('email', 'like', 'manager.koni%@example.test');
                })
                ->get();

            $contingentIds = $dummyContingents->pluck('id')->all();
            $managerUserIds = $dummyContingents->pluck('user_id')->filter()->all();

            // 5. Delete contingent officials
            $contingentOfficialsCount = Official::query()->whereIn('contingent_id', $contingentIds)->forceDelete();

            // 6. Delete athletes
            $athletesCount = Athlete::withTrashed()
                ->whereIn('contingent_id', $contingentIds)
                ->forceDelete();

            // 7. Delete contingents and managers
            $dummyContingents->each->forceDelete();
            User::query()->whereIn('id', $managerUserIds)->forceDelete();
            User::query()->where('email', 'like', 'manager.koni%@example.test')->forceDelete();
            User::query()->where('email', 'like', 'pelatih.koni%@example.test')->forceDelete();

            // 8. Reset Officials
            $officialsReset = $this->resetOfficials($event);

            return [
                'matches' => $matchesCount,
                'drawings' => $drawingsCount,
                'embu_team_techniques' => $techniquesCount,
                'entries' => $entriesCount,
                'athletes' => $athletesCount,
                'contingents' => count($contingentIds),
                'registrations' => $registrationsCount,
                'contingent_officials' => $contingentOfficialsCount,
                'arbitrators' => $officialsReset['arbitrators'],
                'referees' => $officialsReset['referees'],
                'field_coordinators' => $officialsReset['field_coordinators'],
                'clerks' => $officialsReset['clerks'],
                'staff_users' => $officialsReset['users'],
            ];
        });
    }

    /**
     * Ensure Waza Curriculum records exist in the database.
     *
     * @return array{tandoku: list<Technique>, pasangan: list<Technique>}
     */
    public function ensureWazaCurriculum(): array
    {
        $tandokuList = [];
        foreach (self::WAZA_CURRICULUM['tandoku'] as $idx => $item) {
            $t = Technique::withTrashed()->firstOrNew(['name' => $item['name']]);
            $t->fill([
                'category' => 'Tandoku',
                'description' => $item['desc'],
                'order' => $idx + 1,
                'is_active' => true,
                'deleted_at' => null,
            ]);
            $t->save();
            $tandokuList[] = $t;
        }

        $pasanganList = [];
        foreach (['pasangan_goho' => 'Goho', 'pasangan_juho' => 'Juho'] as $groupKey => $categoryName) {
            foreach (self::WAZA_CURRICULUM[$groupKey] as $idx => $item) {
                $t = Technique::withTrashed()->firstOrNew(['name' => $item['name']]);
                $t->fill([
                    'category' => $categoryName,
                    'description' => $item['desc'],
                    'order' => $idx + 1,
                    'is_active' => true,
                    'deleted_at' => null,
                ]);
                $t->save();
                $pasanganList[] = $t;
            }
        }

        return [
            'tandoku' => $tandokuList,
            'pasangan' => $pasanganList,
        ];
    }

    /**
     * Ensure 12 Contingents with verified status and manager accounts.
     *
     * @return Collection<int, Contingent>
     */
    public function ensureContingents(Event $event): Collection
    {
        $role = Role::findOrCreate('kontingen', 'web');
        $contingents = collect();

        foreach (self::CONTINGENTS as $idx => $cfg) {
            $user = User::withTrashed()->firstOrNew(['email' => $cfg['email']]);
            $user->fill([
                'name' => $cfg['manager'],
                'password' => Hash::make(self::DEFAULT_PASSWORD),
                'deleted_at' => null,
            ]);
            $user->save();
            $user->syncRoles([$role]);

            $contingent = Contingent::withTrashed()->firstOrNew([
                'event_id' => $event->id,
                'name' => $cfg['name'],
            ]);
            $contingent->fill([
                'user_id' => $user->id,
                'city' => $cfg['city'],
                'manager_name' => $cfg['manager'],
                'phone' => $cfg['phone'],
                'email' => $cfg['email'],
                'address' => "Dojo Shorinji Kempo PERKEMI {$cfg['city']} - Wilayah ".($idx + 1),
                'status' => ContingentStatus::Verified,
                'deleted_at' => null,
            ]);
            $contingent->save();
            $contingents->push($contingent);
        }

        return $contingents;
    }

    /**
     * Ensure Athletes and Entries across all 648 match categories.
     * Enforces that 1 athlete participates in AT MOST $maxCategoriesPerAthlete (default 3) categories.
     *
     * @param  Collection<int, Contingent>  $contingents
     * @return array{athletes_count: int, entries_count: int, categories_filled: int}
     */
    public function ensureAthletesAndEntries(Event $event, Collection $contingents): array
    {
        $categories = $event->matchCategories()
            ->with('ageCategory')
            ->where('is_active', true)
            ->orderBy('order')
            ->orderBy('id')
            ->get();

        $ageCategories = $event->ageCategories()->get()->keyBy('id');
        $maxCategoriesPerAthlete = (int) ($event->max_match_categories_per_athlete ?: 3);

        // Check if entries already exist
        $existingEntriesCount = AthleteMatchCategoryEntry::query()
            ->where('event_id', $event->id)
            ->count();

        if ($existingEntriesCount >= ($categories->count() * $contingents->count())) {
            $athleteCount = Athlete::whereHas('contingent', fn ($q) => $q->where('event_id', $event->id))->count();

            return [
                'athletes_count' => $athleteCount,
                'entries_count' => $existingEntriesCount,
                'categories_filled' => $categories->count(),
            ];
        }

        // Group categories by age_category_id
        $categoriesByAge = $categories->groupBy('age_category_id');

        $firstNamesPa = ['Bagas', 'Rian', 'Dimas', 'Aditya', 'Fajar', 'Wahyu', 'Aris', 'Eko', 'Farhan', 'Rizky', 'Bima', 'Gilang', 'Ilham', 'Reza', 'Surya', 'Taufik', 'Alif', 'Dafi', 'Randi', 'Yoga', 'Galih', 'Bayu', 'Arya', 'Fandi', 'Zaki', 'Danu', 'Aldi', 'Irfan', 'Iqbal', 'Sandi', 'Hafizh', 'Tegar', 'Satria', 'Raditya', 'Farid', 'Naufal', 'Doni', 'Reno', 'Faris'];
        $firstNamesPi = ['Siti', 'Maya', 'Dian', 'Putri', 'Ayu', 'Nabila', 'Rina', 'Dewi', 'Fitri', 'Intan', 'Lestari', 'Tari', 'Sari', 'Wulan', 'Megawati', 'Anisa', 'Alya', 'Salma', 'Zahra', 'Tiara', 'Citra', 'Kirana', 'Nadya', 'Amalia', 'Safira', 'Kusuma', 'Aulia', 'Rahma', 'Bella', 'Syifa', 'Indah', 'Widya', 'Ratna', 'Desi', 'Melati', 'Cahya', 'Karin', 'Gita', 'Sherly'];
        $lastNames = ['Kusuma', 'Pratama', 'Hidayat', 'Kartika', 'Nugraha', 'Ramadhan', 'Anggraini', 'Triyono', 'Wibowo', 'Prasetyo', 'Maulana', 'Ananda', 'Saputra', 'Wijaya', 'Santoso', 'Utomo', 'Siregar', 'Setiawan', 'Firmansyah', 'Kurniawan'];

        $now = now()->toDateTimeString();
        $athleteCounter = 1;

        $athleteInsertBatch = [];
        $entriesInsertBatch = [];

        foreach ($contingents as $cIdx => $contingent) {
            foreach ($ageCategories as $ageCatId => $ageCat) {
                $ageMatchCats = $categoriesByAge->get($ageCatId, collect());
                if ($ageMatchCats->isEmpty()) {
                    continue;
                }

                // 1. Calculate slots needed for this age group
                $paSlotsNeeded = 0;
                $piSlotsNeeded = 0;

                foreach ($ageMatchCats as $category) {
                    $maxAthletes = (int) $category->max_athletes_per_team;
                    $catGender = $category->gender;
                    $isRandori = $category->type === 'randori';

                    if ($isRandori || $maxAthletes === 1) {
                        if ($catGender === 'female') {
                            $piSlotsNeeded += 1;
                        } else {
                            $paSlotsNeeded += 1;
                        }
                    } elseif ($maxAthletes === 2) {
                        if ($catGender === 'male') {
                            $paSlotsNeeded += 2;
                        } elseif ($catGender === 'female') {
                            $piSlotsNeeded += 2;
                        } else {
                            $paSlotsNeeded += 1;
                            $piSlotsNeeded += 1;
                        }
                    } elseif ($maxAthletes >= 4) {
                        if ($catGender === 'male') {
                            $paSlotsNeeded += 4;
                        } elseif ($catGender === 'female') {
                            $piSlotsNeeded += 4;
                        } else {
                            $paSlotsNeeded += 2;
                            $piSlotsNeeded += 2;
                        }
                    }
                }

                // 2. Determine number of athletes needed so that NO athlete exceeds $maxCategoriesPerAthlete (3)
                $numPaAthletes = $paSlotsNeeded > 0 ? max((int) ceil($paSlotsNeeded / $maxCategoriesPerAthlete) + 2, 4) : 0;
                $numPiAthletes = $piSlotsNeeded > 0 ? max((int) ceil($piSlotsNeeded / $maxCategoriesPerAthlete) + 2, 4) : 0;

                // 3. Create male & female athlete pool for this age group
                $poolPa = [];
                $poolPi = [];

                $configs = [];
                if ($numPaAthletes > 0) {
                    $configs['male'] = [$numPaAthletes, $firstNamesPa];
                }
                if ($numPiAthletes > 0) {
                    $configs['female'] = [$numPiAthletes, $firstNamesPi];
                }

                foreach ($configs as $gender => [$count, $nameList]) {
                    for ($aIdx = 0; $aIdx < $count; $aIdx++) {
                        $athleteId = (string) Str::uuid();
                        $kyuNumber = ($aIdx % 8) + 1;
                        $kyuLabel = "Kyu {$kyuNumber}";

                        $birthYear = match ((int) $ageCat->order) {
                            1 => 2019,
                            2 => 2015,
                            3 => 2012,
                            4 => 2010,
                            5 => 2000,
                            6 => 2016,
                            default => 2011,
                        };
                        $birthDate = "{$birthYear}-".str_pad((string) (($aIdx % 12) + 1), 2, '0', STR_PAD_LEFT).'-15';
                        $baseWeight = match ((int) $ageCat->order) {
                            1 => 28.0,
                            2 => 38.0,
                            3 => 48.0,
                            4 => 55.0,
                            5 => 65.0,
                            6 => 35.0,
                            default => 52.0,
                        } + ($aIdx % 5);

                        $fn = $nameList[($cIdx * 3 + $aIdx) % count($nameList)];
                        $ln = $lastNames[($cIdx * 2 + $aIdx) % count($lastNames)];
                        $athleteName = "{$fn} {$ln}";

                        $serial = str_pad((string) $athleteCounter, 5, '0', STR_PAD_LEFT);
                        $athleteCounter++;

                        $athleteInsertBatch[] = [
                            'id' => $athleteId,
                            'contingent_id' => $contingent->id,
                            'event_age_category_id' => $ageCat->id,
                            'name' => $athleteName,
                            'gender' => $gender,
                            'kyu_dan' => $kyuLabel,
                            'weight' => $baseWeight,
                            'height' => 140 + ($aIdx % 30),
                            'birth_date' => $birthDate,
                            'birth_place' => 'Surabaya',
                            'blood_type' => ['A', 'B', 'AB', 'O'][$aIdx % 4],
                            'nik' => sprintf('3578%02d%02d%04d', ($cIdx % 90) + 1, $ageCat->order, ($aIdx % 9000) + 1),
                            'kenshi_number' => "KONI-2026-{$serial}",
                            'home_address' => "Jl. Kenshi Surabaya No. {$serial}",
                            'dojo_name' => str_replace('[DUMMY KONI] ', '', $contingent->name),
                            'bpjs_number' => "BPJS-KONI-{$serial}",
                            'bpjs_status' => 'active',
                            'school_name' => "Sekolah {$contingent->city}",
                            'school_level' => $ageCat->order <= 2 ? 'SD' : ($ageCat->order <= 4 ? 'SMP' : 'SMA'),
                            'school_entry_year' => 2024,
                            'school_grade' => 2,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ];

                        $item = ['id' => $athleteId, 'assigned' => []];
                        if ($gender === 'male') {
                            $poolPa[] = $item;
                        } else {
                            $poolPi[] = $item;
                        }
                    }
                }

                // 4. Assign athletes to each match category in this age group
                foreach ($ageMatchCats as $category) {
                    $maxAthletes = (int) $category->max_athletes_per_team;
                    $catGender = $category->gender;
                    $isRandori = $category->type === 'randori';

                    $needPa = 0;
                    $needPi = 0;

                    if ($isRandori || $maxAthletes === 1) {
                        if ($catGender === 'female') {
                            $needPi = 1;
                        } else {
                            $needPa = 1;
                        }
                    } elseif ($maxAthletes === 2) {
                        if ($catGender === 'male') {
                            $needPa = 2;
                        } elseif ($catGender === 'female') {
                            $needPi = 2;
                        } else {
                            $needPa = 1;
                            $needPi = 1;
                        }
                    } elseif ($maxAthletes >= 4) {
                        if ($catGender === 'male') {
                            $needPa = 4;
                        } elseif ($catGender === 'female') {
                            $needPi = 4;
                        } else {
                            $needPa = 2;
                            $needPi = 2;
                        }
                    }

                    $selectedAthletes = [];

                    if ($needPa > 0 && ! empty($poolPa)) {
                        usort($poolPa, fn ($a, $b) => count($a['assigned']) <=> count($b['assigned']));
                        $pickedPa = [];
                        foreach ($poolPa as &$ath) {
                            if (count($ath['assigned']) < $maxCategoriesPerAthlete && ! in_array($category->id, $ath['assigned'], true)) {
                                $pickedPa[] = &$ath;
                                if (count($pickedPa) === $needPa) {
                                    break;
                                }
                            }
                        }
                        unset($ath);

                        // Fallback if needed
                        if (count($pickedPa) < $needPa) {
                            foreach ($poolPa as &$ath) {
                                if (! in_array($category->id, $ath['assigned'], true)) {
                                    $pickedPa[] = &$ath;
                                    if (count($pickedPa) === $needPa) {
                                        break;
                                    }
                                }
                            }
                            unset($ath);
                        }

                        foreach ($pickedPa as &$ath) {
                            $ath['assigned'][] = $category->id;
                            $selectedAthletes[] = $ath['id'];
                        }
                        unset($ath);
                    }

                    if ($needPi > 0 && ! empty($poolPi)) {
                        usort($poolPi, fn ($a, $b) => count($a['assigned']) <=> count($b['assigned']));
                        $pickedPi = [];
                        foreach ($poolPi as &$ath) {
                            if (count($ath['assigned']) < $maxCategoriesPerAthlete && ! in_array($category->id, $ath['assigned'], true)) {
                                $pickedPi[] = &$ath;
                                if (count($pickedPi) === $needPi) {
                                    break;
                                }
                            }
                        }
                        unset($ath);

                        // Fallback if needed
                        if (count($pickedPi) < $needPi) {
                            foreach ($poolPi as &$ath) {
                                if (! in_array($category->id, $ath['assigned'], true)) {
                                    $pickedPi[] = &$ath;
                                    if (count($pickedPi) === $needPi) {
                                        break;
                                    }
                                }
                            }
                            unset($ath);
                        }

                        foreach ($pickedPi as &$ath) {
                            $ath['assigned'][] = $category->id;
                            $selectedAthletes[] = $ath['id'];
                        }
                        unset($ath);
                    }

                    foreach ($selectedAthletes as $athId) {
                        $entriesInsertBatch[] = [
                            'id' => (string) Str::uuid(),
                            'event_id' => $event->id,
                            'athlete_id' => $athId,
                            'event_match_category_id' => $category->id,
                            'team_number' => 1,
                            'competition_status' => 'ready',
                            'weigh_in_status' => 'passed',
                            'age_group_promotion' => false,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ];
                    }
                }
            }
        }

        // Bulk insert athletes in chunks of 500
        foreach (array_chunk($athleteInsertBatch, 500) as $chunk) {
            Athlete::insert($chunk);
        }

        // Bulk insert entries in chunks of 1000
        foreach (array_chunk($entriesInsertBatch, 1000) as $chunk) {
            AthleteMatchCategoryEntry::insert($chunk);
        }

        return [
            'athletes_count' => count($athleteInsertBatch),
            'entries_count' => count($entriesInsertBatch),
            'categories_filled' => $categories->count(),
        ];
    }

    /**
     * Ensure Embu Team Techniques are populated for all 606 Embu categories and 12 contingents.
     *
     * @param  Collection<int, Contingent>  $contingents
     * @param  array{tandoku: list<Technique>, pasangan: list<Technique>}  $techniques
     * @return array{techniques_count: int}
     */
    public function ensureEmbuTeamTechniques(Event $event, Collection $contingents, array $techniques): array
    {
        // Check if techniques already populated
        $existingCount = EmbuTeamTechnique::query()->where('event_id', $event->id)->count();
        if ($existingCount > 0) {
            return ['techniques_count' => $existingCount];
        }

        $embuCategories = $event->matchCategories()
            ->where('type', 'embu')
            ->where('is_active', true)
            ->get();

        $tandokuList = $techniques['tandoku'];
        $pasanganList = $techniques['pasangan'];
        $combinedList = array_merge($tandokuList, $pasanganList);

        $techniquesInsertBatch = [];
        $now = now()->toDateTimeString();

        foreach ($embuCategories as $catIdx => $category) {
            $compCount = $category->getEffectiveEmbuCompositionCount(); // 4, 5, or 6
            $catLower = Str::lower($category->name);
            $isTandoku = Str::contains($catLower, ['tandoku', 'tunggal']);

            $palette = $isTandoku ? $tandokuList : $pasanganList;
            if (empty($palette)) {
                $palette = $combinedList;
            }

            foreach ($contingents as $cIdx => $contingent) {
                for ($ord = 1; $ord <= $compCount; $ord++) {
                    $techIdx = ($catIdx + $cIdx * 2 + ($ord - 1)) % count($palette);
                    $tech = $palette[$techIdx];

                    $techniquesInsertBatch[] = [
                        'id' => (string) Str::uuid(),
                        'event_id' => $event->id,
                        'contingent_id' => $contingent->id,
                        'event_match_category_id' => $category->id,
                        'team_number' => 1,
                        'technique_id' => $tech->id,
                        'order' => $ord,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }
            }
        }

        // Bulk insert in chunks of 1000
        foreach (array_chunk($techniquesInsertBatch, 1000) as $chunk) {
            EmbuTeamTechnique::insert($chunk);
        }

        return ['techniques_count' => count($techniquesInsertBatch)];
    }

    /**
     * Ensure Officials: Dewan Arbitrase, Wasit (Court A & B), Koordinator Lapangan, and Panitera.
     *
     * @return array{arbitrators: int, referees: int, field_coordinators: int, clerks: int, users: int, accounts: list<array<string, string>>}
     */
    public function ensureOfficials(Event $event): array
    {
        $roles = [
            'Arbitrase' => Role::findOrCreate('Arbitrase', 'web'),
            'Pertandingan' => Role::findOrCreate('Pertandingan', 'web'),
            'Wasit' => Role::findOrCreate('Wasit', 'web'),
            'Panitera' => Role::findOrCreate('Panitera', 'web'),
            'Koordinator Lapangan' => Role::findOrCreate('Koordinator Lapangan', 'web'),
        ];

        $courts = $event->courts()->where('is_active', true)->orderBy('order')->get();
        if ($courts->isEmpty()) {
            return ['arbitrators' => 0, 'referees' => 0, 'field_coordinators' => 0, 'clerks' => 0, 'users' => 0, 'accounts' => []];
        }

        $courtA = $courts->first();
        $courtB = $courts->count() > 1 ? $courts->get(1) : $courtA;

        $accounts = [];

        // 1. Dewan Arbitrase (3 Personil)
        $arbitratorData = [
            ['name' => 'Shihan M. Djamhuri Djauhari, V DAN', 'email' => 'arbitrase1.koni@example.test', 'nik' => 'KONI-ARB-001', 'dan' => 'V DAN Daikenshi', 'role' => 'Ketua Dewan Arbitrase'],
            ['name' => 'Sensei Bernard Laisina, V DAN', 'email' => 'arbitrase2.koni@example.test', 'nik' => 'KONI-ARB-002', 'dan' => 'V DAN Daikenshi', 'role' => 'Anggota Dewan Arbitrase'],
            ['name' => 'Sensei Bambang Andjar Supeno, IV DAN', 'email' => 'arbitrase3.koni@example.test', 'nik' => 'KONI-ARB-003', 'dan' => 'IV DAN Daikenshi', 'role' => 'Anggota Dewan Arbitrase'],
        ];

        $arbitratorCount = 0;
        foreach ($arbitratorData as $item) {
            $user = User::withTrashed()->firstOrNew(['email' => $item['email']]);
            $user->fill([
                'name' => $item['name'],
                'password' => Hash::make(self::DEFAULT_PASSWORD),
                'deleted_at' => null,
            ]);
            $user->save();
            $user->syncRoles([$roles['Arbitrase'], $roles['Pertandingan']]);

            $arb = Arbitrator::withTrashed()
                ->where('license_number', $item['nik'])
                ->orWhere('email', $item['email'])
                ->first() ?? new Arbitrator;
            $arb->fill([
                'user_id' => $user->id,
                'name' => $item['name'],
                'gender' => 'male',
                'dan_grade' => $item['dan'],
                'license_number' => $item['nik'],
                'certification_level' => 'Dewan Arbitrase Resmi',
                'region' => 'Jawa Timur',
                'phone' => '0811333000'.($arbitratorCount + 1),
                'is_active' => true,
                'notes' => '[DUMMY_KONI_STAFF]',
                'deleted_at' => null,
            ]);
            $arb->save();

            $event->arbitrators()->syncWithoutDetaching([
                $arb->id => ['role' => $item['role']],
            ]);

            $event->users()->syncWithoutDetaching([
                $user->id => ['access_role' => Event::AccessRoleStaff],
            ]);

            $accounts[] = ['role' => 'Dewan Arbitrase', 'name' => $item['name'], 'email' => $item['email'], 'court' => 'Ruang Arbitrase'];
            $arbitratorCount++;
        }

        // 2. Koordinator Lapangan (2 Personil)
        $coordData = [
            ['name' => 'Sensei Wawan Setyawan, V DAN', 'email' => 'koor.koni.courtA@example.test', 'coord_no' => 'KONI-KOR-01', 'court' => $courtA],
            ['name' => 'Sensei dr. Ibnu Widagdo, V DAN', 'email' => 'koor.koni.courtB@example.test', 'coord_no' => 'KONI-KOR-02', 'court' => $courtB],
        ];

        $coordCount = 0;
        foreach ($coordData as $item) {
            $user = User::withTrashed()->firstOrNew(['email' => $item['email']]);
            $user->fill([
                'name' => $item['name'],
                'password' => Hash::make(self::DEFAULT_PASSWORD),
                'deleted_at' => null,
            ]);
            $user->save();
            $user->syncRoles([$roles['Koordinator Lapangan']]);

            $coord = FieldCoordinator::withTrashed()
                ->where('coordinator_number', $item['coord_no'])
                ->orWhere('email', $item['email'])
                ->first() ?? new FieldCoordinator;
            $coord->fill([
                'user_id' => $user->id,
                'name' => $item['name'],
                'coordinator_number' => $item['coord_no'],
                'gender' => 'male',
                'dan_grade' => 'V DAN Daikenshi',
                'certification_level' => 'Koordinator Pertandingan Nasional',
                'region' => 'Jawa Timur',
                'phone' => '0811444000'.($coordCount + 1),
                'is_active' => true,
                'notes' => '[DUMMY_KONI_STAFF]',
                'deleted_at' => null,
            ]);
            $coord->save();

            $event->fieldCoordinators()->syncWithoutDetaching([
                $coord->id => ['assignment_area' => 'court'],
            ]);

            EventCourtAssignment::updateOrCreate(
                ['event_court_id' => $item['court']->id, 'staff_type' => 'field_coordinator', 'staff_id' => $coord->id],
                ['role' => 'koordinator']
            );

            $accounts[] = ['role' => 'Koordinator Lapangan', 'name' => $item['name'], 'email' => $item['email'], 'court' => $item['court']->name];
            $coordCount++;
        }

        // 3. Wasit & Juri (10 Personil: 5 per Court)
        $refereeData = [
            // Court A
            ['name' => 'Sensei Ir. H. Sugeng, IV DAN', 'email' => 'wasit.koni1@example.test', 'dan' => 'IV DAN', 'court' => $courtA, 'role' => RefereeCourtRole::Chief],
            ['name' => 'Sensei Ahmad Fauzi, III DAN', 'email' => 'wasit.koni2@example.test', 'dan' => 'III DAN', 'court' => $courtA, 'role' => RefereeCourtRole::RegionalOne],
            ['name' => 'Sensei Budi Prasetyo, III DAN', 'email' => 'wasit.koni3@example.test', 'dan' => 'III DAN', 'court' => $courtA, 'role' => RefereeCourtRole::RegionalTwo],
            ['name' => 'Sensei Siti Rahmawati, III DAN', 'email' => 'wasit.koni4@example.test', 'dan' => 'III DAN', 'court' => $courtA, 'role' => RefereeCourtRole::AssistantOne],
            ['name' => 'Sensei Hendra Wijaya, III DAN', 'email' => 'wasit.koni5@example.test', 'dan' => 'III DAN', 'court' => $courtA, 'role' => RefereeCourtRole::AssistantTwo],
            // Court B
            ['name' => 'Sensei Drs. Bambang Suryono, IV DAN', 'email' => 'wasit.koni6@example.test', 'dan' => 'IV DAN', 'court' => $courtB, 'role' => RefereeCourtRole::Chief],
            ['name' => 'Sensei Rahmat Hidayat, III DAN', 'email' => 'wasit.koni7@example.test', 'dan' => 'III DAN', 'court' => $courtB, 'role' => RefereeCourtRole::RegionalOne],
            ['name' => 'Sensei Dwi Lestari, III DAN', 'email' => 'wasit.koni8@example.test', 'dan' => 'III DAN', 'court' => $courtB, 'role' => RefereeCourtRole::RegionalTwo],
            ['name' => 'Sensei Agus Setiawan, III DAN', 'email' => 'wasit.koni9@example.test', 'dan' => 'III DAN', 'court' => $courtB, 'role' => RefereeCourtRole::AssistantOne],
            ['name' => 'Sensei Tri Wahyuni, III DAN', 'email' => 'wasit.koni10@example.test', 'dan' => 'III DAN', 'court' => $courtB, 'role' => RefereeCourtRole::AssistantTwo],
        ];

        $refereeCount = 0;
        foreach ($refereeData as $idx => $item) {
            $user = User::withTrashed()->firstOrNew(['email' => $item['email']]);
            $user->fill([
                'name' => $item['name'],
                'password' => Hash::make(self::DEFAULT_PASSWORD),
                'deleted_at' => null,
            ]);
            $user->save();
            $user->syncRoles([$roles['Wasit']]);

            $licenseNo = sprintf('KONI-WST-%03d', $idx + 1);
            $ref = Referee::withTrashed()
                ->where('license_number', $licenseNo)
                ->orWhere('email', $item['email'])
                ->first() ?? new Referee;
            $ref->fill([
                'user_id' => $user->id,
                'name' => $item['name'],
                'gender' => $idx % 3 === 0 ? 'female' : 'male',
                'dan_grade' => $item['dan'],
                'license_number' => $licenseNo,
                'certification_level' => $item['role'] === RefereeCourtRole::Chief ? 'Wasit Nasional A' : 'Wasit Nasional B',
                'region' => 'Jawa Timur',
                'phone' => '0811555000'.($idx + 1),
                'is_active' => true,
                'notes' => '[DUMMY_KONI_STAFF]',
                'deleted_at' => null,
            ]);
            $ref->save();

            $event->referees()->syncWithoutDetaching([
                $ref->id => ['role' => $item['role']->value],
            ]);

            EventCourtAssignment::updateOrCreate(
                ['event_court_id' => $item['court']->id, 'staff_type' => 'referee', 'staff_id' => $ref->id],
                ['role' => $item['role']->value]
            );

            $accounts[] = ['role' => 'Wasit ('.$item['role']->label().')', 'name' => $item['name'], 'email' => $item['email'], 'court' => $item['court']->name];
            $refereeCount++;
        }

        // 4. Panitera Meja (4 Personil: Scorer & Timekeeper)
        $clerkData = [
            ['name' => 'Panitera Pencatat Nilai Court A', 'email' => 'panitera.koni.a1@example.test', 'emp_no' => 'KONI-PNT-A1', 'role' => 'scorer', 'court' => $courtA],
            ['name' => 'Panitera Pencatat Waktu Court A', 'email' => 'panitera.koni.a2@example.test', 'emp_no' => 'KONI-PNT-A2', 'role' => 'timekeeper', 'court' => $courtA],
            ['name' => 'Panitera Pencatat Nilai Court B', 'email' => 'panitera.koni.b1@example.test', 'emp_no' => 'KONI-PNT-B1', 'role' => 'scorer', 'court' => $courtB],
            ['name' => 'Panitera Pencatat Waktu Court B', 'email' => 'panitera.koni.b2@example.test', 'emp_no' => 'KONI-PNT-B2', 'role' => 'timekeeper', 'court' => $courtB],
        ];

        $clerkCount = 0;
        foreach ($clerkData as $item) {
            $user = User::withTrashed()->firstOrNew(['email' => $item['email']]);
            $user->fill([
                'name' => $item['name'],
                'password' => Hash::make(self::DEFAULT_PASSWORD),
                'deleted_at' => null,
            ]);
            $user->save();
            $user->syncRoles([$roles['Panitera']]);

            $clk = Clerk::withTrashed()
                ->where('employee_number', $item['emp_no'])
                ->orWhere('email', $item['email'])
                ->first() ?? new Clerk;
            $clk->fill([
                'name' => $item['name'],
                'employee_number' => $item['emp_no'],
                'certification' => 'Panitera Pertandingan Nasional',
                'region' => 'Jawa Timur',
                'phone' => '0811666000'.($clerkCount + 1),
                'is_active' => true,
                'notes' => '[DUMMY_KONI_STAFF]',
                'deleted_at' => null,
            ]);
            $clk->save();

            $event->clerks()->syncWithoutDetaching([
                $clk->id => ['role' => $item['role']],
            ]);

            EventCourtAssignment::updateOrCreate(
                ['event_court_id' => $item['court']->id, 'staff_type' => 'clerk', 'staff_id' => $clk->id],
                ['role' => $item['role']]
            );

            $accounts[] = ['role' => 'Panitera ('.Str::headline($item['role']).')', 'name' => $item['name'], 'email' => $item['email'], 'court' => $item['court']->name];
            $clerkCount++;
        }

        return [
            'arbitrators' => $arbitratorCount,
            'referees' => $refereeCount,
            'field_coordinators' => $coordCount,
            'clerks' => $clerkCount,
            'users' => count($accounts),
            'accounts' => $accounts,
        ];
    }

    /**
     * Ensure Registrations (Invoices, Verification Codes, Verified Status) and Contingent Officials.
     *
     * @param  Collection<int, Contingent>  $contingents
     * @return array{registrations: int, total_amount: float}
     */
    public function ensureRegistrations(Event $event, Collection $contingents): array
    {
        $calculator = app(EventPenaltyAndFeeCalculator::class);
        $superAdminRole = Role::where('name', 'Super Admin')->where('guard_name', 'web')->first();
        $superAdmin = $superAdminRole ? User::role($superAdminRole)->first() : User::first();

        $paymentMethod = $event->paymentMethods()->where('is_active', true)->first();
        if (! $paymentMethod) {
            $paymentMethod = PaymentMethod::where('is_active', true)->first();
            if ($paymentMethod) {
                $event->paymentMethods()->syncWithoutDetaching([$paymentMethod->id]);
            }
        }

        $registrationsCreated = 0;
        $totalPaidAmount = 0.0;

        foreach ($contingents as $idx => $contingent) {
            $athleteCount = Athlete::where('contingent_id', $contingent->id)->count();
            $invoice = $calculator->calculateContingentInvoice($event, $athleteCount);

            $reg = Registration::withTrashed()->firstOrNew([
                'event_id' => $event->id,
                'contingent_id' => $contingent->id,
            ]);

            $code = $reg->verification_code ?? Registration::nextVerificationCode($event->id);
            $subtotal = (float) $invoice['registration_subtotal'];
            $finalAmount = $subtotal + $code;

            $reg->fill([
                'registration_number' => $reg->registration_number ?? 'REG-2026-'.Str::upper((string) Str::ulid()),
                'status' => RegistrationStatus::Verified,
                'total_amount' => $subtotal,
                'final_amount' => $finalAmount,
                'verification_code' => $code,
                'payment_method_id' => $paymentMethod?->id,
                'payment_status' => PaymentStatus::Verified,
                'payment_amount' => $finalAmount,
                'payment_reference' => sprintf('TRX-KONI-2026-%03d', $idx + 1),
                'payment_proof_path' => "payment-proofs/dummy-koni-proof-{$contingent->id}.jpg",
                'payment_submitted_at' => now()->subDays(3),
                'payment_verified_at' => now()->subDays(2),
                'payment_verified_by' => $superAdmin?->id,
                'payment_note' => 'Pembayaran lunas via transfer resmi KONI Festival',
                'notes' => 'Registrasi resmi kontingen terverifikasi sistem',
                'deleted_at' => null,
            ]);
            $reg->save();

            // Also ensure 2 officials per contingent (Manajer & Pelatih)
            Official::withTrashed()->updateOrCreate(
                ['contingent_id' => $contingent->id, 'role' => 'Manajer Kontingen'],
                [
                    'name' => $contingent->manager_name,
                    'gender' => 'male',
                    'phone' => $contingent->phone,
                    'email' => $contingent->email,
                    'id_card_number' => sprintf('3578%02d010001', $idx + 1),
                    'notes' => '[DUMMY_KONI_OFFICIAL]',
                    'deleted_at' => null,
                ]
            );

            Official::withTrashed()->updateOrCreate(
                ['contingent_id' => $contingent->id, 'role' => 'Pelatih Kepala'],
                [
                    'name' => 'Sensei Pelatih '.$contingent->name,
                    'gender' => 'male',
                    'phone' => '081234800'.str_pad((string) ($idx + 1), 3, '0', STR_PAD_LEFT),
                    'email' => 'pelatih.koni'.($idx + 1).'@example.test',
                    'id_card_number' => sprintf('3578%02d020002', $idx + 1),
                    'notes' => '[DUMMY_KONI_OFFICIAL]',
                    'deleted_at' => null,
                ]
            );

            $registrationsCreated++;
            $totalPaidAmount += $finalAmount;
        }

        return [
            'registrations' => $registrationsCreated,
            'total_amount' => $totalPaidAmount,
        ];
    }

    /**
     * Remove dummy officials.
     *
     * @return array{arbitrators: int, referees: int, field_coordinators: int, clerks: int, users: int}
     */
    public function resetOfficials(Event $event): array
    {
        $staffUserEmails = [
            'arbitrase1.koni@example.test', 'arbitrase2.koni@example.test', 'arbitrase3.koni@example.test',
            'koor.koni.courtA@example.test', 'koor.koni.courtB@example.test',
            'wasit.koni1@example.test', 'wasit.koni2@example.test', 'wasit.koni3@example.test', 'wasit.koni4@example.test', 'wasit.koni5@example.test',
            'wasit.koni6@example.test', 'wasit.koni7@example.test', 'wasit.koni8@example.test', 'wasit.koni9@example.test', 'wasit.koni10@example.test',
            'panitera.koni.a1@example.test', 'panitera.koni.a2@example.test', 'panitera.koni.b1@example.test', 'panitera.koni.b2@example.test',
            'arbitrase1@pialakoni.test', 'arbitrase2@pialakoni.test', 'arbitrase3@pialakoni.test',
            'koordinator1@pialakoni.test', 'koordinator2@pialakoni.test',
            'wasit1@pialakoni.test', 'wasit2@pialakoni.test', 'wasit3@pialakoni.test', 'wasit4@pialakoni.test', 'wasit5@pialakoni.test',
            'wasit6@pialakoni.test', 'wasit7@pialakoni.test', 'wasit8@pialakoni.test', 'wasit9@pialakoni.test', 'wasit10@pialakoni.test',
            'panitera1@pialakoni.test', 'panitera2@pialakoni.test', 'panitera3@pialakoni.test', 'panitera4@pialakoni.test',
        ];

        // Arbitrators
        $arbs = Arbitrator::withTrashed()
            ->where(fn ($q) => $q->where('notes', '[DUMMY_KONI_STAFF]')
                ->orWhere('notes', 'like', '%DUMMY%')
                ->orWhere('license_number', 'like', 'KONI-ARB-%')
                ->orWhere('license_number', 'like', 'ARB-KONI-%')
                ->orWhereIn('email', $staffUserEmails)
            )->get();
        $arbCount = $arbs->count();
        $event->arbitrators()->detach($arbs->pluck('id'));
        $arbs->each->forceDelete();

        // Field Coordinators
        $coords = FieldCoordinator::withTrashed()
            ->where(fn ($q) => $q->where('notes', '[DUMMY_KONI_STAFF]')
                ->orWhere('notes', 'like', '%DUMMY%')
                ->orWhere('coordinator_number', 'like', 'KONI-KOR-%')
                ->orWhere('coordinator_number', 'like', 'KOR-KONI-%')
                ->orWhereIn('email', $staffUserEmails)
            )->get();
        $coordCount = $coords->count();
        $event->fieldCoordinators()->detach($coords->pluck('id'));
        $coords->each->forceDelete();

        // Referees
        $refs = Referee::withTrashed()
            ->where(fn ($q) => $q->where('notes', '[DUMMY_KONI_STAFF]')
                ->orWhere('notes', 'like', '%DUMMY%')
                ->orWhere('license_number', 'like', 'KONI-WST-%')
                ->orWhere('license_number', 'like', 'WST-KONI-%')
                ->orWhereIn('email', $staffUserEmails)
            )->get();
        $refCount = $refs->count();
        $event->referees()->detach($refs->pluck('id'));
        $refs->each->forceDelete();

        // Clerks
        $clerks = Clerk::withTrashed()
            ->where(fn ($q) => $q->where('notes', '[DUMMY_KONI_STAFF]')
                ->orWhere('notes', 'like', '%DUMMY%')
                ->orWhere('employee_number', 'like', 'KONI-PNT-%')
                ->orWhere('employee_number', 'like', 'PNT-KONI-%')
                ->orWhereIn('email', $staffUserEmails)
            )->get();
        $clerkCount = $clerks->count();
        $event->clerks()->detach($clerks->pluck('id'));
        $clerks->each->forceDelete();

        // Court assignments for deleted staff
        $courts = $event->courts()->withTrashed()->pluck('id');
        EventCourtAssignment::query()->whereIn('event_court_id', $courts)->delete();

        // Users
        $usersCount = User::query()
            ->whereIn('email', $staffUserEmails)
            ->orWhere('email', 'like', '%.koni@example.test')
            ->orWhere('email', 'like', '%@pialakoni.test')
            ->forceDelete();
        $event->users()->wherePivot('access_role', Event::AccessRoleStaff)->detach();

        return [
            'arbitrators' => $arbCount,
            'referees' => $refCount,
            'field_coordinators' => $coordCount,
            'clerks' => $clerkCount,
            'users' => $usersCount,
        ];
    }
}
