import type { Metadata } from "next";
import { PaymentStatus } from "@prisma/client";
import { reviewPayment } from "@/app/actions/admin";
import { Notice } from "@/components/notice";
import { formatPrice } from "@/lib/format";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Payment review" };
type PaymentPageProps = { searchParams: Promise<{ error?: string; updated?: string }> };

export default async function AdminPaymentsPage({ searchParams }: PaymentPageProps) {
  const [query, payments] = await Promise.all([
    searchParams,
    db.payment.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        user: { select: { name: true, email: true } },
        course: { select: { title: true } },
        trainingRequest: { select: { topic: true } },
      },
    }),
  ]);
  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Finance operations</span><h1>Payment review</h1><p>Review manually confirmed payments. Course access is granted when a course payment is marked successful.</p></div></div>
      {query.updated && <Notice>Payment status saved.</Notice>}
      {query.error === "reference" && <Notice tone="error">That provider reference is already attached to another payment.</Notice>}
      {query.error && query.error !== "reference" && <Notice tone="error">The payment update could not be completed.</Notice>}
      {payments.length ? <div className="request-list">{payments.map((payment) => <article className="panel request-card" key={payment.id}>
        <div className="request-heading"><div><span className="pill">{payment.course?.title ?? payment.trainingRequest?.topic ?? "Manual payment"}</span><h2>{formatPrice(payment.amountCents, payment.currency)}</h2><p>{payment.user.name} · <a href={`mailto:${payment.user.email}`}>{payment.user.email}</a></p></div><span className="status-tag">{payment.status}</span></div>
        <div className="request-details"><span><strong>Reference:</strong> {payment.id}</span><span><strong>Provider:</strong> {payment.provider}</span><span><strong>Created:</strong> {payment.createdAt.toLocaleString()}</span>{payment.providerReference && <span><strong>Provider ref:</strong> {payment.providerReference}</span>}</div>
        {payment.status !== PaymentStatus.REFUNDED && <form action={reviewPayment} className="role-form">
          <input type="hidden" name="paymentId" value={payment.id} />
          <label className="field"><span>Decision</span><select className="input" name="status" defaultValue={payment.status === PaymentStatus.SUCCEEDED ? PaymentStatus.REFUNDED : PaymentStatus.SUCCEEDED}><option value={PaymentStatus.SUCCEEDED}>Payment received</option><option value={PaymentStatus.FAILED}>Payment not received</option><option value={PaymentStatus.REFUNDED}>Refunded</option></select></label>
          <label className="field"><span>Provider or receipt reference</span><input className="input" name="providerReference" maxLength={200} defaultValue={payment.providerReference ?? ""} /></label>
          <button className="button button-outline button-small" type="submit">Save payment status</button>
        </form>}
      </article>)}</div> : <div className="empty-panel">No payment requests have been recorded.</div>}
    </div>
  );
}
