import { useState, useEffect, useRef } from "react";
import { Plus, Pencil, Trash2, ChevronDown, ChevronUp, ToggleLeft, ToggleRight, Image } from "lucide-react";
import { menuApi }     from "../../api/client";
import { toast }       from "../../stores/toastStore";
import { Button }      from "../../components/ui/Button";
import { Input }       from "../../components/ui/Input";
import { Badge }       from "../../components/ui/Badge";
import { Spinner }     from "../../components/ui/Spinner";
import { Modal }       from "../../components/ui/Modal";
import { EmptyState }  from "../../components/ui/EmptyState";
import clsx from "clsx";

// ── Category Form ────────────────────────────────────────────────────────────

function CategoryForm({ initial, onSave, onCancel }) {
  const [form, setForm]     = useState({ name: "", display_order: 0, is_visible: true, ...initial });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { setErrors({ name: "نام دسته‌بندی الزامی است" }); return; }
    setSaving(true);
    try {
      await onSave({ ...form, display_order: Number(form.display_order) });
    } catch (err) {
      if (err.data) setErrors(err.data);
      else toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input label="نام دسته‌بندی" value={form.name} onChange={set("name")} error={errors.name} placeholder="مثلاً: نوشیدنی گرم" />
      <Input label="ترتیب نمایش" type="number" min="0" value={form.display_order} onChange={set("display_order")} hint="عدد کمتر = اول نمایش داده می‌شود" />
      <label className="flex items-center gap-3 cursor-pointer">
        <button type="button" onClick={() => setForm((f) => ({ ...f, is_visible: !f.is_visible }))}
          className={clsx("w-10 h-6 rounded-full transition-colors relative", form.is_visible ? "bg-primary-500" : "bg-stone-300 dark:bg-gray-600")}>
          <span className={clsx("absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all", form.is_visible ? "start-4" : "start-0.5")} />
        </button>
        <span className="text-sm text-gray-700 dark:text-gray-300">نمایش در منو</span>
      </label>
      <div className="flex gap-3 pt-2">
        <Button type="submit" isLoading={saving} className="flex-1">ذخیره</Button>
        <Button type="button" variant="secondary" onClick={onCancel} className="flex-1">لغو</Button>
      </div>
    </form>
  );
}

// ── Size Row ─────────────────────────────────────────────────────────────────

