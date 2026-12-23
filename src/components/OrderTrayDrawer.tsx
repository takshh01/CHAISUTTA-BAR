import { useEffect, useState } from 'react';
import { X, Plus, Minus, Trash2, CheckCircle2, ArrowLeft } from 'lucide-react';
import { CartEntry, ConfirmedOrder } from '../types/menu';
import { formatRupees, TABLE_OPTIONS } from '../data/menuData';

interface OrderTrayDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartEntry[];
  tableNumber: string;
  onChangeTable: (table: string) => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearTray: () => void;
  confirmedOrder: ConfirmedOrder | null;
  onConfirmOrder: (guestName: string) => void;
  onStartNewOrder: () => void;
}

export function OrderTrayDrawer({
  isOpen,
  onClose,
  items,
  tableNumber,
  onChangeTable,
  onUpdateQty,
  onRemoveItem,
  onClearTray,
  confirmedOrder,
  onConfirmOrder,
  onStartNewOrder,
}: OrderTrayDrawerProps) {
  const [guestName, setGuestName] = useState('');
  const [showTicket, setShowTicket] = useState(false);

  useEffect(() => {
    if (isOpen && confirmedOrder && items.length === 0) {
      setShowTicket(true);
    } else if (isOpen && items.length > 0) {
      setShowTicket(false);
    }
  }, [isOpen, confirmedOrder, items.length]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, entry) => {
    const addOnTotal = entry.addOns.reduce((a, x) => a + x.price, 0);
    return sum + (entry.unitPrice + addOnTotal) * entry.quantity;
  }, 0);

  const totalCount = items.reduce((sum, entry) => sum + entry.quantity, 0);

  const handleConfirm = () => {
    onConfirmOrder(guestName.trim());
    setShowTicket(true);
    setGuestName('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#282820]/50 backdrop-blur-[2px] animate-fade-in-soft"
      role="dialog"
      aria-modal="true"
      aria-label="Table Order Tray"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-[440px] h-full bg-[#F4EBDD] text-[#282820] border-l border-[#DDD0BC] flex flex-col shadow-[-24px_0_60px_-20px_rgba(40,40,32,0.28)] animate-slide-in-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 flex items-center justify-between border-b border-[#DDD0BC]">
          <div>
            <h2 className="font-serif text-[28px] leading-none font-medium text-[#174B36]">
              {showTicket && confirmedOrder ? 'Table Order Summary' : 'Your Tray'}
            </h2>
            <p className="mt-1.5 text-[12px] text-[#58554A] tabular-nums">
              {showTicket && confirmedOrder
                ? `${confirmedOrder.tableNumber} · ${confirmedOrder.orderCode}`
                : `${tableNumber} · ${totalCount} ${totalCount === 1 ? 'item' : 'items'}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tray"
            className="min-w-[42px] min-h-[42px] flex items-center justify-center text-[#58554A] hover:text-[#174B36] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5 stroke-[1.6]" />
          </button>
        </div>

        {/* Confirmed ticket view */}
        {showTicket && confirmedOrder ? (
          <div className="flex-1 overflow-y-auto px-6 py-7 space-y-6">
            <div className="bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] p-6 space-y-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#174B36] stroke-[1.75] shrink-0 mt-0.5" />
                <div>
                  <p className="font-serif text-[22px] leading-tight text-[#174B36]">
                    Ready for your server
                  </p>
                  <p className="mt-1 text-[13px] leading-[1.6] text-[#58554A]">
                    Please share this summary with our café team at your table or the counter.
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-dashed border-[#CBBBA3] grid grid-cols-2 gap-3 text-[13px]">
                <div>
                  <span className="block text-[11px] uppercase tracking-[0.12em] text-[#79543C]">
                    Reference
                  </span>
                  <span className="font-medium tabular-nums text-[#282820]">
                    {confirmedOrder.orderCode}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] uppercase tracking-[0.12em] text-[#79543C]">
                    Location
                  </span>
                  <span className="font-medium text-[#282820]">
                    {confirmedOrder.tableNumber}
                  </span>
                </div>
                {confirmedOrder.guestName && (
                  <div>
                    <span className="block text-[11px] uppercase tracking-[0.12em] text-[#79543C]">
                      Guest
                    </span>
                    <span className="font-medium text-[#282820]">
                      {confirmedOrder.guestName}
                    </span>
                  </div>
                )}
                <div>
                  <span className="block text-[11px] uppercase tracking-[0.12em] text-[#79543C]">
                    Time
                  </span>
                  <span className="font-medium tabular-nums text-[#282820]">
                    {confirmedOrder.placedAt}
                  </span>
                </div>
              </div>

              <ul className="pt-4 border-t border-dashed border-[#CBBBA3] space-y-3">
                {confirmedOrder.items.map((entry) => {
                  const addOnSum = entry.addOns.reduce((a, x) => a + x.price, 0);
                  const rowTotal = (entry.unitPrice + addOnSum) * entry.quantity;
                  return (
                    <li key={entry.key} className="flex items-start justify-between gap-3 text-[14px]">
                      <div className="min-w-0">
                        <p className="font-medium text-[#282820]">
                          <span className="tabular-nums text-[#174B36]">{entry.quantity}×</span>{' '}
                          {entry.name}
                          {entry.variant ? ` (${entry.variant})` : ''}
                        </p>
                        {entry.addOns.length > 0 && (
                          <p className="text-[12px] text-[#58554A]">
                            + {entry.addOns.map((a) => a.name).join(', ')}
                          </p>
                        )}
                        {entry.specialNote && (
                          <p className="text-[12px] italic text-[#79543C]">
                            “{entry.specialNote}”
                          </p>
                        )}
                      </div>
                      <span className="tabular-nums text-[#282820] shrink-0">
                        {formatRupees(rowTotal)}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className="pt-4 border-t border-[#DDD0BC] flex items-baseline justify-between">
                <span className="text-[12px] uppercase tracking-[0.14em] text-[#79543C] font-medium">
                  Estimated Total
                </span>
                <span className="font-serif text-[26px] font-semibold tabular-nums text-[#174B36]">
                  {formatRupees(confirmedOrder.subtotal)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowTicket(false);
                onStartNewOrder();
                onClose();
              }}
              className="w-full min-h-[48px] px-5 border border-[#174B36] text-[#174B36] text-[13px] font-medium tracking-[0.1em] uppercase rounded-[2px] hover:bg-[#174B36] hover:text-[#F4EBDD] transition-colors cursor-pointer"
            >
              Browse Menu Again
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
            <p className="font-serif text-[28px] text-[#174B36]">Your tray is quiet</p>
            <p className="mt-2 text-[14px] leading-[1.65] text-[#58554A] max-w-[280px]">
              Select dishes from our digital menu to build your table list and share it effortlessly with our server.
            </p>
            {confirmedOrder && (
              <button
                type="button"
                onClick={() => setShowTicket(true)}
                className="mt-6 inline-flex items-center gap-2 text-[13px] font-medium text-[#174B36] border-b border-[#174B36] pb-0.5 hover:opacity-80 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>View last summary ({confirmedOrder.orderCode})</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Scrollable item list */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-[#DDD0BC]/70">
                <span className="text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium">
                  Selected Plates
                </span>
                <button
                  type="button"
                  onClick={onClearTray}
                  className="text-[12px] text-[#58554A] hover:text-[#79543C] underline underline-offset-4 cursor-pointer"
                >
                  Clear all
                </button>
              </div>

              <ul className="divide-y divide-[#DDD0BC]">
                {items.map((entry) => {
                  const addOnSum = entry.addOns.reduce((a, x) => a + x.price, 0);
                  const rowTotal = (entry.unitPrice + addOnSum) * entry.quantity;
                  return (
                    <li key={entry.key} className="py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[11px] tracking-[0.08em] uppercase text-[#79543C]">
                            {entry.categoryName}
                          </p>
                          <h3 className="font-sans text-[15px] font-medium text-[#282820] leading-snug mt-0.5">
                            {entry.name}
                            {entry.variant ? ` · ${entry.variant}` : ''}
                          </h3>
                          {entry.addOns.length > 0 && (
                            <p className="mt-1 text-[12px] text-[#58554A]">
                              + {entry.addOns.map((a) => `${a.name} (${formatRupees(a.price)})`).join(', ')}
                            </p>
                          )}
                          {entry.specialNote && (
                            <p className="mt-1 text-[12px] italic text-[#79543C]">
                              Note: {entry.specialNote}
                            </p>
                          )}
                        </div>
                        <span className="text-[15px] font-medium tabular-nums text-[#282820] shrink-0">
                          {formatRupees(rowTotal)}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex items-center border border-[#DDD0BC] bg-[#F9F4EB] rounded-[2px] h-[36px]">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(entry.key, -1)}
                            aria-label={`Decrease quantity of ${entry.name}`}
                            className="w-9 h-full flex items-center justify-center text-[#174B36] hover:bg-[#ECE0CE] transition-colors cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-[13px] font-medium tabular-nums">
                            {entry.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(entry.key, 1)}
                            aria-label={`Increase quantity of ${entry.name}`}
                            className="w-9 h-full flex items-center justify-center text-[#174B36] hover:bg-[#ECE0CE] transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveItem(entry.key)}
                          aria-label={`Remove ${entry.name}`}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#58554A] hover:text-[#79543C] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4 stroke-[1.6]" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Footer checkout controls */}
            <div className="px-6 py-5 bg-[#F9F4EB] border-t border-[#DDD0BC] space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="tray-table-select"
                    className="block text-[11px] uppercase tracking-[0.12em] text-[#79543C] font-medium mb-1.5"
                  >
                    Table
                  </label>
                  <select
                    id="tray-table-select"
                    value={tableNumber}
                    onChange={(e) => onChangeTable(e.target.value)}
                    className="w-full h-[42px] px-3 text-[13px] bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[#282820]"
                  >
                    {TABLE_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="tray-guest-name"
                    className="block text-[11px] uppercase tracking-[0.12em] text-[#79543C] font-medium mb-1.5"
                  >
                    Name (Optional)
                  </label>
                  <input
                    id="tray-guest-name"
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Guest name"
                    className="w-full h-[42px] px-3 text-[13px] bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[#282820] placeholder:text-[#58554A]/60"
                  />
                </div>
              </div>

              <div className="flex items-baseline justify-between pt-2 border-t border-[#DDD0BC]">
                <span className="text-[12px] uppercase tracking-[0.14em] text-[#58554A] font-medium">
                  Total (INR)
                </span>
                <span className="font-serif text-[28px] font-semibold tabular-nums text-[#174B36]">
                  {formatRupees(subtotal)}
                </span>
              </div>

              <button
                type="button"
                onClick={handleConfirm}
                className="w-full min-h-[50px] px-6 bg-[#174B36] text-[#F4EBDD] text-[13px] font-medium tracking-[0.12em] uppercase rounded-[2px] hover:bg-[#113A29] transition-colors active:scale-[0.99] cursor-pointer"
              >
                Create Order Summary
              </button>
              <p className="text-[11px] text-center text-[#58554A]">
                Show the summary ticket to your server to place your order at the table.
              </p>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
