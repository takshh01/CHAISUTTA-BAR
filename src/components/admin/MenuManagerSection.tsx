import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  CategoryGroup,
  MediaAsset,
  MenuCategory,
  MenuItem,
  MomoRow,
} from '../../types/menu';
import { formatRupees } from '../../data/menuData';
import { ImageWithFallback } from '../ImageWithFallback';

interface MenuManagerSectionProps {
  categories: MenuCategory[];
  mediaAssets: MediaAsset[];
  onChangeCategories: (next: MenuCategory[]) => void;
  onUploadImage: (file: File, kind: 'image', title: string) => Promise<MediaAsset | null>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const GROUP_OPTIONS: { id: CategoryGroup; label: string }[] = [
  { id: 'small-plates', label: 'Small Plates' },
  { id: 'mains', label: 'Mains' },
  { id: 'sweet', label: 'Dessert' },
  { id: 'beverages', label: 'Lassi & Smoothies' },
];

export function MenuManagerSection({
  categories,
  mediaAssets,
  onChangeCategories,
  onUploadImage,
  onNotify,
}: MenuManagerSectionProps) {
  const [selectedCatId, setSelectedCatId] = useState<string>(categories[0]?.id || '');
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [editingMomo, setEditingMomo] = useState<MomoRow | null>(null);
  const [editingCatModal, setEditingCatModal] = useState<MenuCategory | null>(null);
  const [isNewCat, setIsNewCat] = useState(false);
  const [ingredientsText, setIngredientsText] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const catFileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedCat =
    categories.find((c) => c.id === selectedCatId) || categories[0] || null;

  const imageAssets = mediaAssets.filter((a) => a.kind !== 'audio');

  const moveCategory = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= categories.length) return;
    const copy = [...categories];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    onChangeCategories(
      copy.map((c, i) => ({ ...c, index: String(i + 1).padStart(2, '0'), sortOrder: i }))
    );
  };

  const openNewCategory = () => {
    setIsNewCat(true);
    setEditingCatModal({
      id: `cat-${Date.now()}`,
      index: String(categories.length + 1).padStart(2, '0'),
      name: '',
      subtitle: '',
      group: 'mains',
      enabled: true,
      sortOrder: categories.length,
      items: [],
    });
  };

  const saveCategoryModal = () => {
    if (!editingCatModal) return;
    if (!editingCatModal.name.trim()) {
      onNotify('Category name is required.', true);
      return;
    }
    if (isNewCat) {
      const slug = editingCatModal.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || `cat-${Date.now()}`;
      const newId = categories.some((c) => c.id === slug) ? `${slug}-${Date.now().toString().slice(-4)}` : slug;
      const newCat: MenuCategory = { ...editingCatModal, id: newId, name: editingCatModal.name.trim() };
      onChangeCategories([...categories, newCat]);
      setSelectedCatId(newId);
      onNotify(`Added category "${newCat.name}". Remember to Save & Publish.`);
    } else {
      onChangeCategories(
        categories.map((c) =>
          c.id === editingCatModal.id ? { ...editingCatModal, name: editingCatModal.name.trim() } : c
        )
      );
      onNotify(`Updated category "${editingCatModal.name}".`);
    }
    setEditingCatModal(null);
  };

  const deleteCategory = (catId: string) => {
    const target = categories.find((c) => c.id === catId);
    if (!target) return;
    if (categories.length <= 1) {
      onNotify('Keep at least one category in the menu.', true);
      return;
    }
    const next = categories
      .filter((c) => c.id !== catId)
      .map((c, i) => ({ ...c, index: String(i + 1).padStart(2, '0'), sortOrder: i }));
    onChangeCategories(next);
    if (selectedCatId === catId) {
      setSelectedCatId(next[0]?.id || '');
    }
    onNotify(`Removed category "${target.name}".`);
  };

  const toggleCategoryEnabled = (catId: string) => {
    onChangeCategories(
      categories.map((c) =>
        c.id === catId ? { ...c, enabled: c.enabled === false ? true : false } : c
      )
    );
  };

  const moveItem = (catId: string, itemIdx: number, dir: -1 | 1) => {
    onChangeCategories(
      categories.map((cat) => {
        if (cat.id !== catId) return cat;
        if (cat.momoRows) {
          const nextIdx = itemIdx + dir;
          if (nextIdx < 0 || nextIdx >= cat.momoRows.length) return cat;
          const rows = [...cat.momoRows];
          const [moved] = rows.splice(itemIdx, 1);
          rows.splice(nextIdx, 0, moved);
          return { ...cat, momoRows: rows.map((r, i) => ({ ...r, sortOrder: i })) };
        }
        const items = [...(cat.items || [])];
        const nextIdx = itemIdx + dir;
        if (nextIdx < 0 || nextIdx >= items.length) return cat;
        const [moved] = items.splice(itemIdx, 1);
        items.splice(nextIdx, 0, moved);
        return { ...cat, items: items.map((it, i) => ({ ...it, sortOrder: i })) };
      })
    );
  };

  const toggleItemFlag = (
    catId: string,
    id: string,
    field: 'available' | 'enabled'
  ) => {
    onChangeCategories(
      categories.map((cat) => {
        if (cat.id !== catId) return cat;
        if (cat.momoRows) {
          return {
            ...cat,
            momoRows: cat.momoRows.map((row) =>
              row.id === id
                ? { ...row, [field]: row[field] === false ? true : false }
                : row
            ),
          };
        }
        return {
          ...cat,
          items: (cat.items || []).map((item) =>
            item.id === id
              ? { ...item, [field]: item[field] === false ? true : false }
              : item
          ),
        };
      })
    );
  };

  const deleteItem = (catId: string, id: string) => {
    onChangeCategories(
      categories.map((cat) => {
        if (cat.id !== catId) return cat;
        if (cat.momoRows) {
          return { ...cat, momoRows: cat.momoRows.filter((r) => r.id !== id) };
        }
        return { ...cat, items: (cat.items || []).filter((it) => it.id !== id) };
      })
    );
    onNotify('Item removed from draft.');
  };

  const openAddItem = () => {
    if (!selectedCat) return;
    if (selectedCat.momoRows) {
      setEditingMomo({
        id: `momo-${Date.now()}`,
        categoryId: selectedCat.id,
        name: '',
        note: '',
        recipe: '',
        ingredients: [],
        image: '',
        steamPrice: 99,
        friedPrice: 119,
        available: true,
        enabled: true,
        isSignature: false,
        sortOrder: selectedCat.momoRows.length,
      });
      setIngredientsText('');
    } else {
      setEditingItem({
        id: `item-${Date.now()}`,
        categoryId: selectedCat.id,
        name: '',
        price: 129,
        note: '',
        recipe: '',
        ingredients: [],
        image: '',
        imageAlt: '',
        available: true,
        enabled: true,
        isSignature: false,
        isHouseSpecial: false,
        sortOrder: (selectedCat.items || []).length,
      });
      setIngredientsText('');
    }
  };

  const saveEditingItem = () => {
    if (!editingItem || !selectedCat) return;
    if (!editingItem.name.trim()) {
      onNotify('Item name is required.', true);
      return;
    }
    const ingredients = ingredientsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const cleaned: MenuItem = {
      ...editingItem,
      name: editingItem.name.trim(),
      price: Math.max(0, Number(editingItem.price) || 0),
      ingredients,
      imageAlt: editingItem.imageAlt || editingItem.name.trim(),
    };

    onChangeCategories(
      categories.map((cat) => {
        if (cat.id !== selectedCat.id) return cat;
        const existing = (cat.items || []).some((it) => it.id === cleaned.id);
        const items = existing
          ? (cat.items || []).map((it) => (it.id === cleaned.id ? cleaned : it))
          : [...(cat.items || []), cleaned];
        return { ...cat, items };
      })
    );
    setEditingItem(null);
    onNotify(`Saved "${cleaned.name}" to draft.`);
  };

  const saveEditingMomo = () => {
    if (!editingMomo || !selectedCat) return;
    if (!editingMomo.name.trim()) {
      onNotify('Momo item name is required.', true);
      return;
    }
    const ingredients = ingredientsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const cleaned: MomoRow = {
      ...editingMomo,
      name: editingMomo.name.trim(),
      ingredients,
      steamPrice:
        editingMomo.steamPrice === null || String(editingMomo.steamPrice) === ''
          ? null
          : Math.max(0, Number(editingMomo.steamPrice) || 0),
      friedPrice: Math.max(0, Number(editingMomo.friedPrice) || 0),
    };

    onChangeCategories(
      categories.map((cat) => {
        if (cat.id !== selectedCat.id) return cat;
        const existing = (cat.momoRows || []).some((r) => r.id === cleaned.id);
        const momoRows = existing
          ? (cat.momoRows || []).map((r) => (r.id === cleaned.id ? cleaned : r))
          : [...(cat.momoRows || []), cleaned];
        return { ...cat, momoRows };
      })
    );
    setEditingMomo(null);
    onNotify(`Saved "${cleaned.name}" momos to draft.`);
  };

  const handleFileUploadForItem = async (file: File) => {
    setUploadingImage(true);
    const asset = await onUploadImage(file, 'image', editingItem?.name || editingMomo?.name || file.name);
    setUploadingImage(false);
    if (asset) {
      if (editingItem) setEditingItem({ ...editingItem, image: asset.url });
      if (editingMomo) setEditingMomo({ ...editingMomo, image: asset.url });
    }
  };

  const handleFileUploadForCategory = async (file: File) => {
    setUploadingImage(true);
    const asset = await onUploadImage(file, 'image', editingCatModal?.name || file.name);
    setUploadingImage(false);
    if (asset && editingCatModal) {
      setEditingCatModal({ ...editingCatModal, image: asset.url, imageAlt: editingCatModal.name });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-[30px] text-[#174B36] font-medium leading-tight">
            Menu Manager
          </h2>
          <p className="text-[14px] text-[#58554A] mt-1">
            Edit categories, prices, recipes, images, and availability. Click Save &amp; Publish to sync live.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={openNewCategory}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 border border-[#174B36] text-[#174B36] text-[13px] font-medium rounded-[2px] hover:bg-[#174B36] hover:text-[#F4EBDD] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Category</span>
          </button>
          <button
            type="button"
            onClick={openAddItem}
            disabled={!selectedCat}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 bg-[#174B36] text-[#F4EBDD] text-[13px] font-medium rounded-[2px] hover:bg-[#113A29] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>Add Item</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Categories Column */}
        <div className="lg:col-span-4 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#DDD0BC] text-[11px] tracking-[0.16em] uppercase text-[#79543C] font-medium">
            Categories ({categories.length})
          </div>
          <ul className="divide-y divide-[#DDD0BC]">
            {categories.map((cat, idx) => {
              const count = cat.momoRows ? cat.momoRows.length : (cat.items || []).length;
              const isActive = selectedCat?.id === cat.id;
              return (
                <li
                  key={cat.id}
                  className={`p-3 flex items-center gap-2 transition-colors ${
                    isActive ? 'bg-[#ECE0CE]' : 'hover:bg-[#F4EBDD]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedCatId(cat.id)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <p
                      className={`text-[14px] font-medium truncate ${
                        cat.enabled === false ? 'text-[#58554A] line-through' : 'text-[#174B36]'
                      }`}
                    >
                      <span className="tabular-nums text-[12px] text-[#79543C] mr-2">
                        {cat.index}
                      </span>
                      {cat.name}
                    </p>
                    <p className="text-[11px] text-[#58554A] mt-0.5 tabular-nums">
                      {count} items · {cat.enabled === false ? 'Hidden' : 'Visible'}
                    </p>
                  </button>

                  <div className="flex items-center shrink-0">
                    <button
                      type="button"
                      onClick={() => moveCategory(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move category up"
                      className="w-7 h-7 flex items-center justify-center text-[#58554A] hover:text-[#174B36] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveCategory(idx, 1)}
                      disabled={idx === categories.length - 1}
                      aria-label="Move category down"
                      className="w-7 h-7 flex items-center justify-center text-[#58554A] hover:text-[#174B36] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCategoryEnabled(cat.id)}
                      aria-label={cat.enabled === false ? 'Enable category' : 'Disable category'}
                      className="w-7 h-7 flex items-center justify-center text-[#58554A] hover:text-[#174B36] cursor-pointer"
                    >
                      {cat.enabled === false ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewCat(false);
                        setEditingCatModal({ ...cat });
                      }}
                      aria-label={`Edit category ${cat.name}`}
                      className="w-7 h-7 flex items-center justify-center text-[#58554A] hover:text-[#174B36] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Items Column */}
        <div className="lg:col-span-8 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] overflow-hidden">
          {selectedCat ? (
            <>
              <div className="px-5 py-4 border-b border-[#DDD0BC] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-serif text-[24px] text-[#174B36] leading-none">
                    {selectedCat.name}
                  </h3>
                  <p className="text-[12px] text-[#58554A] mt-1">{selectedCat.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteCategory(selectedCat.id)}
                  className="inline-flex items-center gap-1.5 text-[12px] text-[#79543C] hover:text-[#6E2A20] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Category</span>
                </button>
              </div>

              {selectedCat.momoRows ? (
                <ul className="divide-y divide-[#DDD0BC]">
                  {selectedCat.momoRows.map((row, idx) => (
                    <li
                      key={row.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F4EBDD]/70"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`font-medium text-[15px] ${row.enabled === false ? 'line-through text-[#58554A]' : 'text-[#282820]'}`}>
                            {row.name}
                          </span>
                          <span className="text-[12px] tabular-nums text-[#79543C]">
                            Steam: {row.steamPrice !== null ? formatRupees(row.steamPrice) : '—'} · Fried: {formatRupees(row.friedPrice)}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#58554A] mt-1 line-clamp-1">{row.note}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        <button
                          type="button"
                          onClick={() => toggleItemFlag(selectedCat.id, row.id, 'available')}
                          className={`px-2.5 py-1 text-[11px] font-medium border rounded-[2px] cursor-pointer ${
                            row.available === false
                              ? 'border-[#D9B4AA] bg-[#F6E6E2] text-[#6E2A20]'
                              : 'border-[#A5AD7B] bg-[#E8EFE6] text-[#174B36]'
                          }`}
                        >
                          {row.available === false ? 'Sold Out' : 'Available'}
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItem(selectedCat.id, idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move up"
                          className="w-8 h-8 flex items-center justify-center text-[#58554A] hover:text-[#174B36] disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItem(selectedCat.id, idx, 1)}
                          disabled={idx === (selectedCat.momoRows?.length || 0) - 1}
                          aria-label="Move down"
                          className="w-8 h-8 flex items-center justify-center text-[#58554A] hover:text-[#174B36] disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleItemFlag(selectedCat.id, row.id, 'enabled')}
                          aria-label="Toggle visibility"
                          className="w-8 h-8 flex items-center justify-center text-[#58554A] hover:text-[#174B36] cursor-pointer"
                        >
                          {row.enabled === false ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMomo({ ...row });
                            setIngredientsText((row.ingredients || []).join(', '));
                          }}
                          aria-label={`Edit ${row.name}`}
                          className="w-8 h-8 flex items-center justify-center text-[#174B36] hover:bg-[#ECE0CE] rounded-[2px] cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteItem(selectedCat.id, row.id)}
                          aria-label={`Delete ${row.name}`}
                          className="w-8 h-8 flex items-center justify-center text-[#79543C] hover:text-[#6E2A20] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="divide-y divide-[#DDD0BC]">
                  {(selectedCat.items || []).length === 0 ? (
                    <li className="p-10 text-center text-[14px] text-[#58554A]">
                      No items in this category yet. Click <strong>Add Item</strong> to create one.
                    </li>
                  ) : (
                    (selectedCat.items || []).map((item, idx) => (
                      <li
                        key={item.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F4EBDD]/70"
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          {item.image && (
                            <ImageWithFallback
                              src={item.image}
                              alt={item.name}
                              containerClassName="w-14 h-12 rounded-[2px] shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`font-medium text-[15px] ${
                                  item.enabled === false ? 'line-through text-[#58554A]' : 'text-[#282820]'
                                }`}
                              >
                                {item.name}
                              </span>
                              <span className="text-[14px] font-semibold tabular-nums text-[#174B36]">
                                {formatRupees(item.price)}
                              </span>
                              {item.recipe && (
                                <span className="text-[11px] text-[#79543C]">· Recipe saved</span>
                              )}
                            </div>
                            <p className="text-[12px] text-[#58554A] mt-0.5 line-clamp-1">
                              {item.note}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                          <button
                            type="button"
                            onClick={() => toggleItemFlag(selectedCat.id, item.id, 'available')}
                            className={`px-2.5 py-1 text-[11px] font-medium border rounded-[2px] cursor-pointer ${
                              item.available === false
                                ? 'border-[#D9B4AA] bg-[#F6E6E2] text-[#6E2A20]'
                                : 'border-[#A5AD7B] bg-[#E8EFE6] text-[#174B36]'
                            }`}
                          >
                            {item.available === false ? 'Sold Out' : 'Available'}
                          </button>
                          <button
                            type="button"
                            onClick={() => moveItem(selectedCat.id, idx, -1)}
                            disabled={idx === 0}
                            aria-label="Move item up"
                            className="w-8 h-8 flex items-center justify-center text-[#58554A] hover:text-[#174B36] disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveItem(selectedCat.id, idx, 1)}
                            disabled={idx === (selectedCat.items?.length || 0) - 1}
                            aria-label="Move item down"
                            className="w-8 h-8 flex items-center justify-center text-[#58554A] hover:text-[#174B36] disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleItemFlag(selectedCat.id, item.id, 'enabled')}
                            aria-label="Toggle visibility"
                            className="w-8 h-8 flex items-center justify-center text-[#58554A] hover:text-[#174B36] cursor-pointer"
                          >
                            {item.enabled === false ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingItem({ ...item });
                              setIngredientsText((item.ingredients || []).join(', '));
                            }}
                            aria-label={`Edit ${item.name}`}
                            className="w-8 h-8 flex items-center justify-center text-[#174B36] hover:bg-[#ECE0CE] rounded-[2px] cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteItem(selectedCat.id, item.id)}
                            aria-label={`Delete ${item.name}`}
                            className="w-8 h-8 flex items-center justify-center text-[#79543C] hover:text-[#6E2A20] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </>
          ) : null}
        </div>
      </div>

      {/* Edit Regular Item Modal */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 bg-[#282820]/50 flex items-center justify-center p-4"
          onClick={() => setEditingItem(null)}
        >
          <div
            className="w-full max-w-[600px] max-h-[90svh] flex flex-col bg-[#F4EBDD] border border-[#DDD0BC] rounded-[4px] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 flex items-center justify-between border-b border-[#DDD0BC]">
              <h3 className="font-serif text-[26px] text-[#174B36]">
                {editingItem.name ? `Edit ${editingItem.name}` : 'Add Menu Item'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="w-9 h-9 flex items-center justify-center text-[#58554A] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
                    Item Name
                  </label>
                  <input
                    type="text"
                    value={editingItem.name}
                    onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                    className="w-full h-[42px] px-3 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
                    Price (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={editingItem.price}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, price: Number(e.target.value) })
                    }
                    className="w-full h-[42px] px-3 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[14px] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
                  Description (shown on QR menu)
                </label>
                <textarea
                  rows={2}
                  value={editingItem.note}
                  onChange={(e) => setEditingItem({ ...editingItem, note: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[14px]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
                  Recipe &amp; Preparation Notes (admin private)
                </label>
                <textarea
                  rows={3}
                  value={editingItem.recipe || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, recipe: e.target.value })}
                  placeholder="Step-by-step kitchen recipe (kept private from customers)..."
                  className="w-full px-3 py-2 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[14px]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
                  Ingredients (comma separated, admin private)
                </label>
                <input
                  type="text"
                  value={ingredientsText}
                  onChange={(e) => setIngredientsText(e.target.value)}
                  placeholder="Paneer, butter, house masala, herbs..."
                  className="w-full h-[42px] px-3 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[14px]"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium">
                  Food Image
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  {editingItem.image && (
                    <ImageWithFallback
                      src={editingItem.image}
                      alt="Item preview"
                      containerClassName="w-20 h-16 rounded-[2px]"
                    />
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleFileUploadForItem(f);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingImage}
                    className="inline-flex items-center gap-2 h-[40px] px-3.5 border border-[#174B36] text-[#174B36] text-[12px] font-medium rounded-[2px] cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>{uploadingImage ? 'Uploading...' : 'Upload Image'}</span>
                  </button>
                  <select
                    value={editingItem.image || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, image: e.target.value })}
                    className="h-[40px] px-3 text-[12px] bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px]"
                  >
                    <option value="">No individual photo</option>
                    {imageAssets.map((a) => (
                      <option key={a.id} value={a.url}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#DDD0BC]">
                <label className="flex items-center gap-2 text-[13px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingItem.available !== false}
                    onChange={(e) => setEditingItem({ ...editingItem, available: e.target.checked })}
                  />
                  <span>Available</span>
                </label>
                <label className="flex items-center gap-2 text-[13px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingItem.enabled !== false}
                    onChange={(e) => setEditingItem({ ...editingItem, enabled: e.target.checked })}
                  />
                  <span>Visible</span>
                </label>
                <label className="flex items-center gap-2 text-[13px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingItem.isSignature)}
                    onChange={(e) => setEditingItem({ ...editingItem, isSignature: e.target.checked })}
                  />
                  <span>Favourite</span>
                </label>
                <label className="flex items-center gap-2 text-[13px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingItem.isHouseSpecial)}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, isHouseSpecial: e.target.checked })
                    }
                  />
                  <span>House Special</span>
                </label>
              </div>
            </div>

            <div className="px-6 py-4 bg-[#F9F4EB] border-t border-[#DDD0BC] flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="min-h-[42px] px-4 border border-[#DDD0BC] text-[13px] rounded-[2px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEditingItem}
                className="min-h-[42px] px-6 bg-[#174B36] text-[#F4EBDD] text-[13px] font-medium rounded-[2px] cursor-pointer"
              >
                Apply Item Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Momos Row Modal */}
      {editingMomo && (
        <div
          className="fixed inset-0 z-50 bg-[#282820]/50 flex items-center justify-center p-4"
          onClick={() => setEditingMomo(null)}
        >
          <div
            className="w-full max-w-[540px] max-h-[90svh] flex flex-col bg-[#F4EBDD] border border-[#DDD0BC] rounded-[4px] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 flex items-center justify-between border-b border-[#DDD0BC]">
              <h3 className="font-serif text-[26px] text-[#174B36]">
                {editingMomo.name ? `Edit ${editingMomo.name} Momos` : 'Add Momos Variant'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingMomo(null)}
                className="w-9 h-9 flex items-center justify-center text-[#58554A] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
                  Name
                </label>
                <input
                  type="text"
                  value={editingMomo.name}
                  onChange={(e) => setEditingMomo({ ...editingMomo, name: e.target.value })}
                  className="w-full h-[42px] px-3 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[14px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
                    Steam Price (₹, empty = —)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingMomo.steamPrice ?? ''}
                    onChange={(e) =>
                      setEditingMomo({
                        ...editingMomo,
                        steamPrice: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    className="w-full h-[42px] px-3 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[14px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
                    Fried Price (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingMomo.friedPrice}
                    onChange={(e) =>
                      setEditingMomo({ ...editingMomo, friedPrice: Number(e.target.value) })
                    }
                    className="w-full h-[42px] px-3 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[14px] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editingMomo.note}
                  onChange={(e) => setEditingMomo({ ...editingMomo, note: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[14px]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
                  Recipe Notes (admin private)
                </label>
                <textarea
                  rows={2}
                  value={editingMomo.recipe || ''}
                  onChange={(e) => setEditingMomo({ ...editingMomo, recipe: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[14px]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
                  Ingredients (comma separated)
                </label>
                <input
                  type="text"
                  value={ingredientsText}
                  onChange={(e) => setIngredientsText(e.target.value)}
                  className="w-full h-[42px] px-3 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[14px]"
                />
              </div>
            </div>

            <div className="px-6 py-4 bg-[#F9F4EB] border-t border-[#DDD0BC] flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingMomo(null)}
                className="min-h-[42px] px-4 border border-[#DDD0BC] text-[13px] rounded-[2px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEditingMomo}
                className="min-h-[42px] px-6 bg-[#174B36] text-[#F4EBDD] text-[13px] font-medium rounded-[2px] cursor-pointer"
              >
                Apply Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit/Create Category Modal */}
      {editingCatModal && (
        <div
          className="fixed inset-0 z-50 bg-[#282820]/50 flex items-center justify-center p-4"
          onClick={() => setEditingCatModal(null)}
        >
          <div
            className="w-full max-w-[520px] bg-[#F4EBDD] border border-[#DDD0BC] rounded-[4px] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 flex items-center justify-between border-b border-[#DDD0BC]">
              <h3 className="font-serif text-[26px] text-[#174B36]">
                {isNewCat ? 'New Menu Category' : 'Edit Category'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCatModal(null)}
                className="w-9 h-9 flex items-center justify-center text-[#58554A] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-4">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
                  Category Name
                </label>
                <input
                  type="text"
                  value={editingCatModal.name}
                  onChange={(e) =>
                    setEditingCatModal({ ...editingCatModal, name: e.target.value })
                  }
                  placeholder="e.g. Signature Chai, Waffles..."
                  className="w-full h-[42px] px-3 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[14px]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
                  Subtitle
                </label>
                <input
                  type="text"
                  value={editingCatModal.subtitle}
                  onChange={(e) =>
                    setEditingCatModal({ ...editingCatModal, subtitle: e.target.value })
                  }
                  className="w-full h-[42px] px-3 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[14px]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1">
                  Menu Filter Group
                </label>
                <select
                  value={editingCatModal.group}
                  onChange={(e) =>
                    setEditingCatModal({
                      ...editingCatModal,
                      group: e.target.value as CategoryGroup,
                    })
                  }
                  className="w-full h-[42px] px-3 bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[14px]"
                >
                  {GROUP_OPTIONS.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium">
                  Section Editorial Photo
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  {editingCatModal.image && (
                    <ImageWithFallback
                      src={editingCatModal.image}
                      alt="Category preview"
                      containerClassName="w-20 h-16 rounded-[2px]"
                    />
                  )}
                  <input
                    ref={catFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleFileUploadForCategory(f);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => catFileInputRef.current?.click()}
                    disabled={uploadingImage}
                    className="inline-flex items-center gap-2 h-[40px] px-3.5 border border-[#174B36] text-[#174B36] text-[12px] font-medium rounded-[2px] cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>{uploadingImage ? 'Uploading...' : 'Upload'}</span>
                  </button>
                  <select
                    value={editingCatModal.image || ''}
                    onChange={(e) =>
                      setEditingCatModal({ ...editingCatModal, image: e.target.value })
                    }
                    className="h-[40px] px-3 text-[12px] bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px]"
                  >
                    <option value="">No photo</option>
                    {imageAssets.map((a) => (
                      <option key={a.id} value={a.url}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-[#F9F4EB] border-t border-[#DDD0BC] flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingCatModal(null)}
                className="min-h-[42px] px-4 border border-[#DDD0BC] text-[13px] rounded-[2px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveCategoryModal}
                className="min-h-[42px] px-6 bg-[#174B36] text-[#F4EBDD] text-[13px] font-medium rounded-[2px] cursor-pointer"
              >
                {isNewCat ? 'Create Category' : 'Apply Category Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
