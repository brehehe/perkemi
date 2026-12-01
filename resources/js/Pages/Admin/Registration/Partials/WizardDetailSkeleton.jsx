import Skeleton from '@/Components/UI/Feedback/Skeleton';

export default function WizardDetailSkeleton() {
    return (
        <div className="grid gap-4 sm:grid-cols-2 [&_.animate-pulse]:motion-reduce:animate-none" aria-hidden="true">
            {[1, 2, 3, 4].map((field) => (
                <div key={field} className="space-y-2">
                    <Skeleton className="h-3 w-28 max-w-full" />
                    <Skeleton className="h-11 w-full" />
                </div>
            ))}
        </div>
    );
}
