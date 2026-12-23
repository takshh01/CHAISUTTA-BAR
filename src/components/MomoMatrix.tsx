import { Plus, Heart } from 'lucide-react';
import { MomoRow } from '../types/menu';
import { formatRupees } from '../data/menuData';

interface MomoMatrixProps {
  rows: MomoRow[];
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onQuickAddMomo: (row: MomoRow, variant: 'Steam' | 'Fried') => void;
  onOpenMomoDetail: (row: MomoRow) => void;
}

export function MomoMatrix({
  rows,
  favorites,
  onToggleFavorite,
  onQuickAddMomo,
  onOpenMomoDetail,
}: MomoMatrixProps) {
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full border-collapse min-w-[320px]">
        <thead>
          <tr className="border-b border-[#174B36]/25">
            <th
              scope="col"
              className="py-3.5 pr-4 text-left text-xs font-medium tracking-[0.14em] uppercase text-[#79543C]"
            >
              Item
            </th>
            <th
              scope="col"
              className="py-3.5 px-3 text-right text-xs font-medium tracking-[0.14em] uppercase text-[#79543C] w-[112px] sm:w-[136px]"
            >
              Steam
            </th>
            <th
              scope="col"
              className="py-3.5 pl-3 text-right text-xs font-medium tracking-[0.14em] uppercase text-[#79543C] w-[112px] sm:w-[136px]"
            >
              Fried
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const isFav = favorites.includes(row.id);
            const isSoldOut = row.available === false;
            return (
              <tr
                key={row.id}
                className={`border-b border-[#DDD0BC] last:border-b-0 group transition-colors ${
                  isSoldOut ? 'opacity-65' : 'hover:bg-[#ECE0CE]/45'
                }`}
              >
                <td className="py-5 pr-4 align-top">
                  <div className="flex items-start gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          disabled={isSoldOut}
                          onClick={() => onOpenMomoDetail(row)}
                          className="text-left text-[16px] font-medium text-[#282820] hover:text-[#174B36] transition-colors cursor-pointer disabled:cursor-default"
                        >
                          {row.name}
                        </button>
                        {isSoldOut ? (
                          <span className="text-[11px] tracking-[0.08em] uppercase text-[#6E2A20] font-medium">
                            · Sold Out
                          </span>
                        ) : (
                          row.isSignature && (
                            <span className="text-[11px] tracking-[0.08em] uppercase text-[#79543C]">
                              · Favourite
                            </span>
                          )
                        )}
                      </div>
                      <p className="mt-1 text-[13px] leading-[1.55] text-[#58554A] max-w-[420px]">
                        {row.note}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(row.id)}
                      aria-label={
                        isFav
                          ? `Remove ${row.name} Momos from saved`
                          : `Save ${row.name} Momos`
                      }
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#79543C]/65 hover:text-[#174B36] transition-colors cursor-pointer shrink-0"
                    >
                      <Heart
                        className={`w-4 h-4 stroke-[1.6] ${
                          isFav ? 'fill-[#174B36] text-[#174B36]' : ''
                        }`}
                      />
                    </button>
                  </div>
                </td>

                {/* Steam price */}
                <td className="py-5 px-2 sm:px-3 text-right align-middle">
                  {row.steamPrice !== null ? (
                    <button
                      type="button"
                      disabled={isSoldOut}
                      onClick={() => onQuickAddMomo(row, 'Steam')}
                      aria-label={`Add Steamed ${row.name} Momos for ${formatRupees(row.steamPrice)}`}
                      className="inline-flex items-center justify-end gap-2 min-h-[42px] px-3 py-1.5 border border-[#DDD0BC] bg-[#F9F4EB] hover:border-[#174B36] hover:bg-[#174B36] hover:text-[#F4EBDD] text-[#282820] rounded-[2px] transition-all duration-150 tabular-nums text-[14px] font-medium cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-[#F9F4EB] disabled:hover:text-[#282820] disabled:hover:border-[#DDD0BC]"
                    >
                      <span>{formatRupees(row.steamPrice)}</span>
                      {!isSoldOut && <Plus className="w-3.5 h-3.5 stroke-[2]" aria-hidden="true" />}
                    </button>
                  ) : (
                    <span
                      className="inline-block px-3 text-[15px] text-[#58554A]/60"
                      aria-label="Not available steamed"
                    >
                      —
                    </span>
                  )}
                </td>

                {/* Fried price */}
                <td className="py-5 pl-2 sm:pl-3 text-right align-middle">
                  <button
                    type="button"
                    disabled={isSoldOut}
                    onClick={() => onQuickAddMomo(row, 'Fried')}
                    aria-label={`Add Fried ${row.name} Momos for ${formatRupees(row.friedPrice)}`}
                    className="inline-flex items-center justify-end gap-2 min-h-[42px] px-3 py-1.5 border border-[#DDD0BC] bg-[#F9F4EB] hover:border-[#174B36] hover:bg-[#174B36] hover:text-[#F4EBDD] text-[#282820] rounded-[2px] transition-all duration-150 tabular-nums text-[14px] font-medium cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-[#F9F4EB] disabled:hover:text-[#282820] disabled:hover:border-[#DDD0BC]"
                  >
                    <span>{formatRupees(row.friedPrice)}</span>
                    {!isSoldOut && <Plus className="w-3.5 h-3.5 stroke-[2]" aria-hidden="true" />}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
