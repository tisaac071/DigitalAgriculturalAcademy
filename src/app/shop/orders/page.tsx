import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { Notice } from "@/components/notice";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My shop orders" };
type OrdersPageProps = { searchParams: Promise<{ placed?: string }> };

export default async function ShopOrdersPage({ searchParams }: OrdersPageProps) {
  const [user, query] = await Promise.all([requireUser(), searchParams]);
  const orders = await db.shopOrder.findMany({
    where: { customerId: user.id },
    orderBy: { createdAt: "desc" },
    include: { items: true },
  });

  return (
    <div className="page-content narrow-content">
      <div className="page-heading">
        <div><span className="eyebrow eyebrow-green">Farm shop</span><h1>My order requests</h1><p>Track requests and follow up with the academy about delivery and payment.</p></div>
        <Link className="button button-outline" href="/shop">Browse the shop</Link>
      </div>
      {query.placed && <Notice>Your order request was received. No payment has been taken; the academy will contact you to confirm the order.</Notice>}
      {orders.length ? (
        <div className="request-list">
          {orders.map((order) => (
            <article className="panel request-card" key={order.id}>
              <div className="request-heading">
                <div><span className="pill">Order {order.id.slice(-8).toUpperCase()}</span><h2>{formatPrice(order.totalCents, order.currency)}</h2><p>{order.createdAt.toLocaleString()}</p></div>
                <span className="status-tag">{order.status.toLowerCase()}</span>
              </div>
              <div className="shop-order-items">
                {order.items.map((item) => (
                  <p key={item.id}><strong>{item.productTitle}</strong> · {item.quantity} × {formatPrice(item.unitPriceCents, order.currency)} · seller in {item.sellerLocation}</p>
                ))}
              </div>
              <div className="request-details"><span><strong>Phone:</strong> {order.phone}</span><span><strong>Delivery:</strong> {order.deliveryLocation}</span></div>
              {order.notes && <p className="request-notes">{order.notes}</p>}
              <p className="shop-payment-note">Payment is not collected through the shop yet.</p>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-panel">You have not requested any shop orders yet. <Link href="/shop">Browse products →</Link></div>
      )}
    </div>
  );
}
