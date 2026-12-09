import { MapPin, Sparkles, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import type { MetalRate } from '../types/jewelry';
import { formatINR } from '../utils/pricing';

interface MetalRatesBarProps {
  rates: MetalRate[];
  shopLocation?: string;
}

export function MetalRatesBar({ rates, shopLocation = 'Tadipatri Main Bazar' }: MetalRatesBarProps) {
  const [perTenGrams, setPerTenGrams] = useState(false);

  const latestUpdate = rates.reduce((latest, r) => {
    const t = new Date(r.updatedAt).getTime();
    return t > latest ? t : latest;
  }, 0);

  const formattedDate = latestUpdate
    ? new Date(latestUpdate).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Today';

  return (
    <div className="w-full max-w-full overflow-x-clip bg-[#8E1F32] text-[#F2E2C9] border-b border-[#E7C882]/55 text-xs">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 min-w-0">
        <div className="flex items-center gap-1.5 text-[#EBC97D] font-semibold shrink-0">
          <TrendingUp className="w-3.5 h-3.5 text-[#EBC97D]" />
          <span className="uppercase tracking-wider text-[10px] sm:text-[11px]">
            Today&apos;s Live Rates
          </span>
          <span className="hidden md:inline text-[#EAD5B8]/80 font-normal text-[11px]">
            • {formattedDate}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3.5 overflow-x-auto no-scrollbar py-0.5 w-full lg:w-auto">
          {rates.map((rate) => {
            const mult = perTenGrams ? 10 : 1;
            const unit = perTenGrams ? '10g' : '1g';
            return (
              <div
                key={rate.purityKey}
                className="flex items-center gap-1.5 shrink-0 bg-[#5C0F20] border border-[#C89B42]/45 rounded-full px-2.5 py-0.5 sm:py-1"
              >
                <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#EBC97D]" />
                <span className="text-[#F5E8D5] text-[11px] font-medium">{rate.shortLabel}:</span>
                <span className="font-mono-num font-bold text-[#F9E3A7] text-[11px] sm:text-xs">
                  {formatINR(rate.ratePerGram * mult)}
                </span>
                <span className="text-[10px] text-[#EAD5B8]/70">/{unit}</span>
              </div>
            );
          })}
        </div>

        <div className="hidden sm:flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setPerTenGrams((v) => !v)}
            className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#EAD5B8] text-[#731624] font-bold hover:bg-[#F5E8D5] transition cursor-pointer"
          >
            View {perTenGrams ? '1g' : '10g'}
          </button>
          <a
            href="#showroom-address"
            className="hidden xl:flex items-center gap-1 text-[11px] text-[#EAD5B8] hover:text-[#EBC97D] font-medium transition"
          >
            <MapPin className="w-3 h-3 text-[#EBC97D]" />
            <span>{shopLocation}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
