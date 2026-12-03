import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { MapPin, Plus, Pencil, Trash2, MessageCircle, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ProductForm } from "@/components/ProductForm";
import { useAuth } from "@/lib/use-auth";
import { CONDITIONS, extractProductPhotoFile, formatPrice, sanitizeProductText, whatsappLink, mayEditProduct, mayHardDeleteProduct } from "@/lib/products";
import { listProducts, marketplaceAccount, deletedProducts, getDeletedProductPhoto, removeProduct, type Product } from "@/lib/products.functions";

const productsQuery = queryOptions({ queryKey: ["products"], queryFn: () => listProducts(), staleTime: 60000 });

function ProductPhoto({ product, index, alt, className }: { product: Product; index: number; alt: string; className: string }) {
  const fetchDeletedPhoto = useServerFn(getDeletedProductPhoto);
  const file = extractProductPhotoFile(product.photos[index] ?? "");
  const isDeleted = Boolean(product.deleted_at);
  const deletedPhoto = useQuery({
    queryKey: ["deleted-product-photo", product.id, file],
    queryFn: () => fetchDeletedPhoto({ data: { productId: product.id, photo: file ?? "" } }),
    enabled: isDeleted && Boolean(file),
    staleTime: 0,
  });
  const src = isDeleted ? deletedPhoto.data?.dataUrl : product.photoUrls[index];
  if (!src) return <div className={`${className} bg-muted`} aria-label={alt} />;
  return <img src={src} alt={alt} className={className} />;
}
const MARKETPLACE_ENABLED = false;

