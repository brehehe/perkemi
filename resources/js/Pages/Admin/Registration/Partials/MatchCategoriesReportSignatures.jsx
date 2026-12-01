export default function MatchCategoriesReportSignatures({ activeEvent = {} }) {
    const cityName = activeEvent?.city || 'Surabaya';
    const formattedDate = new Date().toLocaleDateString('id-ID', { dateStyle: 'long' });

    return (
        <div className="hidden print:block pt-8 mt-8 border-t-2 border-gray-400">
            <p className="text-right text-xs mb-6">
                {cityName}, {formattedDate}
            </p>
            <div className="grid grid-cols-3 gap-8 text-center text-xs">
                <div>
                    <p className="font-bold text-gray-800">Technical Delegate</p>
                    <div className="h-20"></div>
                    <p className="border-t border-black font-semibold pt-1">
                        ( ............................................ )
                    </p>
                </div>
                <div>
                    <p className="font-bold text-gray-800">Ketua Dewan Wasit</p>
                    <div className="h-20"></div>
                    <p className="border-t border-black font-semibold pt-1">
                        ( ............................................ )
                    </p>
                </div>
                <div>
                    <p className="font-bold text-gray-800">Ketua Panitia Pelaksana</p>
                    <div className="h-20"></div>
                    <p className="border-t border-black font-semibold pt-1">
                        ( ............................................ )
                    </p>
                </div>
            </div>
        </div>
    );
}
