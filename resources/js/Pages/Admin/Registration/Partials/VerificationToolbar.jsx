import React from 'react';
import Combobox from '@/Components/UI/Forms/Combobox';
import Input from '@/Components/UI/Forms/Input';
import Button from '@/Components/UI/Elements/Button';

export default function VerificationToolbar({
    contingents = [],
    contingentFilter = '',
    onContingentChange,
    categoryType = '',
    onCategoryTypeChange,
    search = '',
    onSearchChange,
    onSearchSubmit,
}) {
    return (
        <div className="grid gap-4 rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 shadow-2xs md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_13rem_minmax(16rem,1fr)] xl:items-end">
            <Combobox
                label="Filter Kontingen"
                size="sm"
                value={contingentFilter}
                onChange={onContingentChange}
                placeholder="Semua Kontingen / Dojo"
                options={contingents.map((contingent) => ({
                    value: contingent.id,
                    label: contingent.name,
                }))}
                containerClassName="w-full"
            />

            <Combobox
                label="Jenis Pertandingan"
                size="sm"
                value={categoryType}
                onChange={onCategoryTypeChange}
                placeholder="Semua Jenis"
                options={[
                    { value: 'embu', label: 'Embu' },
                    { value: 'randori', label: 'Randori' },
                ]}
                containerClassName="w-full"
            />

            <form onSubmit={onSearchSubmit} className="flex w-full items-end gap-2">
                <Input
                    type="search"
                    size="sm"
                    value={search}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Cari nama kenshi / kyu..."
                    iconLeft={<i className="fa-solid fa-magnifying-glass" aria-hidden="true" />}
                    containerClassName="min-w-0 flex-1"
                />
                <Button type="submit" pill variant="dark" size="sm">
                    Cari
                </Button>
            </form>
        </div>
    );
}
