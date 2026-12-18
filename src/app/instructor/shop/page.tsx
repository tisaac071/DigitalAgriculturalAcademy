import type { Metadata } from "next";
import { Role, ShopCategory } from "@prisma/client";
import { submitShopListing } from "@/app/actions/shop";
import { Notice } from "@/components/notice";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Instructor shop listings" };

const categoryLabels: Record<ShopCategory, string> = {
  COFFEE: "Coffee",
  COFFEE_BEANS: "Coffee beans",
  SUPPLIES: "Farm supplies",
  SEEDLINGS: "Seedlings",
  OTHER: "Other",
};

type InstructorShopProps = {
  searchParams: Promise<{ error?: string; submitted?: string }>;
};

export default async function InstructorShopPage({ searchParams }: InstructorShopProps) {
  const [instructor, query] = await Promise.all([
    requireRole(Role.INSTRUCTOR),
    searchParams,
  ]);
  const products = await db.shopProduct.findMany({
    where: { sellerId: instructor.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="page-content narrow-content">
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Instructor marketplace</span><h1>Your shop listings</h1><p>Submit products with a price and seller location. Listings appear in the public shop only after administrator approval.</p></div></div>
      {query.submitted && <Notice>Your listing was submitted for administrator approval.</Notice>}
      {query.error && <Notice tone="error">Check the required listing details and try again.</Notice>}
      <form className="panel editor-form" action={submitShopListing}>
        <h2>Submit a product</h2>
        <div className="form-grid">
          <label className="field"><span>Product name</span><input className="input" name="title" minLength={3} maxLength={160} required /></label>
          <label className="field"><span>Category</span><select className="input" name="category" defaultValue={ShopCategory.COFFEE_BEANS}>{Object.values(ShopCategory).map((category) => <option value={category} key={category}>{categoryLabels[category]}</option>)}</select></label>
          <label className="field"><span>Price <small>(UGX)</small></span><input className="input" type="number" name="priceCents" min="1" max="200000" step="1" required /><small>Enter the price in shillings; the system stores it in minor units.</small></label>
          <label className="field"><span>Seller location</span><input className="input" name="sellerLocation" minLength={2} maxLength={160} required /></label>
          <input type="hidden" name="currency" value="UGX" />
          <label className="field field-full"><span>Description</span><textarea className="input" name="description" rows={4} minLength={20} maxLength={3000} required /></label>
          <label className="field field-full"><span>Product image URL <small>(optional)</small></span><input className="input" type="url" name="imageUrl" maxLength={1000} placeholder="https://" /></label>
          <div className="field-full"><button className="button" type="submit">Submit listing for review</button></div>
        </div>
      </form>
      <section className="section">
        <div className="section-heading"><div><h2>Listing history</h2><p>Track administrator decisions on your products.</p></div></div>
        {products.length ? (
          <div className="request-list">
            {products.map((product) => (
              <article className="panel request-card" key={product.id}>
                <div className="request-heading"><div><span className="pill">{categoryLabels[product.category]}</span><h2>{product.title}</h2><p>{formatPrice(product.priceCents, product.currency)} · {product.sellerLocation}</p></div><span className={`status-tag ${product.status === "PENDING" ? "status-draft" : ""}`}>{product.status.toLowerCase()}</span></div>
                <p className="muted">{product.description}</p>
              </article>
            ))}
          </div>
        ) : <div className="empty-panel">You have not submitted any shop products yet.</div>}
      </section>
    </div>
  );
}
