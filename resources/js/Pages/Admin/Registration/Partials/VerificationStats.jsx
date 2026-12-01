import { MasterListSummary } from '@/Components/Admin/MasterListControls';

export default function VerificationStats({ stats = {} }) {
    return <MasterListSummary metrics={[
        ['Atlet dalam event', stats.total_kenshi ?? 0],
        ['Sudah punya nomor tanding', stats.assigned ?? 0],
        ['Belum punya nomor tanding', stats.unassigned ?? 0],
    ]} />;
}