export const Route = createFileRoute("/marketplace")({
  head: () => ({ meta: [{ title: "Marketplace — Brauza Skate Co." }, { name: "description", content: "Marketplace temporariamente indisponível." }, { property: "og:title", content: "Marketplace — Brauza Skate Co." }, { property: "og:description", content: "Marketplace temporariamente indisponível." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context }) =>
    MARKETPLACE_ENABLED ? context.queryClient.ensureQueryData(productsQuery) : null,
  component: MarketplaceRoute,
});

function MarketplaceRoute() {
  if (MARKETPLACE_ENABLED) return <Marketplace />;

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      <ShoppingBag aria-hidden="true" className="size-10 text-primary" />
      <h1 className="text-display mt-5 text-3xl sm:text-4xl">
        Marketplace temporariamente indisponível
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Estamos preparando esta área. Enquanto isso, você pode continuar explorando os guias,
        treinos e pistas.
      </p>
      <Button asChild className="mt-6">
        <Link to="/">Voltar para a página inicial</Link>
      </Button>
    </main>
  );
}

function Marketplace() {
  const { user, loading } = useAuth(); const { data: products, refetch } = useSuspenseQuery(productsQuery);
  const accountFn = useServerFn(marketplaceAccount); const deletedFn = useServerFn(deletedProducts); const remove = useServerFn(removeProduct);
  const account = useQuery({ queryKey: ["marketplace-account", user?.id], queryFn: () => accountFn(), enabled: Boolean(user) });
  const [mode, setMode] = useState("all"); const [search, setSearch] = useState(""); const [editing, setEditing] = useState<Product | null | undefined>(undefined); const [selected, setSelected] = useState<Product | null>(null); const [photoIndex, setPhotoIndex] = useState(0); const [confirm, setConfirm] = useState<Product | null>(null); const [busy, setBusy] = useState(false);
  const deleted = useQuery({ queryKey: ["deleted-products", user?.id], queryFn: () => deletedFn(), enabled: Boolean(user && account.data?.admin && mode === "deleted") });
  async function refresh() { await refetch(); if (account.data?.admin && mode === "deleted") await deleted.refetch(); }
  const rows = (mode === "deleted" && account.data?.admin ? deleted.data ?? [] : products).filter(p => (mode !== "mine" || p.user_id === user?.id) && `${p.name} ${p.pickup_location}`.toLocaleLowerCase("pt-BR").includes(search.toLocaleLowerCase("pt-BR")));
  async function deleteConfirmed() { if (!confirm) return; setBusy(true); try { await remove({ data: { id: confirm.id, permanent: Boolean(confirm.deleted_at) } }); toast.success(confirm.deleted_at ? "Anúncio excluído definitivamente." : "Anúncio excluído."); setConfirm(null); setSelected(null); await refresh(); } catch(e) { toast.error(e instanceof Error ? e.message : "Erro ao excluir."); } finally { setBusy(false); } }
  return <main className="mx-auto min-h-screen max-w-6xl px-4 pb-20 pt-24"><div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6"><div><p className="text-sm text-primary">Brauza Skate Co.</p><h1 className="font-display text-5xl sm:text-6xl">Marketplace</h1></div>{user ? <Button onClick={() => setEditing(null)}><Plus className="size-4"/>Anunciar produto</Button> : <Button asChild disabled={loading}><Link to="/entrar">Entrar para anunciar</Link></Button>}</div>
    <div className="my-6 flex flex-wrap items-center gap-3"><div className="flex gap-1"><Button variant={mode === "all" ? "secondary" : "ghost"} onClick={() => setMode("all")}>Produtos</Button>{user && <Button variant={mode === "mine" ? "secondary" : "ghost"} onClick={() => setMode("mine")}>Meus anúncios</Button>}{account.data?.admin && <Button variant={mode === "deleted" ? "secondary" : "ghost"} onClick={() => setMode("deleted")}>Excluídos</Button>}</div><Input aria-label="Buscar produtos" className="w-full sm:ml-auto sm:w-72" maxLength={100} placeholder="Buscar produto ou cidade" value={search} onChange={e => setSearch(sanitizeProductText(e.target.value))}/></div>
    {deleted.isError && mode === "deleted" && <p role="alert" className="text-destructive">Não foi possível carregar os excluídos.</p>}
    {mode === "deleted" && deleted.isFetching ? <p>Carregando…</p> : rows.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{rows.map(p => <article key={p.id} className="overflow-hidden rounded-md border border-border bg-card"><Button variant="ghost" className="block h-auto w-full rounded-none p-0" aria-label={`Ver ${p.name}`} onClick={() => { setSelected(p); setPhotoIndex(0); }}><ProductPhoto product={p} index={0} alt={p.name} className="aspect-[4/3] w-full object-cover"/></Button><div className="space-y-3 p-4"><div className="flex items-start justify-between gap-3"><h2 className="text-xl font-semibold">{p.name}</h2><span className="shrink-0 text-lg font-semibold text-primary">{formatPrice(p.price_cents)}</span></div><p className="text-sm text-muted-foreground">{CONDITIONS[p.condition as keyof typeof CONDITIONS]}</p><p className="flex gap-2 text-sm"><MapPin className="size-4 shrink-0"/>{p.pickup_location}</p><div className="flex items-center justify-between gap-2"><Button variant="outline" onClick={() => { setSelected(p); setPhotoIndex(0); }}>Ver produto</Button><div className="flex gap-1">{mayEditProduct(p.user_id, user?.id, p.deleted_at) && <Button size="icon" variant="ghost" aria-label={`Editar ${p.name}`} title="Editar anúncio" onClick={() => setEditing(p)}><Pencil className="size-4"/></Button>}{(mayEditProduct(p.user_id, user?.id, p.deleted_at) || mayHardDeleteProduct(Boolean(account.data?.admin), p.deleted_at)) && <Button size="icon" variant="ghost" aria-label={`Excluir ${p.name}`} title="Excluir anúncio" onClick={() => setConfirm(p)}><Trash2 className="size-4"/></Button>}</div></div></div></article>)}</div> : <div className="flex min-h-64 flex-col items-center justify-center gap-3 border-y border-border text-center"><ShoppingBag className="size-10 text-primary"/><h2 className="text-xl">{search ? "Nenhum produto encontrado" : mode === "mine" ? "Você ainda não tem anúncios" : mode === "deleted" ? "Nenhum anúncio excluído" : "Ainda não há produtos anunciados"}</h2></div>}
    {editing !== undefined && user && <ProductForm key={editing?.id ?? "new"} product={editing} userId={user.id} onClose={() => setEditing(undefined)} onSaved={refresh}/>}
    <Dialog open={Boolean(selected)} onOpenChange={open => { if (!open) setSelected(null); }}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">{selected && <><DialogHeader><DialogTitle>{selected.name}</DialogTitle><DialogDescription>{CONDITIONS[selected.condition as keyof typeof CONDITIONS]}</DialogDescription></DialogHeader><ProductPhoto product={selected} index={photoIndex} alt={`${selected.name}, foto ${photoIndex + 1}`} className="aspect-[4/3] w-full rounded-md object-contain bg-muted"/><div className="flex gap-2">{selected.photos.map((path, i) => <Button key={path} variant={photoIndex === i ? "secondary" : "ghost"} className="size-16 p-1" aria-label={`Ver foto ${i + 1}`} onClick={() => setPhotoIndex(i)}><ProductPhoto product={selected} index={i} alt={`Foto ${i + 1}`} className="size-full object-cover"/></Button>)}</div><p className="text-2xl font-semibold text-primary">{formatPrice(selected.price_cents)}</p><p className="flex gap-2"><MapPin className="size-5 shrink-0"/>{selected.pickup_location}</p><p className="whitespace-pre-line">{selected.description}</p>{!selected.deleted_at && <Button asChild><a href={whatsappLink(selected.whatsapp, selected.name)} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4"/>Falar com anunciante no WhatsApp</a></Button>}</>}</DialogContent></Dialog>
    <Dialog open={Boolean(confirm)} onOpenChange={open => { if (!open && !busy) setConfirm(null); }}><DialogContent><DialogHeader><DialogTitle>{confirm?.deleted_at ? "Excluir definitivamente?" : "Excluir anúncio?"}</DialogTitle><DialogDescription>{confirm?.deleted_at ? "O produto e suas fotos serão removidos definitivamente." : "O anúncio sairá do marketplace. Apenas administradores poderão vê-lo."}</DialogDescription></DialogHeader><div className="flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={() => setConfirm(null)}>Cancelar</Button><Button variant="destructive" disabled={busy} onClick={deleteConfirmed}>{busy ? "Excluindo…" : "Confirmar exclusão"}</Button></div></DialogContent></Dialog>
  </main>;
}