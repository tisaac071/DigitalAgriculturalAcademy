import type { Metadata } from "next";
import Link from "next/link";
import { Role, ShopCategory, ShopListingStatus } from "@prisma/client";
import { placeShopOrder } from "@/app/actions/shop";
import { Notice } from "@/components/notice";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Farm shop" };

const categoryLabels: Record<ShopCategory, string> = {
  COFFEE: "Coffee",
  COFFEE_BEANS: "Coffee beans",
  SUPPLIES: "Farm supplies",
  SEEDLINGS: "Seedlings",
  OTHER: "Other",
};

type ShopPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const [user, query, products] = await Promise.all([
    getCurrentUser(),
    searchParams,
    db.shopProduct.findMany({
      where: { status: ShopListingStatus.APPROVED },
      orderBy: [{ category: "asc" }, { createdAt: "desc" }],
      include: { seller: { select: { name: true } } },
    }),
  ]);

  return (
    <div className="page-content">
      <section className="farm-shop-banner">
        <div className="farm-shop-banner-copy">
          <div className="farm-shop-banner-heading"><span className="farm-shop-banner-kicker">Academy marketplace</span><h1>Good things, grown close to home.</h1></div>
          <div className="farm-shop-banner-subline"><p>Shop coffee, seedlings and farm supplies offered by instructors and growers in our community.</p>
          <div className="farm-shop-banner-bottom"><span className="shop-available-count"><strong>{products.length}</strong> {products.length === 1 ? "product" : "products"} available</span>
            {user?.role === Role.INSTRUCTOR && <Link href="/instructor/shop" className="farm-shop-banner-link">List a product <span aria-hidden="true">↗</span></Link>}
          </div></div>
        </div>
        <div className="farm-shop-banner-art" aria-hidden="true"><span>✳</span><i /><b /></div>
      </section>

      {query.error === "invalid" && <Notice tone="error">Check the order details and try again.</Notice>}
      {query.error === "unavailable" && <Notice tone="error">That product is no longer available. Refresh the shop and try another listing.</Notice>}
      {products.length ? (
        <div className="shop-grid">
          {products.map((product) => (
            <article className="shop-card" key={product.id}>
              <div className="shop-card-visual">
                {product.imageUrl ? (
                  <div className="shop-image" style={{ backgroundImage: `url("${product.imageUrl}")` }} role="img" aria-label={product.title} />
                ) : (
                  <div className="shop-image shop-image-placeholder" aria-hidden="true"><span>✳</span><small>Grown with care</small></div>
                )}
                <span className="shop-category-tag">{categoryLabels[product.category]}</span>
              </div>
              <div className="shop-card-content">
              <div className="shop-product-heading"><h2>{product.title}</h2><strong className="shop-price">{formatPrice(product.priceCents, product.currency)}</strong></div>
              <p className="muted shop-description">{product.description}</p>
              <div className="shop-product-meta">
                <span><i aria-hidden="true">⌖</i>{product.sellerLocation}</span>
                {product.seller && <span><i aria-hidden="true">♧</i>From {product.seller.name}</span>}
              </div>
              <details className="shop-order-details">
                <summary>View product details <span aria-hidden="true">＋</span></summary>
                <div className="shop-expanded-details">
                  <span className="shop-detail-label">About this product</span>
                  <p>{product.description}</p>
                  <dl>
                    <div><dt>Category</dt><dd>{categoryLabels[product.category]}</dd></div>
                    <div><dt>Price</dt><dd>{formatPrice(product.priceCents, product.currency)}</dd></div>
                    <div><dt>Seller location</dt><dd>{product.sellerLocation}</dd></div>
                    {product.seller && <div><dt>Sold by</dt><dd>{product.seller.name}</dd></div>}
                  </dl>
                </div>
                {user ? (
                  <form action={placeShopOrder} className="shop-order-form">
                  <input type="hidden" name="productId" value={product.id} />
                  <label className="field"><span>Quantity</span><input className="input" type="number" name="quantity" min="1" max="100" defaultValue="1" required /></label>
                  <label className="field"><span>Phone number</span><input className="input" type="tel" name="phone" autoComplete="tel" minLength={5} maxLength={40} required /></label>
                  <label className="field"><span>Delivery location</span><input className="input" name="deliveryLocation" defaultValue={user.location ?? ""} minLength={3} maxLength={250} required /></label>
                  <label className="field"><span>Order note <small>(optional)</small></span><input className="input" name="notes" maxLength={1000} /></label>
                  <button className="button button-full" type="submit">Request this order</button>
                  </form>
                ) : <Link className="shop-request-link" href="/login">Sign in to request <span aria-hidden="true">→</span></Link>}
              </details>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-panel">The shop is getting ready. Approved products will appear here.</div>
      )}
      <p className="shop-payment-note">Orders are requests only. No payment is collected yet; the academy will contact you to confirm availability, delivery and payment.</p>
    </div>
  );
}
