<?php

namespace Database\Seeders;

use App\Models\Event;
use App\Models\EventAgeCategory;
use App\Models\EventCourt;
use App\Models\EventMatchCategory;
use App\Models\Role;
use App\Models\Rundown;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class PialaKoniSurabaya2026Seeder extends Seeder
{
    /**
     * Run the database seeds for Piala KONI Kota Surabaya 2026.
     */
    public function run(): void
    {
        DB::transaction(function (): void {
            $responsibleRole = Role::query()->firstOrCreate([
                'name' => 'Penanggung Jawab Event',
                'guard_name' => 'web',
            ]);

            $responsibleUser = User::withTrashed()->firstOrNew([
                'email' => 'penanggungjawab.koni2026@smart-perkemi.id',
            ]);
            $responsibleUser->fill([
                'name' => 'Ketua Panitia Pelaksana Piala KONI Surabaya 2026',
                'password' => Hash::make('KoniSurabaya2026!'),
            ]);
            $responsibleUser->deleted_at = null;
            $responsibleUser->save();
            $responsibleUser->syncRoles([$responsibleRole]);

            $event = Event::withTrashed()->firstOrNew([
                'slug' => 'piala-koni-surabaya-2026',
            ]);

            $event->fill([
                'name' => 'Kejuaraan Shorinji Kempo Festival Piala KONI Kota Surabaya 2026',
                'tenant_subdomain' => 'piala-koni-surabaya-2026',
                'edition' => 'Piala Bergilir KONI Kota Surabaya',
                'description' => 'Kejuaraan Shorinji Kempo Festival Piala KONI Kota Surabaya Tahun 2026. Mengusung konsep Festival Mode berbasis pool berkapasitas maksimal 4 peserta, hasil mandiri per pool, dan pengalungan medali langsung di meja court.',
                'venue' => 'Maspion Square Surabaya, Jawa Timur',
                'city' => 'Kota Surabaya',
                'province' => 'Jawa Timur',
                'start_date' => '2026-12-20',
                'end_date' => '2026-12-21',
                'registration_start' => '2026-11-01',
                'registration_end' => '2026-12-05',
                'is_paid' => true,
                'fee_per_contingent' => 300000.00,
                'fee_per_athlete' => 250000.00,
                'max_match_categories_per_athlete' => 2,
                'allow_cross_age_group_embu' => true,
                'match_duration_minutes' => 5,
                'minimum_rest_minutes' => 10,
                'minimum_entries_per_category' => 1,
                'minimum_contingents_per_category' => 1,
                'status' => 'open_registration',
                'is_active' => true,
                'competition_mode' => Event::CompetitionModeFestival,
                'festival_config' => [
                    'pool_rules' => [
                        'target_capacity' => 4,
                        'min_capacity' => 2,
                        'strategy' => 'balanced_spread',
                        'disperse_same_contingent' => true,
                    ],
                    'medal_distribution' => [
                        'pool_size_4' => ['gold' => 1, 'silver' => 1, 'bronze' => 2],
                        'pool_size_3' => ['gold' => 1, 'silver' => 1, 'bronze' => 1],
                        'pool_size_2' => ['gold' => 1, 'silver' => 1, 'bronze' => 0],
                        'pool_size_1' => ['gold' => 0, 'silver' => 0, 'bronze' => 0, 'participation' => true],
                    ],
                    'embu_scoring' => [
                        'default_panel_size' => 3,
                        'allowed_panel_sizes' => [3, 5],
                        'panel_3_calculation' => 'sum_all',
                        'panel_5_calculation' => 'drop_min_max_sum_middle',
                    ],
                    'awarding' => [
                        'direct_court_awarding' => true,
                        'auto_generate_certificates' => true,
                        'allow_joint_bronze' => true,
                    ],
                    'fees' => [
                        'contingent' => 300000,
                        'athlete' => 250000,
                        'bpjs_insurance' => 8400,
                        'total_per_athlete' => 258400,
                    ],
                ],
                'participant_rules' => [
                    'enabled' => false,
                    'allow_cross_age_group_embu' => true,
                    'max_categories_per_athlete' => 2,
                    'bpjs_insurance_fee' => 8400,
                ],
                'organizer' => 'Pengkot PERKEMI Surabaya & KONI Kota Surabaya',
                'contact_person' => 'Sekretariat Panpel Piala KONI Surabaya 2026',
                'contact_phone' => '081234567890',
            ]);

            $event->deleted_at = null;
            $event->save();

            // Link responsible user
            $event->users()->syncWithoutDetaching([
                $responsibleUser->id => ['access_role' => Event::AccessRoleResponsible],
            ]);

            // Seed Courts, Age Categories, Match Categories, and Rundown
            $this->seedCourts($event);
            $ageCategories = $this->seedAgeCategories($event);
            $this->seedMatchCategories($event, $ageCategories);
            $this->seedRundown($event);
        });
    }

    /**
     * Seed 2 Courts in Maspion Square.
     */
    private function seedCourts(Event $event): void
    {
        $courts = [
            [
                'name' => 'Court A (Matras 1)',
                'location' => 'Maspion Square Surabaya - Sayap Timur',
                'description' => 'Matras 1 untuk nomor pertandingan Embu dan Randori Pool A.',
                'order' => 1,
            ],
            [
                'name' => 'Court B (Matras 2)',
                'location' => 'Maspion Square Surabaya - Sayap Barat',
                'description' => 'Matras 2 untuk nomor pertandingan Embu dan Randori Pool B.',
                'order' => 2,
            ],
        ];

        foreach ($courts as $courtData) {
            EventCourt::withTrashed()->updateOrCreate(
                ['event_id' => $event->id, 'name' => $courtData['name']],
                [
                    'location' => $courtData['location'],
                    'description' => $courtData['description'],
                    'order' => $courtData['order'],
                    'is_active' => true,
                    'deleted_at' => null,
                ]
            );
        }
    }

    /**
     * Seed Age Categories according to PP Article 8.
     *
     * @return array<string, EventAgeCategory>
     */
    /**
     * Seed Age Categories according to PP Article 8 (Kelompok A s/d G).
     *
     * @return array<string, EventAgeCategory>
     */
    private function seedAgeCategories(Event $event): array
    {
        $definitions = [
            'kelompok_a' => [
                'name' => 'Kelompok 6 - 8 Tahun',
                'min_age' => 6,
                'max_age' => 8,
                'order' => 1,
                'description' => 'Kelahiran tahun 2018 s/d 2020. 120 nomor Embu (Kyu VIII - I, 4/5/6 Komposisi).',
            ],
            'kelompok_b' => [
                'name' => 'Kelompok 9 - 12 Tahun',
                'min_age' => 9,
                'max_age' => 12,
                'order' => 2,
                'description' => 'Kelahiran tahun 2014 s/d 2017. 120 nomor Embu (Kyu VIII - I, 4/5/6 Komposisi).',
            ],
            'kelompok_c' => [
                'name' => 'Kelompok 13 - 15 Tahun',
                'min_age' => 13,
                'max_age' => 15,
                'order' => 3,
                'description' => 'Kelahiran tahun 2011 s/d 2013. 120 nomor Embu & 14 nomor Randori.',
            ],
            'kelompok_d' => [
                'name' => 'Kelompok 16 - 17 Tahun',
                'min_age' => 16,
                'max_age' => 17,
                'order' => 4,
                'description' => 'Kelahiran tahun 2009 s/d 2010. 120 nomor Embu & 14 nomor Randori.',
            ],
            'kelompok_e' => [
                'name' => 'Kelompok 18 - 35 Tahun',
                'min_age' => 18,
                'max_age' => 35,
                'order' => 5,
                'description' => 'Kelahiran tahun 1991 s/d 2008. 120 nomor Embu & 14 nomor Randori.',
            ],
            'kelompok_f' => [
                'name' => 'Kelompok 6 - 12 Tahun (Beregu Pemula)',
                'min_age' => 6,
                'max_age' => 12,
                'order' => 6,
                'description' => '3 nomor Embu Beregu Pemula (Putra, Putri, Campuran).',
            ],
            'kelompok_g' => [
                'name' => 'Kelompok 13 - 17 Tahun (Beregu Remaja)',
                'min_age' => 13,
                'max_age' => 17,
                'order' => 7,
                'description' => '3 nomor Embu Beregu Remaja (Putra, Putri, Campuran).',
            ],
        ];

        // Clean any old age category entries for idempotent freshness
        $existing = EventAgeCategory::query()->where('event_id', $event->id)->get()->keyBy('order');

        $categories = [];
        foreach ($definitions as $key => $data) {
            $cat = $existing->get($data['order']);
            if ($cat) {
                $cat->update([
                    'name' => $data['name'],
                    'min_age' => $data['min_age'],
                    'max_age' => $data['max_age'],
                    'fee' => 0,
                    'description' => $data['description'],
                    'order' => $data['order'],
                    'is_active' => true,
                    'deleted_at' => null,
                ]);
            } else {
                $cat = EventAgeCategory::create([
                    'event_id' => $event->id,
                    'name' => $data['name'],
                    'min_age' => $data['min_age'],
                    'max_age' => $data['max_age'],
                    'fee' => 0,
                    'description' => $data['description'],
                    'order' => $data['order'],
                    'is_active' => true,
                ]);
            }
            $categories[$key] = $cat;
        }

        return $categories;
    }

    /**
     * Seed 648 match categories across all age groups, ranks, compositions, and weight classes.
     *
     * @param  array<string, EventAgeCategory>  $ageCategories
     */
    private function seedMatchCategories(Event $event, array $ageCategories): void
    {
        // Delete existing categories for clean idempotent run
        EventMatchCategory::query()->where('event_id', $event->id)->delete();

        $rows = [];
        $order = 1;

        $kyuGrades = [
            'Kyu VIII' => ['min' => 'Kyu 8', 'max' => 'Kyu 8'],
            'Kyu VII' => ['min' => 'Kyu 7', 'max' => 'Kyu 7'],
            'Kyu VI' => ['min' => 'Kyu 6', 'max' => 'Kyu 6'],
            'Kyu V' => ['min' => 'Kyu 5', 'max' => 'Kyu 5'],
            'Kyu IV' => ['min' => 'Kyu 4', 'max' => 'Kyu 4'],
            'Kyu III' => ['min' => 'Kyu 3', 'max' => 'Kyu 3'],
            'Kyu II' => ['min' => 'Kyu 2', 'max' => 'Kyu 2'],
            'Kyu I' => ['min' => 'Kyu 1', 'max' => 'Kyu 1'],
        ];

        $compositions = [4, 5, 6];

        // 1. Groups A, B, C, D, E (5 age groups)
        $ageGroups = [
            'kelompok_a' => ['name' => 'Kelompok 6 - 8 Tahun', 'has_randori' => false],
            'kelompok_b' => ['name' => 'Kelompok 9 - 12 Tahun', 'has_randori' => false],
            'kelompok_c' => ['name' => 'Kelompok 13 - 15 Tahun', 'has_randori' => true],
            'kelompok_d' => ['name' => 'Kelompok 16 - 17 Tahun', 'has_randori' => true],
            'kelompok_e' => ['name' => 'Kelompok 18 - 35 Tahun', 'has_randori' => true],
        ];

        $randoriWeights = [
            ['label' => '40 - 45Kg', 'min' => 40.0, 'max' => 45.0],
            ['label' => '45 - 50Kg', 'min' => 45.01, 'max' => 50.0],
            ['label' => '50 - 55Kg', 'min' => 50.01, 'max' => 55.0],
            ['label' => '55 - 60Kg', 'min' => 55.01, 'max' => 60.0],
            ['label' => '60 - 65Kg', 'min' => 60.01, 'max' => 65.0],
            ['label' => '65 - 70Kg', 'min' => 65.01, 'max' => 70.0],
            ['label' => '>70Kg', 'min' => 70.01, 'max' => 150.0],
        ];

        foreach ($ageGroups as $ageKey => $groupInfo) {
            $ageCat = $ageCategories[$ageKey] ?? null;
            if (! $ageCat) {
                continue;
            }

            // a. Embu tandoku Putra (24 nomor)
            foreach ($kyuGrades as $kyuName => $kyuRange) {
                foreach ($compositions as $comp) {
                    $rows[] = [
                        'id' => (string) Str::uuid(),
                        'event_id' => $event->id,
                        'age_category_id' => $ageCat->id,
                        'name' => "Embu tandoku Putra {$kyuName} {$comp} Komposisi",
                        'type' => 'embu',
                        'gender' => 'male',
                        'capacity' => 16,
                        'max_pool_capacity' => 4,
                        'max_athletes_per_team' => 1,
                        'embu_composition_count' => $comp,
                        'min_kyu' => $kyuRange['min'],
                        'max_kyu' => $kyuRange['max'],
                        'min_weight' => null,
                        'max_weight' => null,
                        'order' => $order++,
                        'is_active' => true,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                }
            }

            // b. Embu Pasangan Putra (24 nomor)
            foreach ($kyuGrades as $kyuName => $kyuRange) {
                foreach ($compositions as $comp) {
                    $rows[] = [
                        'id' => (string) Str::uuid(),
                        'event_id' => $event->id,
                        'age_category_id' => $ageCat->id,
                        'name' => "Embu pasangan Putra {$kyuName} {$comp} Komposisi",
                        'type' => 'embu',
                        'gender' => 'male',
                        'capacity' => 16,
                        'max_pool_capacity' => 4,
                        'max_athletes_per_team' => 2,
                        'embu_composition_count' => $comp,
                        'min_kyu' => $kyuRange['min'],
                        'max_kyu' => $kyuRange['max'],
                        'min_weight' => null,
                        'max_weight' => null,
                        'order' => $order++,
                        'is_active' => true,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                }
            }

            // If has randori: c. Randori Putra (7 nomor)
            if ($groupInfo['has_randori']) {
                foreach ($randoriWeights as $rw) {
                    $rows[] = [
                        'id' => (string) Str::uuid(),
                        'event_id' => $event->id,
                        'age_category_id' => $ageCat->id,
                        'name' => "Randori Putra kelas {$rw['label']}",
                        'type' => 'randori',
                        'gender' => 'male',
                        'capacity' => 16,
                        'max_pool_capacity' => 4,
                        'max_athletes_per_team' => 1,
                        'embu_composition_count' => null,
                        'min_kyu' => 'Kyu 8',
                        'max_kyu' => 'Dan 2',
                        'min_weight' => $rw['min'],
                        'max_weight' => $rw['max'],
                        'order' => $order++,
                        'is_active' => true,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                }
            }

            // d. Embu tandoku Putri (24 nomor)
            foreach ($kyuGrades as $kyuName => $kyuRange) {
                foreach ($compositions as $comp) {
                    $rows[] = [
                        'id' => (string) Str::uuid(),
                        'event_id' => $event->id,
                        'age_category_id' => $ageCat->id,
                        'name' => "Embu tandoku putri {$kyuName} {$comp} Komposisi",
                        'type' => 'embu',
                        'gender' => 'female',
                        'capacity' => 16,
                        'max_pool_capacity' => 4,
                        'max_athletes_per_team' => 1,
                        'embu_composition_count' => $comp,
                        'min_kyu' => $kyuRange['min'],
                        'max_kyu' => $kyuRange['max'],
                        'min_weight' => null,
                        'max_weight' => null,
                        'order' => $order++,
                        'is_active' => true,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                }
            }

            // e. Embu Pasangan putri (24 nomor)
            foreach ($kyuGrades as $kyuName => $kyuRange) {
                foreach ($compositions as $comp) {
                    $rows[] = [
                        'id' => (string) Str::uuid(),
                        'event_id' => $event->id,
                        'age_category_id' => $ageCat->id,
                        'name' => "Embu pasangan putri {$kyuName} {$comp} Komposisi",
                        'type' => 'embu',
                        'gender' => 'female',
                        'capacity' => 16,
                        'max_pool_capacity' => 4,
                        'max_athletes_per_team' => 2,
                        'embu_composition_count' => $comp,
                        'min_kyu' => $kyuRange['min'],
                        'max_kyu' => $kyuRange['max'],
                        'min_weight' => null,
                        'max_weight' => null,
                        'order' => $order++,
                        'is_active' => true,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                }
            }

            // If has randori: f. Randori Putri (7 nomor)
            if ($groupInfo['has_randori']) {
                foreach ($randoriWeights as $rw) {
                    $rows[] = [
                        'id' => (string) Str::uuid(),
                        'event_id' => $event->id,
                        'age_category_id' => $ageCat->id,
                        'name' => "Randori Putri kelas {$rw['label']}",
                        'type' => 'randori',
                        'gender' => 'female',
                        'capacity' => 16,
                        'max_pool_capacity' => 4,
                        'max_athletes_per_team' => 1,
                        'embu_composition_count' => null,
                        'min_kyu' => 'Kyu 8',
                        'max_kyu' => 'Dan 2',
                        'min_weight' => $rw['min'],
                        'max_weight' => $rw['max'],
                        'order' => $order++,
                        'is_active' => true,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                }
            }

            // g. Embu Pasangan campuran (24 nomor)
            foreach ($kyuGrades as $kyuName => $kyuRange) {
                foreach ($compositions as $comp) {
                    $rows[] = [
                        'id' => (string) Str::uuid(),
                        'event_id' => $event->id,
                        'age_category_id' => $ageCat->id,
                        'name' => "Embu pasangan campuran {$kyuName} {$comp} Komposisi",
                        'type' => 'embu',
                        'gender' => 'mixed',
                        'capacity' => 16,
                        'max_pool_capacity' => 4,
                        'max_athletes_per_team' => 2,
                        'embu_composition_count' => $comp,
                        'min_kyu' => $kyuRange['min'],
                        'max_kyu' => $kyuRange['max'],
                        'min_weight' => null,
                        'max_weight' => null,
                        'order' => $order++,
                        'is_active' => true,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                }
            }
        }

        // F. Kelompok 6 - 12 Tahun (Embu Beregu Pemula - 3 nomor)
        $bereguPemulaCat = $ageCategories['kelompok_f'] ?? null;
        if ($bereguPemulaCat) {
            $pemulaBeregu = [
                ['name' => 'Embu beregu pemula putra', 'gender' => 'male'],
                ['name' => 'Embu beregu pemula putri', 'gender' => 'female'],
                ['name' => 'Embu beregu pemula campuran', 'gender' => 'mixed'],
            ];
            foreach ($pemulaBeregu as $bp) {
                $rows[] = [
                    'id' => (string) Str::uuid(),
                    'event_id' => $event->id,
                    'age_category_id' => $bereguPemulaCat->id,
                    'name' => $bp['name'],
                    'type' => 'embu',
                    'gender' => $bp['gender'],
                    'capacity' => 16,
                    'max_pool_capacity' => 4,
                    'max_athletes_per_team' => 4,
                    'embu_composition_count' => 6,
                    'min_kyu' => 'Kyu 8',
                    'max_kyu' => 'Kyu 1',
                    'min_weight' => null,
                    'max_weight' => null,
                    'order' => $order++,
                    'is_active' => true,
                    'created_at' => now(),
                    'updated_at' => now(),
                ];
            }
        }

        // G. Kelompok 13 - 17 Tahun (Embu Beregu Remaja - 3 nomor)
        $bereguRemajaCat = $ageCategories['kelompok_g'] ?? null;
        if ($bereguRemajaCat) {
            $remajaBeregu = [
                ['name' => 'Embu beregu remaja putra', 'gender' => 'male'],
                ['name' => 'Embu beregu remaja putri', 'gender' => 'female'],
                ['name' => 'Embu beregu remaja campuran', 'gender' => 'mixed'],
            ];
            foreach ($remajaBeregu as $br) {
                $rows[] = [
                    'id' => (string) Str::uuid(),
                    'event_id' => $event->id,
                    'age_category_id' => $bereguRemajaCat->id,
                    'name' => $br['name'],
                    'type' => 'embu',
                    'gender' => $br['gender'],
                    'capacity' => 16,
                    'max_pool_capacity' => 4,
                    'max_athletes_per_team' => 4,
                    'embu_composition_count' => 6,
                    'min_kyu' => 'Kyu 8',
                    'max_kyu' => 'Dan 1',
                    'min_weight' => null,
                    'max_weight' => null,
                    'order' => $order++,
                    'is_active' => true,
                    'created_at' => now(),
                    'updated_at' => now(),
                ];
            }
        }

        // Insert in chunks of 100 for high performance
        foreach (array_chunk($rows, 100) as $chunk) {
            DB::table('event_match_categories')->insert($chunk);
        }
    }

    /**
     * Seed Event Rundown (20–21 Desember 2026).
     */
    private function seedRundown(Event $event): void
    {
        $rundowns = [
            // Pra-event: 19 Desember 2026
            ['2026-12-19 14:00:00', '2026-12-19 16:00:00', 'Timbang Badan & Verifikasi Berkas Fisik', 'Registrasi', false, 'Maspion Square Surabaya'],
            ['2026-12-19 16:00:00', '2026-12-19 18:00:00', 'Technical Meeting & Drawing Bagan Pool', 'Rapat Teknis', false, 'Ruang Pertemuan Maspion Square'],

            // Hari Tanding 1: 20 Desember 2026
            ['2026-12-20 08:00:00', '2026-12-20 08:30:00', 'Upacara Tradisi Pembukaan Shorinji Kempo', 'Upacara', false, 'Arena Utama Court A & B'],
            ['2026-12-20 08:30:00', '2026-12-20 12:00:00', 'Sesi Pagi Hari 1: Embu Usia Dini & Pra Remaja Pool A–D', 'Pertandingan', true, 'Court A & B (Pengalungan Medali Langsung di Meja Court)'],
            ['2026-12-20 12:00:00', '2026-12-20 13:00:00', 'ISHOMA (Istirahat, Sholat, Makan)', 'Istirahat', false, null],
            ['2026-12-20 13:00:00', '2026-12-20 17:00:00', 'Sesi Siang Hari 1: Embu Remaja & Beregu Pemula + Semifinal Randori Remaja', 'Pertandingan', true, 'Court A & B (Pengalungan Medali Langsung)'],

            // Hari Tanding 2: 21 Desember 2026
            ['2026-12-21 08:00:00', '2026-12-21 08:30:00', 'Pembacaan Ikrar Kenshi & Doa Bersama', 'Upacara', false, 'Court A & B'],
            ['2026-12-21 08:30:00', '2026-12-21 12:00:00', 'Sesi Pagi Hari 2: Embu Taruna & Dewasa + Semifinal Randori Taruna & Dewasa', 'Pertandingan', true, 'Court A & B (Pengalungan Medali Langsung)'],
            ['2026-12-21 12:00:00', '2026-12-21 13:00:00', 'ISHOMA', 'Istirahat', false, null],
            ['2026-12-21 13:00:00', '2026-12-21 16:00:00', 'Sesi Siang Hari 2: Final Seluruh Pool Randori + Direct Court Awarding', 'Pertandingan', true, 'Court A & B'],
            ['2026-12-21 16:00:00', '2026-12-21 17:00:00', 'Upacara Penyerahan Piala Bergilir Juara Umum KONI Surabaya & Penutupan', 'Penutupan', false, 'Panggung Utama Maspion Square'],
        ];

        foreach ($rundowns as $index => [$start, $end, $name, $type, $isMatchSession, $desc]) {
            Rundown::withTrashed()->updateOrCreate(
                ['event_id' => $event->id, 'date' => $start, 'name' => $name],
                [
                    'end_time' => $end,
                    'type' => $type,
                    'is_match_session' => $isMatchSession,
                    'description' => $desc,
                    'order' => $index + 1,
                    'deleted_at' => null,
                ]
            );
        }
    }
}
