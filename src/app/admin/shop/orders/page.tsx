import type { Metadata } from "next";
import { ShopOrderStatus } from "@prisma/client";
import { updateShopOrderStatus } from "@/app/actions/shop";
import { Notice } from "@/components/notice";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Shop order requests" };
type ShopOrdersAdminProps = { searchParams: Promise<{ error?: string; updated?: string }> };

export default async function AdminShopOrdersPage({ searchParams }: ShopOrdersAdminProps) {
  const [query, orders] = await Promise.all([
    searchParams,
    db.shopOrder.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { name: true, email: true } },
        items: true,
      },
    }),
  ]);

  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Shop administration</span><h1>Order requests</h1><p>Review customer requests and coordinate availability, delivery and payment offline.</p></div></div>
      {query.updated && <Notice>Order status updated.</Notice>}
      {query.error && <Notice tone="error">The order could not be updated.</Notice>}
      {orders.length ? (
        <div className="request-list">
          {orders.map((order) => (
            <article className="panel request-card" key={order.id}>
              <div className="request-heading"><div><span className="pill">Order {order.id.slice(-8).toUpperCase()}</span><h2>{formatPrice(order.totalCents, order.currency)}</h2><p>{order.customer.name} · <a href={`mailto:${order.customer.email}`}>{order.customer.email}</a></p></div><span className="status-tag">{order.status.toLowerCase()}</span></div>
              <div className="shop-order-items">
                {order.items.map((item) => <p key={item.id}><strong>{item.productTitle}</strong> · {item.quantity} × {formatPrice(item.unitPriceCents, order.currency)} · seller location {item.sellerLocation}</p>)}
              </div>
              <div className="request-details"><span><strong>Phone:</strong> {order.phone}</span><span><strong>Delivery:</strong> {order.deliveryLocation}</span><span><strong>Placed:</strong> {order.createdAt.toLocaleString()}</span></div>
              {order.notes && <p className="request-notes">{order.notes}</p>}
              <form action={updateShopOrderStatus} className="role-form">
                <input type="hidden" name="orderId" value={order.id} />
                <label className="field"><span>Request status</span><select className="input" name="status" defaultValue={order.status}>{Object.values(ShopOrderStatus).map((status) => <option value={status} key={status}>{status.toLowerCase()}</option>)}</select></label>
                <button className="button button-outline button-small" type="submit">Save status</button>
              </form>
              <p className="shop-payment-note">Payment is not collected through the shop yet.</p>
            </article>
          ))}
        </div>
      ) : <div className="empty-panel">There are no shop order requests.</div>}
    </div>
  );
}
