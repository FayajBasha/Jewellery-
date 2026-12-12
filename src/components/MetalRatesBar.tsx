import { MapPin, Sparkles, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import type { MetalRate } from '../types/jewelry';
import { useDragToScroll } from '../utils/dragScroll';
import { formatINR } from '../utils/pricing';

interface MetalRatesBarProps {
  rates: MetalRate[];
  shopLocation?: string;
}

export function MetalRatesBar({ rates, shopLocation = 'Tadipatri Main Bazar' }: MetalRatesBarProps) {
  const [perTenGrams, setPerTenGrams] = useState(false);
  const ratesDrag = useDragToScroll<HTMLDivElement>();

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
      <div className="max-w-7xl mx-auto pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:px-6 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 w-full sm:w-auto min-w-0">
          <div className="flex items-center gap-1.5 text-[#EBC97D] font-semibold shrink-0">
            <TrendingUp className="w-3.5 h-3.5 text-[#EBC97D] shrink-0" />
            <span className="uppercase tracking-wider text-[10px] sm:text-[11px] whitespace-nowrap">
              Today&apos;s Live Rates
            </span>
            <span className="hidden md:inline text-[#EAD5B8]/80 font-normal text-[11px] whitespace-nowrap">
              • {formattedDate}
            </span>
          </div>

          {/* Mobile View 10g & Showroom Location (always visible on mobile) */}
          <div className="flex sm:hidden items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setPerTenGrams((v) => !v)}
              className="text-[10px] px-2 py-0.5 rounded-full bg-[#EAD5B8] text-[#731624] font-bold hover:bg-[#F5E8D5] transition cursor-pointer shrink-0 whitespace-nowrap"
            >
              View {perTenGrams ? '1g' : '10g'}
            </button>
            <a
              href="#showroom-address"
              className="inline-flex items-center gap-1 text-[10px] text-[#EAD5B8] hover:text-[#EBC97D] font-medium transition min-w-0"
            >
              <MapPin className="w-3 h-3 text-[#EBC97D] shrink-0" />
              <span className="truncate max-w-[130px] min-[375px]:max-w-[165px]">
                {shopLocation}
              </span>
            </a>
          </div>
        </div>

        <div
          ref={ratesDrag.scrollRef}
          {...ratesDrag.dragHandlers}
          className="flex items-center justify-start gap-1.5 sm:gap-3.5 overflow-x-auto no-scrollbar py-0.5 w-full lg:w-auto min-w-0 lg:cursor-grab active:lg:cursor-grabbing select-none"
        >
          {rates.map((rate) => {
            const mult = perTenGrams ? 10 : 1;
            const unit = perTenGrams ? '10g' : '1g';
            return (
              <div
                key={rate.purityKey}
                className="flex items-center gap-1 sm:gap-1.5 shrink-0 bg-[#5C0F20] border border-[#C89B42]/45 rounded-full px-2 sm:px-2.5 py-0.5 sm:py-1"
              >
                <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#EBC97D] shrink-0" />
                <span className="text-[#F5E8D5] text-[10px] sm:text-[11px] font-medium whitespace-nowrap">
                  {rate.shortLabel}:
                </span>
                <span className="font-mono-num font-bold text-[#F9E3A7] text-[11px] sm:text-xs whitespace-nowrap">
                  {formatINR(rate.ratePerGram * mult)}
                </span>
                <span className="text-[9.5px] sm:text-[10px] text-[#EAD5B8]/70 whitespace-nowrap">
                  /{unit}
                </span>
              </div>
            );
          })}
        </div>

        <div className="hidden sm:flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setPerTenGrams((v) => !v)}
            className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#EAD5B8] text-[#731624] font-bold hover:bg-[#F5E8D5] transition cursor-pointer whitespace-nowrap"
          >
            View {perTenGrams ? '1g' : '10g'}
          </button>
          <a
            href="#showroom-address"
            className="flex items-center gap-1 text-[11px] text-[#EAD5B8] hover:text-[#EBC97D] font-medium transition whitespace-nowrap"
          >
            <MapPin className="w-3 h-3 text-[#EBC97D] shrink-0" />
            <span>{shopLocation}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
