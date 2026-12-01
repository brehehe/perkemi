export const eventDetailTabs = [
    { id: 'info', label: 'Informasi & Lokasi', icon: 'fa-circle-info', props: ['users', 'eventUsers'] },
    { id: 'dates', label: 'Tanggal & Batas Waktu', icon: 'fa-calendar-days', props: [] },
    { id: 'fees', label: 'Biaya & Rekening Event', icon: 'fa-money-bill-wave', props: ['paymentMethods'] },
    { id: 'festival_rules', label: 'Aturan Waktu & Denda', icon: 'fa-stopwatch-20', props: [] },
    { id: 'participant_rules', label: 'Persyaratan Peserta', icon: 'fa-user-shield', props: [] },
    { id: 'age_categories', label: 'Kelompok Umur', icon: 'fa-users-line', props: ['ageCategories'] },
    { id: 'matches', label: 'Nomor Pertandingan & Kuota', icon: 'fa-award', props: ['matchCategories', 'ageCategories', 'kyus', 'weightClasses'] },
    { id: 'courts', label: 'Lapangan (Court) & VAR', icon: 'fa-vector-square', props: ['courts'] },
    { id: 'rundown', label: 'Sesi Acara & Rundown', icon: 'fa-clock-rotate-left', props: ['rundowns', 'courts'] },
    { id: 'clerks', label: 'Panitera Meja', icon: 'fa-clipboard-list', props: ['clerks', 'eventClerks'] },
    { id: 'arbitration', label: 'Dewan Arbitrase', icon: 'fa-gavel', props: ['arbitrators', 'eventArbitrators'] },
    { id: 'officials_roster', label: 'Roster & Presensi Petugas', icon: 'fa-clipboard-user', props: ['arbitrationPersonnel'] },
    { id: 'field_coordinators', label: 'Koordinator Lapangan', icon: 'fa-people-group', props: ['fieldCoordinators', 'eventFieldCoordinators', 'courts'] },
    { id: 'referees', label: 'Wasit & Juri Ditugaskan', icon: 'fa-scale-balanced', props: ['referees', 'eventReferees'] },
    { id: 'sync', label: 'Ekspor & Impor (Sync)', icon: 'fa-cloud-arrow-up', props: ['tournamentSummary', 'counts'] },
];

export function eventDetailTabProps(tab) {
    const selection = eventDetailTabs.find(({ id }) => id === tab);
    return ['activeTab', 'event', ...(selection?.props ?? [])];
}
