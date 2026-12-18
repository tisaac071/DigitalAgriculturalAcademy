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
      <div className="page-heading">
        <div>
          <span className="eyebrow eyebrow-green">Academy marketplace</span>
          <h1>Farm shop</h1>
          <p>Find coffee, beans, seedlings and practical supplies from the academy community.</p>
        </div>
        {user?.role === Role.INSTRUCTOR && (
          <Link className="button button-outline" href="/instructor/shop">List a product</Link>
        )}
      </div>

      {query.error === "invalid" && <Notice tone="error">Check the order details and try again.</Notice>}
      {query.error === "unavailable" && <Notice tone="error">That product is no longer available. Refresh the shop and try another listing.</Notice>}
      {products.length ? (
        <div className="shop-grid">
          {products.map((product) => (
            <article className="panel shop-card" key={product.id}>
              {product.imageUrl ? (
                <div className="shop-image" style={{ backgroundImage: `url("${product.imageUrl}")` }} role="img" aria-label={product.title} />
              ) : (
                <div className="shop-image shop-image-placeholder" aria-hidden="true">🌱</div>
              )}
              <span className="pill">{categoryLabels[product.category]}</span>
              <h2>{product.title}</h2>
              <p className="muted shop-description">{product.description}</p>
              <div className="shop-product-meta">
                <strong>{formatPrice(product.priceCents, product.currency)}</strong>
                <span>Seller location: {product.sellerLocation}</span>
                {product.seller && <span>Listed by {product.seller.name}</span>}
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
              ) : (
                <Link className="button button-full" href="/login">Sign in to request this product</Link>
              )}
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
