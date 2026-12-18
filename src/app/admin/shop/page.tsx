import type { Metadata } from "next";
import { ShopCategory, ShopListingStatus } from "@prisma/client";
import { createShopProduct, reviewShopProduct, updateShopProduct } from "@/app/actions/shop";
import { Notice } from "@/components/notice";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Shop products" };
type ShopAdminProps = { searchParams: Promise<{ error?: string; reviewed?: string; saved?: string }> };

const categoryLabels: Record<ShopCategory, string> = {
  COFFEE: "Coffee",
  COFFEE_BEANS: "Coffee beans",
  SUPPLIES: "Farm supplies",
  SEEDLINGS: "Seedlings",
  OTHER: "Other",
};

export default async function AdminShopPage({ searchParams }: ShopAdminProps) {
  const [query, products] = await Promise.all([
    searchParams,
    db.shopProduct.findMany({
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      include: {
        seller: { select: { name: true, email: true } },
        reviewedBy: { select: { name: true } },
      },
    }),
  ]);

  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Shop administration</span><h1>Shop products</h1><p>Publish academy products, review instructor listings and manage the public catalog.</p></div></div>
      {query.saved && <Notice>Shop product saved.</Notice>}
      {query.reviewed && <Notice>Listing review saved.</Notice>}
      {query.error && <Notice tone="error">The product could not be saved. Check the listing details and try again.</Notice>}

      <form className="panel editor-form shop-admin-create" action={createShopProduct}>
        <h2>Add an academy product</h2>
        <div className="form-grid">
          <label className="field"><span>Product name</span><input className="input" name="title" minLength={3} maxLength={160} required /></label>
          <label className="field"><span>Category</span><select className="input" name="category" defaultValue={ShopCategory.COFFEE_BEANS}>{Object.values(ShopCategory).map((category) => <option value={category} key={category}>{categoryLabels[category]}</option>)}</select></label>
          <label className="field"><span>Price <small>(UGX)</small></span><input className="input" type="number" name="priceCents" min="1" max="200000" step="1" required /></label>
          <label className="field"><span>Seller location</span><input className="input" name="sellerLocation" minLength={2} maxLength={160} required /></label>
          <input type="hidden" name="currency" value="UGX" />
          <label className="field field-full"><span>Description</span><textarea className="input" name="description" rows={4} minLength={20} maxLength={3000} required /></label>
          <label className="field field-full"><span>Product image URL <small>(optional)</small></span><input className="input" type="url" name="imageUrl" maxLength={1000} placeholder="https://" /></label>
          <div className="field-full"><button className="button" type="submit">Add and publish product</button></div>
        </div>
      </form>

      <section className="section">
        <div className="section-heading"><div><h2>Catalog and instructor submissions</h2><p>{products.filter((product) => product.status === ShopListingStatus.PENDING).length} listing(s) awaiting review.</p></div></div>
        {products.length ? (
          <div className="request-list">
            {products.map((product) => (
              <article className="panel request-card" key={product.id}>
                <div className="request-heading"><div><span className="pill">{categoryLabels[product.category]}</span><h2>{product.title}</h2><p>{product.seller ? <>Instructor: {product.seller.name} · <a href={`mailto:${product.seller.email}`}>{product.seller.email}</a></> : "Academy listing"} · {product.sellerLocation}</p></div><span className={`status-tag ${product.status === ShopListingStatus.PENDING ? "status-draft" : ""}`}>{product.status.toLowerCase()}</span></div>
                {product.seller && <p className="shop-review-meta">Submitted {product.createdAt.toLocaleString()}{product.reviewedBy ? ` · reviewed by ${product.reviewedBy.name}` : ""}</p>}
                <form action={updateShopProduct} className="editor-form shop-admin-edit">
                  <input type="hidden" name="productId" value={product.id} />
                  <div className="form-grid">
                    <label className="field"><span>Product name</span><input className="input" name="title" defaultValue={product.title} minLength={3} maxLength={160} required /></label>
                    <label className="field"><span>Category</span><select className="input" name="category" defaultValue={product.category}>{Object.values(ShopCategory).map((category) => <option value={category} key={category}>{categoryLabels[category]}</option>)}</select></label>
                    <label className="field"><span>Price <small>(UGX)</small></span><input className="input" type="number" name="priceCents" min="1" max="200000" step="1" defaultValue={product.priceCents / 100} required /></label>
                    <label className="field"><span>Currency</span><input className="input" name="currency" defaultValue={product.currency} minLength={3} maxLength={3} required /></label>
                    <label className="field"><span>Seller location</span><input className="input" name="sellerLocation" defaultValue={product.sellerLocation} minLength={2} maxLength={160} required /></label>
                    <label className="field"><span>Product image URL <small>(optional)</small></span><input className="input" type="url" name="imageUrl" defaultValue={product.imageUrl ?? ""} maxLength={1000} /></label>
                    <label className="field field-full"><span>Description</span><textarea className="input" name="description" defaultValue={product.description} rows={4} minLength={20} maxLength={3000} required /></label>
                    <div className="field-full"><button className="button button-outline button-small" type="submit">Save product details</button></div>
                  </div>
                </form>
                <div className="application-actions">
                  {product.status !== ShopListingStatus.APPROVED && <form action={reviewShopProduct}><input type="hidden" name="productId" value={product.id} /><input type="hidden" name="status" value={ShopListingStatus.APPROVED} /><button className="button" type="submit">Approve and publish</button></form>}
                  {product.status === ShopListingStatus.PENDING && <form action={reviewShopProduct}><input type="hidden" name="productId" value={product.id} /><input type="hidden" name="status" value={ShopListingStatus.REJECTED} /><button className="button button-outline" type="submit">Decline listing</button></form>}
                  {product.status === ShopListingStatus.APPROVED && <form action={reviewShopProduct}><input type="hidden" name="productId" value={product.id} /><input type="hidden" name="status" value={ShopListingStatus.ARCHIVED} /><button className="button button-outline" type="submit">Archive listing</button></form>}
                </div>
                <p><strong>{formatPrice(product.priceCents, product.currency)}</strong></p>
              </article>
            ))}
          </div>
        ) : <div className="empty-panel">No shop products yet. Add an academy product or review instructor submissions here.</div>}
      </section>
    </div>
  );
}