function SizeRow({ size, itemSlug, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm]       = useState({ name: size.name, price: size.price, is_available: size.is_available, display_order: size.display_order });
  const [saving, setSaving]   = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const updated = await menuApi.updateSize(itemSlug, size.id, { ...form, price: Number(form.price), display_order: Number(form.display_order) });
      onUpdate(updated);
      setEditing(false);
      toast.success("سایز به‌روز شد");
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  if (editing) {
    return (
      <div className="flex gap-2 items-end flex-wrap p-2 rounded-lg bg-stone-50 dark:bg-gray-800">
        <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          placeholder="نام سایز" className="flex-1 min-w-24 text-sm px-2 py-1.5 rounded-lg border border-stone-200 dark:border-gray-700 bg-white dark:bg-gray-900 focus:outline-none focus:ring-1 focus:ring-primary-500" />
        <input value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
          type="number" placeholder="قیمت (تومان)" className="w-32 text-sm px-2 py-1.5 rounded-lg border border-stone-200 dark:border-gray-700 bg-white dark:bg-gray-900 focus:outline-none focus:ring-1 focus:ring-primary-500" />
        <input value={form.display_order} onChange={(e) => setForm((f) => ({ ...f, display_order: e.target.value }))}
          type="number" placeholder="ترتیب" className="w-16 text-sm px-2 py-1.5 rounded-lg border border-stone-200 dark:border-gray-700 bg-white dark:bg-gray-900 focus:outline-none focus:ring-1 focus:ring-primary-500" />
        <Button size="sm" onClick={save} isLoading={saving}>ذخیره</Button>
        <Button size="sm" variant="secondary" onClick={() => setEditing(false)}>لغو</Button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-stone-50 dark:hover:bg-gray-800 group">
      <div className="flex items-center gap-3">
        <span className="text-sm text-gray-700 dark:text-gray-300">{form.name}</span>
        <span className="text-sm font-medium text-primary-600 dark:text-primary-400">{Number(form.price).toLocaleString("fa-IR")} ت</span>
        {!form.is_available && <Badge variant="danger" className="text-xs">ناموجود</Badge>}
      </div>
      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button onClick={() => setEditing(true)} className="p-1 text-gray-400 hover:text-primary-500 transition-colors">
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => onDelete(size.id)} className="p-1 text-gray-400 hover:text-red-500 transition-colors">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

// ── Item Form ────────────────────────────────────────────────────────────────

function ItemForm({ initial, categories, onSave, onCancel }) {
  const [form, setForm] = useState({
    name: "", description: "", base_price: "", is_available: true, is_visible: true,
    category: categories[0]?.id ?? "",
    ...initial,
    category: initial?.category?.id ?? categories[0]?.id ?? "",
  });
  const [imageFile, setImageFile] = useState(null);
  const [preview,   setPreview]   = useState(initial?.image || null);
  const [errors,    setErrors]    = useState({});
  const [saving,    setSaving]    = useState(false);
  const fileRef = useRef();

  const set    = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggle = (k) => () => setForm((f) => ({ ...f, [k]: !f[k] }));

  const handleImage = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImageFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim())    errs.name       = "نام آیتم الزامی است";
    if (!form.category)       errs.category   = "دسته‌بندی الزامی است";
    if (!form.base_price || Number(form.base_price) <= 0) errs.base_price = "قیمت باید بزرگتر از صفر باشد";
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("name",         form.name);
      fd.append("description",  form.description);
      fd.append("base_price",   form.base_price);
      fd.append("category",     form.category);
      fd.append("is_available", form.is_available);
      fd.append("is_visible",   form.is_visible);
      if (imageFile) fd.append("image", imageFile);
      await onSave(fd);
    } catch (err) {
      if (err.data) setErrors(err.data);
      else toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Image upload */}
      <div>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300 block mb-1.5">تصویر آیتم</label>
        <div
          onClick={() => fileRef.current?.click()}
          className="relative aspect-video rounded-xl border-2 border-dashed border-stone-200 dark:border-gray-700 bg-stone-50 dark:bg-gray-800 flex items-center justify-center cursor-pointer hover:border-primary-400 transition-colors overflow-hidden"
        >
          {preview ? (
            <img src={preview} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="text-center">
              <Image className="w-8 h-8 text-stone-300 dark:text-gray-600 mx-auto mb-1" />
              <p className="text-xs text-gray-400">کلیک کنید یا عکس را اینجا بکشید</p>
            </div>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" onChange={handleImage} className="hidden" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Input label="نام آیتم" value={form.name} onChange={set("name")} error={errors.name} placeholder="مثلاً: لاته" containerClassName="col-span-2" />
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">دسته‌بندی</label>
          <select value={form.category} onChange={set("category")}
            className="w-full rounded-xl border border-stone-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {errors.category && <p className="text-xs text-red-500">{errors.category}</p>}
        </div>
        <Input label="قیمت پایه (تومان)" type="number" min="1" value={form.base_price} onChange={set("base_price")} error={errors.base_price} placeholder="مثلاً: 75000" />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">توضیحات</label>
        <textarea value={form.description} onChange={set("description")} rows={2} placeholder="توضیح کوتاه..."
          className="w-full rounded-xl border border-stone-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary-500" />
      </div>

      <div className="flex gap-6">
        {[["is_available", "موجود است"], ["is_visible", "نمایش در منو"]].map(([k, label]) => (
          <label key={k} className="flex items-center gap-2 cursor-pointer">
            <button type="button" onClick={toggle(k)}
              className={clsx("w-10 h-6 rounded-full transition-colors relative shrink-0", form[k] ? "bg-primary-500" : "bg-stone-300 dark:bg-gray-600")}>
              <span className={clsx("absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all", form[k] ? "start-4" : "start-0.5")} />
            </button>
            <span className="text-sm text-gray-700 dark:text-gray-300">{label}</span>
          </label>
        ))}
      </div>

      <div className="flex gap-3 pt-2">
        <Button type="submit" isLoading={saving} className="flex-1">ذخیره آیتم</Button>
        <Button type="button" variant="secondary" onClick={onCancel} className="flex-1">لغو</Button>
      </div>
    </form>
  );
}

// ── Item Row (expandable with sizes) ─────────────────────────────────────────

function ItemRow({ item, categories, onEdit, onDelete, onRefresh }) {
  const [expanded,   setExpanded]   = useState(false);
  const [sizes,      setSizes]      = useState(item.sizes ?? []);
  const [newSize,    setNewSize]    = useState({ name: "", price: "", display_order: 0 });
  const [addingSize, setAddingSize] = useState(false);
  const [savingSize, setSavingSize] = useState(false);

  const handleAddSize = async () => {
    if (!newSize.name || !newSize.price) { toast.error("نام و قیمت سایز الزامی است"); return; }
    setSavingSize(true);
    try {
      const created = await menuApi.createSize(item.slug, { ...newSize, price: Number(newSize.price), display_order: Number(newSize.display_order) });
      setSizes((s) => [...s, created]);
      setNewSize({ name: "", price: "", display_order: 0 });
      setAddingSize(false);
      toast.success("سایز اضافه شد");
    } catch (err) { toast.error(err.message); }
    finally { setSavingSize(false); }
  };

  const handleDeleteSize = async (sizeId) => {
    if (!confirm("این سایز حذف شود؟")) return;
    try {
      await menuApi.deleteSize(item.slug, sizeId);
      setSizes((s) => s.filter((sz) => sz.id !== sizeId));
      toast.success("سایز حذف شد");
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div className="rounded-2xl border border-stone-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3">
        {/* Thumbnail */}
        <div className="w-12 h-12 rounded-xl overflow-hidden bg-stone-100 dark:bg-gray-800 shrink-0">
          {item.image
            ? <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
            : <div className="w-full h-full flex items-center justify-center text-xl">☕</div>
          }
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-gray-900 dark:text-white">{item.name}</span>
            {!item.is_visible   && <Badge variant="default">مخفی</Badge>}
            {!item.is_available && <Badge variant="danger">ناموجود</Badge>}
          </div>
          <div className="text-sm text-gray-500 dark:text-gray-400">
            {item.category?.name} · {Number(item.base_price).toLocaleString("fa-IR")} تومان
            {sizes.length > 0 && ` · ${sizes.length} سایز`}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button onClick={() => setExpanded((v) => !v)}
            className="p-1.5 rounded-lg text-gray-400 hover:bg-stone-100 dark:hover:bg-gray-800 transition-colors">
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          <button onClick={() => onEdit(item)}
            className="p-1.5 rounded-lg text-gray-400 hover:text-primary-500 hover:bg-stone-100 dark:hover:bg-gray-800 transition-colors">
            <Pencil className="w-4 h-4" />
          </button>
          <button onClick={() => onDelete(item)}
            className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-stone-100 dark:hover:bg-gray-800 transition-colors">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Sizes panel */}
      {expanded && (
        <div className="px-4 pb-4 border-t border-stone-100 dark:border-gray-800 pt-3 space-y-1 animate-fade-in">
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2">سایزها</p>
          {sizes.map((sz) => (
            <SizeRow key={sz.id} size={sz} itemSlug={item.slug}
              onUpdate={(upd) => setSizes((s) => s.map((x) => (x.id === upd.id ? upd : x)))}
              onDelete={handleDeleteSize} />
          ))}
          {addingSize ? (
            <div className="flex gap-2 items-end flex-wrap mt-2 p-2 rounded-lg bg-stone-50 dark:bg-gray-800">
              <input value={newSize.name} onChange={(e) => setNewSize((s) => ({ ...s, name: e.target.value }))}
                placeholder="نام سایز" className="flex-1 min-w-24 text-sm px-2 py-1.5 rounded-lg border border-stone-200 dark:border-gray-700 bg-white dark:bg-gray-900 focus:outline-none focus:ring-1 focus:ring-primary-500" />
              <input value={newSize.price} onChange={(e) => setNewSize((s) => ({ ...s, price: e.target.value }))}
                type="number" placeholder="قیمت" className="w-28 text-sm px-2 py-1.5 rounded-lg border border-stone-200 dark:border-gray-700 bg-white dark:bg-gray-900 focus:outline-none focus:ring-1 focus:ring-primary-500" />
              <input value={newSize.display_order} onChange={(e) => setNewSize((s) => ({ ...s, display_order: e.target.value }))}
                type="number" placeholder="ترتیب" className="w-16 text-sm px-2 py-1.5 rounded-lg border border-stone-200 dark:border-gray-700 bg-white dark:bg-gray-900 focus:outline-none focus:ring-1 focus:ring-primary-500" />
              <Button size="sm" onClick={handleAddSize} isLoading={savingSize}>افزودن</Button>
              <Button size="sm" variant="secondary" onClick={() => setAddingSize(false)}>لغو</Button>
            </div>
          ) : (
            <button onClick={() => setAddingSize(true)}
              className="flex items-center gap-1.5 text-sm text-primary-500 hover:text-primary-600 mt-1 transition-colors">
              <Plus className="w-3.5 h-3.5" /> افزودن سایز
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────

export default function MenuManagementPage() {
  const [tab,        setTab]        = useState("items");
  const [categories, setCategories] = useState([]);
  const [items,      setItems]      = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [modal,      setModal]      = useState(null); // { type: 'item'|'category', data: obj|null }

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cats, itms] = await Promise.all([menuApi.getCategories(), menuApi.getItems()]);
      setCategories(cats);
      setItems(itms);
    } catch { toast.error("خطا در بارگذاری داده‌ها"); }
    finally  { setLoading(false); }
  };

  useEffect(() => { loadAll(); }, []);

  // ── Category handlers
  const saveCategory = async (data) => {
    if (modal?.data) {
      const updated = await menuApi.updateCategory(modal.data.slug, data);
      setCategories((c) => c.map((x) => (x.id === updated.id ? updated : x)));
      toast.success("دسته‌بندی به‌روز شد");
    } else {
      const created = await menuApi.createCategory(data);
      setCategories((c) => [...c, created]);
      toast.success("دسته‌بندی اضافه شد");
    }
    setModal(null);
  };

  const deleteCategory = async (cat) => {
    if (!confirm(`دسته‌بندی «${cat.name}» حذف شود؟`)) return;
    try {
      await menuApi.deleteCategory(cat.slug);
      setCategories((c) => c.filter((x) => x.id !== cat.id));
      toast.success("دسته‌بندی حذف شد");
    } catch (err) {
      toast.error(err.message.includes("PROTECT") ? "ابتدا آیتم‌های این دسته را جابجا کنید" : err.message);
    }
  };

  // ── Item handlers
  const saveItem = async (formData) => {
    if (modal?.data) {
      const updated = await menuApi.updateItem(modal.data.slug, formData);
      setItems((i) => i.map((x) => (x.id === updated.id ? updated : x)));
      toast.success("آیتم به‌روز شد");
    } else {
      const created = await menuApi.createItem(formData);
      setItems((i) => [...i, created]);
      toast.success("آیتم اضافه شد");
    }
    setModal(null);
  };

  const deleteItem = async (item) => {
    if (!confirm(`آیتم «${item.name}» حذف شود؟`)) return;
    try {
      await menuApi.deleteItem(item.slug);
      setItems((i) => i.filter((x) => x.id !== item.id));
      toast.success("آیتم حذف شد");
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">مدیریت منو</h1>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-stone-100 dark:bg-gray-800 rounded-xl mb-6 w-fit">
        {[["items", "آیتم‌ها"], ["categories", "دسته‌بندی‌ها"]].map(([v, l]) => (
          <button key={v} onClick={() => setTab(v)}
            className={clsx("px-5 py-2 rounded-lg text-sm font-medium transition-all",
              tab === v ? "bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-sm" : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200")}>
            {l}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Spinner size="lg" className="text-primary-500" /></div>
      ) : (
        <>
          {/* Items tab */}
          {tab === "items" && (
            <div className="space-y-3">
              <div className="flex justify-end">
                <Button size="sm" onClick={() => setModal({ type: "item", data: null })}>
                  <Plus className="w-4 h-4" /> آیتم جدید
                </Button>
              </div>
              {items.length === 0 ? (
                <EmptyState icon="menu" title="هنوز آیتمی اضافه نشده" action={
                  <Button size="sm" onClick={() => setModal({ type: "item", data: null })}>افزودن اولین آیتم</Button>
                } />
              ) : (
                items.map((item) => (
                  <ItemRow key={item.id} item={item} categories={categories}
                    onEdit={(i) => setModal({ type: "item", data: i })}
                    onDelete={deleteItem}
                    onRefresh={loadAll} />
                ))
              )}
            </div>
          )}

          {/* Categories tab */}
          {tab === "categories" && (
            <div className="space-y-3">
              <div className="flex justify-end">
                <Button size="sm" onClick={() => setModal({ type: "category", data: null })}>
                  <Plus className="w-4 h-4" /> دسته‌بندی جدید
                </Button>
              </div>
              {categories.length === 0 ? (
                <EmptyState icon="menu" title="هنوز دسته‌بندی‌ای وجود ندارد" />
              ) : (
                <div className="rounded-2xl border border-stone-200 dark:border-gray-800 overflow-hidden divide-y divide-stone-100 dark:divide-gray-800">
                  {categories.map((cat) => (
                    <div key={cat.id} className="flex items-center justify-between px-4 py-3 bg-white dark:bg-gray-900 hover:bg-stone-50 dark:hover:bg-gray-800 transition-colors">
                      <div className="flex items-center gap-3">
                        <span className="font-medium text-gray-900 dark:text-white">{cat.name}</span>
                        <span className="text-xs text-gray-400 dark:text-gray-500">ترتیب: {cat.display_order}</span>
                        {!cat.is_visible && <Badge variant="default">مخفی</Badge>}
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => setModal({ type: "category", data: cat })}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-primary-500 hover:bg-stone-100 dark:hover:bg-gray-800 transition-colors">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => deleteCategory(cat)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-stone-100 dark:hover:bg-gray-800 transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Modals */}
      <Modal
        isOpen={modal?.type === "category"}
        onClose={() => setModal(null)}
        title={modal?.data ? "ویرایش دسته‌بندی" : "دسته‌بندی جدید"}
        size="sm"
      >
        <CategoryForm
          initial={modal?.data}
          onSave={saveCategory}
          onCancel={() => setModal(null)}
        />
      </Modal>

      <Modal
        isOpen={modal?.type === "item"}
        onClose={() => setModal(null)}
        title={modal?.data ? `ویرایش: ${modal.data.name}` : "آیتم جدید"}
        size="lg"
      >
        <ItemForm
          initial={modal?.data}
          categories={categories}
          onSave={saveItem}
          onCancel={() => setModal(null)}
        />
      </Modal>
    </div>
  );
}
