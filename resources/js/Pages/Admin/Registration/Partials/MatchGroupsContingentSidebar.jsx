import React from 'react';
import Badge from '@/Components/UI/Elements/Badge';
import Input from '@/Components/UI/Forms/Input';
import Combobox from '@/Components/UI/Forms/Combobox';

export default function MatchGroupsContingentSidebar({
    registrations = [],
    selectedRegistration = null,
    onSelectRegistration,
    search = '',
    onSearchChange,
    listedRegistrations = [],
}) {
    return (
        <>
            {/* Mobile Contingent Selector (hidden on desktop xl) */}
            <div className="block xl:hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 shadow-2xs">
                <Combobox
                    label="Pilih Kontingen Terdaftar"
                    value={selectedRegistration?.id || ''}
                    onChange={(id) => id && onSelectRegistration(id)}
                    options={registrations.map((item) => ({
                        value: item.id,
                        label: item.contingent?.name || 'Kontingen',
                        sublabel: `${item.contingent?.city || 'Kota belum diisi'} · ${item.registration_number}`,
                    }))}
                    clearable={false}
                />
            </div>

            {/* Left Sidebar: Kontingen Terdaftar (Desktop) */}
            <aside className="hidden xl:block rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-2xs xl:sticky xl:top-5 overflow-hidden">
                <div className="border-b border-slate-100 dark:border-slate-800 p-4">
                    <div className="flex items-center justify-between">
                        <h2 className="font-bold text-sm text-slate-900 dark:text-white">Kontingen Terdaftar</h2>
                        <Badge variant="gray" size="sm">{registrations.length}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">Pilih kontingen untuk mengelola nomor</p>
                    <Input
                        id="search-contingent-match"
                        type="search"
                        value={search}
                        onChange={(e) => onSearchChange(e.target.value)}
                        placeholder="Cari kontingen..."
                        aria-label="Cari kontingen"
                        iconLeft={<i className="fa-solid fa-magnifying-glass text-slate-400" aria-hidden="true" />}
                        containerClassName="mt-3 w-full"
                    />
                </div>
                <div className="max-h-[34rem] space-y-1 overflow-y-auto p-2 scrollbar-thin">
                    {listedRegistrations.map((item) => {
                        const isSelected = selectedRegistration?.id === item.id;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => onSelectRegistration(item.id)}
                                aria-current={isSelected ? 'page' : undefined}
                                className={`w-full rounded-xl px-3 py-2.5 text-left transition-all cursor-pointer border ${
                                    isSelected
                                        ? 'bg-[#c2272d] text-white border-[#c2272d] shadow-2xs'
                                        : 'border-transparent text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                                }`}
                            >
                                <span className="block text-xs font-bold truncate">
                                    {item.contingent?.name || 'Kontingen'}
                                </span>
                                <span className={`mt-0.5 block text-[10px] ${isSelected ? 'text-white/80' : 'text-slate-400'}`}>
                                    {item.contingent?.city || 'Kota belum diisi'} · {item.registration_number}
                                </span>
                            </button>
                        );
                    })}
                    {listedRegistrations.length === 0 && (
                        <p className="px-3 py-8 text-center text-xs text-slate-400">
                            {registrations.length ? 'Kontingen tidak ditemukan.' : 'Belum ada kontingen terdaftar pada event ini.'}
                        </p>
                    )}
                </div>
            </aside>
        </>
    );
}
