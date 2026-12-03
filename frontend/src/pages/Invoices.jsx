import React, { useEffect, useState } from 'react';
import { Download, Plus, Clock, CreditCard, FileText, Trash2 } from 'lucide-react';
import Navbar from '../components/Navbar';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { trackEvent } from '../services/analytics';
import { usePagedList, fetchOptions } from '../hooks/usePagedList';
import { Button, Card, EmptyState, Field, LoadMore, Modal, StatusPill, inr, useFeedback } from '../components/ui';
import { WakingNote, LoadError, CardListSkeleton, useSlowLoading } from '../components/LoadingStates';

const STATUS_TONE = { PAID: 'forest', SENT: 'brass', OVERDUE: 'rust', DRAFT: 'neutral' };
const STATUS_LABEL = { PAID: 'Paid', SENT: 'Sent', OVERDUE: 'Overdue', DRAFT: 'Draft' };
const SAC_CODES = [
  { id: 'SAC_998314', label: '998314 · IT design & development' },
  { id: 'SAC_998313', label: '998313 · IT consulting & support' },
  { id: 'SAC_998315', label: '998315 · Hosting & infrastructure' },
];
const blankLine = () => ({ description: '', quantity: 1, unitPrice: 0, sacCode: 'SAC_998314' });

function taxOf(inv) {
  const isIgst = Number(inv.igst) > 0;
  const value = isIgst ? Number(inv.igst) : (Number(inv.cgst) || 0) + (Number(inv.sgst) || 0);
  return { value, label: value > 0 ? (isIgst ? 'IGST 18%' : 'CGST + SGST 18%') : 'No GST' };
}

function useRazorpay(enabled) {
  useEffect(() => {
    if (!enabled || document.getElementById('razorpay-sdk')) return;
    const script = document.createElement('script');
    script.id = 'razorpay-sdk';
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    document.body.appendChild(script);
  }, [enabled]);
}

export default function Invoices() {
  const { user } = useAuth();
  const isClient = user?.role === 'CLIENT';
  const isOwner = user?.role === 'OWNER';
  const { toast } = useFeedback();
  const { items: invoices, total, hasNext, loading, loadingMore, error, reload, loadMore } = usePagedList('/invoices', { size: 25 });
  const slow = useSlowLoading(loading);
  const [projects, setProjects] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showUnbilledModal, setShowUnbilledModal] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [payingInvoiceId, setPayingInvoiceId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [newInvoice, setNewInvoice] = useState({ projectId: '', dueDate: '', lineItems: [{ ...blankLine(), description: 'Web development services', unitPrice: 50000 }] });
  useRazorpay(isClient);

  useEffect(() => {
    if (!isOwner) return;
    fetchOptions('/projects').then((list) => {
      setProjects(list);
      if (list[0]) {
        setNewInvoice((prev) => ({ ...prev, projectId: prev.projectId || list[0].id }));
        setSelectedProjectId((prev) => prev || list[0].id);
      }
    }).catch((err) => console.error(err));
  }, [isOwner]);

  const updateLine = (index, field, value) => setNewInvoice((inv) => ({
    ...inv,
    lineItems: inv.lineItems.map((line, i) => (i === index ? { ...line, [field]: field === 'description' || field === 'sacCode' ? value : Number(value) } : line)),
  }));
  const removeLine = (index) => setNewInvoice((inv) => ({ ...inv, lineItems: inv.lineItems.filter((_, i) => i !== index) }));
  const draftSubtotal = newInvoice.lineItems.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0), 0);

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/invoices', newInvoice);
      setShowModal(false);
      toast('Invoice created as a draft.');
      reload();
    } catch (err) {
      toast(err.response?.data?.message || 'Could not create the invoice.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateFromUnbilled = async (e) => {
    e.preventDefault();
    if (!selectedProjectId) return;
    setBusy(true);
    try {
      await api.post(`/invoices/generate-from-time/${selectedProjectId}`);
      setShowUnbilledModal(false);
      toast('Invoice drafted from unbilled time.');
      reload();
    } catch (err) {
      toast(err.response?.data?.message || 'No unbilled hours were found for this project.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRazorpayPayment = async (invoice) => {
    setPayingInvoiceId(invoice.id);
    try {
      trackEvent('Payment checkout started');
      const { data: order } = await api.post(`/payments/razorpay/create-order?invoiceId=${invoice.id}`);
      if (!window.Razorpay) throw new Error('The secure checkout could not be loaded. Refresh and try again.');
      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: user?.agencyName || 'Agency Suite',
        description: `Invoice ${invoice.invoiceNumber}`,
        order_id: order.orderId,
        prefill: { name: user?.name || invoice.clientName, email: user?.email || '' },
        theme: { color: '#1F4B43' },
        handler: async (response) => {
          try {
            await api.post('/payments/razorpay/verify', {
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
              invoiceId: invoice.id,
            });
            trackEvent('Payment completed');
            toast(`Payment received for ${invoice.invoiceNumber}. Thank you.`);
            reload();
          } catch {
            toast('We could not verify the payment signature. You have not been charged twice; contact the agency.', 'error');
          } finally {
            setPayingInvoiceId(null);
          }
        },
      });
      rzp.on('payment.failed', () => setPayingInvoiceId(null));
      rzp.open();
    } catch (err) {
      toast(err.response?.data?.message || err.message || 'Could not open checkout.', 'error');
      setPayingInvoiceId(null);
    }
  };

  const handleDownloadPdf = async (inv) => {
    try {
      const response = await api.get(`/invoices/${inv.id}/pdf`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${inv.invoiceNumber || `invoice-${inv.id}`}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast(err.response?.data?.message || 'Could not download the PDF.', 'error');
    }
  };

  const handleUpdateStatus = async (inv, status) => {
    try {
      await api.patch(`/invoices/${inv.id}/status?status=${status}`);
      toast(`${inv.invoiceNumber} marked ${STATUS_LABEL[status].toLowerCase()}.`);
      reload();
    } catch (err) {
      toast(err.response?.data?.message || 'Could not update the invoice.', 'error');
    }
  };

  const actions = (inv) => (
    <div className="flex items-center justify-end gap-1.5">
      {isClient && ['SENT', 'OVERDUE'].includes(inv.status) && (
        <Button variant="client" size="sm" onClick={() => handleRazorpayPayment(inv)} disabled={payingInvoiceId === inv.id}>
          <CreditCard className="size-3.5" aria-hidden="true" />{payingInvoiceId === inv.id ? 'Opening…' : 'Pay'}
        </Button>
      )}
      {isOwner && inv.status === 'DRAFT' && <Button variant="secondary" size="sm" onClick={() => handleUpdateStatus(inv, 'SENT')}>Mark sent</Button>}
      {isOwner && ['SENT', 'OVERDUE'].includes(inv.status) && <Button variant="secondary" size="sm" onClick={() => handleUpdateStatus(inv, 'PAID')}>Mark paid</Button>}
      <Button variant="ghost" size="sm" onClick={() => handleDownloadPdf(inv)} aria-label={`Download ${inv.invoiceNumber} as PDF`}>
        <Download className="size-3.5" aria-hidden="true" />PDF
      </Button>
    </div>
  );

  return (
    <div className="flex min-h-screen min-w-0 flex-1 flex-col bg-paper">
      <Navbar
        title="Invoices"
        description={isClient ? 'Review and pay your tax invoices' : 'GST is split automatically: CGST + SGST within your state, IGST across states'}
        actions={isOwner && (
          <>
            <Button variant="secondary" size="sm" onClick={() => setShowUnbilledModal(true)}><Clock className="size-3.5" aria-hidden="true" /><span className="hidden sm:inline">From logged time</span></Button>
            <Button size="sm" onClick={() => setShowModal(true)}><Plus className="size-4" aria-hidden="true" />New invoice</Button>
          </>
        )}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-4 py-6 md:px-8">
        <WakingNote show={slow} />
        {error && !loading && <LoadError message="Could not load invoices." onRetry={reload} />}

        <Card className="overflow-hidden">
          {loading ? <div className="p-5"><CardListSkeleton rows={4} label="Loading invoices" /></div> : invoices.length === 0 ? (
            <EmptyState icon={FileText} title="No invoices yet" action={isOwner && <Button size="sm" onClick={() => setShowModal(true)}>Create an invoice</Button>}>
              {isClient ? 'Invoices from the agency appear here once they are sent.' : 'Create one by hand or draft it from logged hours.'}
            </EmptyState>
          ) : (
            <>
              <ul className="divide-y divide-border md:hidden" aria-label="Invoices">
                {invoices.map((inv) => {
                  const tax = taxOf(inv);
                  return (
                    <li key={inv.id} className="space-y-3 px-4 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-mono text-xs text-ink-muted">{inv.invoiceNumber}</p>
                          <p className="truncate text-sm font-semibold text-ink">{inv.clientName}</p>
                          <p className="truncate text-xs text-ink-muted">{inv.projectTitle}</p>
                        </div>
                        <StatusPill tone={STATUS_TONE[inv.status]}>{STATUS_LABEL[inv.status] ?? inv.status}</StatusPill>
                      </div>
                      <div className="flex items-end justify-between">
                        <div>
                          <p className="font-display text-lg font-semibold text-ink tabular">{inr(inv.totalAmount)}</p>
                          <p className="text-xs text-ink-muted">incl. {inr(tax.value)} {tax.label}</p>
                        </div>
                        {actions(inv)}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-paper/60 text-xs text-ink-muted">
                    <tr>
                      <th scope="col" className="px-5 py-3 font-medium">Invoice</th>
                      <th scope="col" className="py-3 font-medium">Client</th>
                      <th scope="col" className="py-3 text-right font-medium">Subtotal</th>
                      <th scope="col" className="py-3 text-right font-medium">GST</th>
                      <th scope="col" className="py-3 text-right font-medium">Total</th>
                      <th scope="col" className="py-3 pl-6 font-medium">Status</th>
                      <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {invoices.map((inv) => {
                      const tax = taxOf(inv);
                      return (
                        <tr key={inv.id} className="transition-colors hover:bg-paper/50">
                          <td className="px-5 py-3.5">
                            <p className="font-mono text-xs font-medium text-ink">{inv.invoiceNumber}</p>
                            {inv.dueDate && <p className="text-xs text-ink-muted">Due {new Date(inv.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>}
                          </td>
                          <td className="max-w-64 py-3.5">
                            <p className="truncate font-medium text-ink">{inv.clientName}</p>
                            <p className="truncate text-xs text-ink-muted">{inv.projectTitle}</p>
                          </td>
                          <td className="py-3.5 text-right text-ink-muted tabular">{inr(inv.subtotal)}</td>
                          <td className="py-3.5 text-right tabular">
                            <p className="text-ink-muted">{inr(tax.value)}</p>
                            <p className="text-[11px] text-ink-faint">{tax.label}</p>
                          </td>
                          <td className="py-3.5 text-right font-semibold text-ink tabular">{inr(inv.totalAmount)}</td>
                          <td className="py-3.5 pl-6"><StatusPill tone={STATUS_TONE[inv.status]}>{STATUS_LABEL[inv.status] ?? inv.status}</StatusPill></td>
                          <td className="px-5 py-3.5">{actions(inv)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <LoadMore shown={invoices.length} total={total} hasNext={hasNext} loading={loadingMore} onClick={loadMore} noun="invoices" />
            </>
          )}
        </Card>
      </main>

      <Modal
        open={showUnbilledModal}
        onClose={() => setShowUnbilledModal(false)}
        title="Invoice logged time"
        description="Adds every unbilled time entry on the project as a line item at each person's hourly rate."
        footer={(
          <>
            <Button variant="secondary" size="sm" onClick={() => setShowUnbilledModal(false)}>Cancel</Button>
            <Button size="sm" type="submit" form="unbilled-invoice" disabled={busy}>{busy ? 'Drafting…' : 'Draft invoice'}</Button>
          </>
        )}
      >
        <form id="unbilled-invoice" onSubmit={handleGenerateFromUnbilled}>
          <Field label="Project" required>
            <select value={selectedProjectId} onChange={(e) => setSelectedProjectId(e.target.value)}>
              <option value="">Select a project</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.title} · {p.clientName}</option>)}
            </select>
          </Field>
        </form>
      </Modal>

      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        size="lg"
        title="New tax invoice"
        description="GST is added on save from the client's and your agency's state."
        footer={(
          <>
            <span className="mr-auto self-center text-sm text-ink-muted">Subtotal <strong className="text-ink tabular">{inr(draftSubtotal)}</strong> + GST</span>
            <Button variant="secondary" size="sm" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button size="sm" type="submit" form="new-invoice" disabled={busy}>{busy ? 'Saving…' : 'Save draft'}</Button>
          </>
        )}
      >
        <form id="new-invoice" onSubmit={handleCreate} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[2fr_1fr]">
            <Field label="Project" required>
              <select value={newInvoice.projectId} onChange={(e) => setNewInvoice({ ...newInvoice, projectId: e.target.value })}>
                <option value="">Select a project</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.title} · {p.clientName}</option>)}
              </select>
            </Field>
            <Field label="Due date"><input type="date" value={newInvoice.dueDate} onChange={(e) => setNewInvoice({ ...newInvoice, dueDate: e.target.value })} /></Field>
          </div>

          <fieldset className="space-y-2">
            <legend className="mb-1.5 text-xs font-semibold text-ink-muted">Line items</legend>
            {newInvoice.lineItems.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 rounded-md border border-border p-2.5">
                <input aria-label={`Line ${idx + 1} description`} type="text" placeholder="Description" required value={item.description}
                  onChange={(e) => updateLine(idx, 'description', e.target.value)}
                  className="col-span-12 rounded-md border border-border px-2.5 py-1.5 text-sm sm:col-span-6" />
                <input aria-label={`Line ${idx + 1} quantity`} type="number" min="1" required value={item.quantity}
                  onChange={(e) => updateLine(idx, 'quantity', e.target.value)}
                  className="col-span-3 rounded-md border border-border px-2.5 py-1.5 text-sm tabular sm:col-span-2" />
                <input aria-label={`Line ${idx + 1} unit price in rupees`} type="number" min="0" required value={item.unitPrice}
                  onChange={(e) => updateLine(idx, 'unitPrice', e.target.value)}
                  className="col-span-7 rounded-md border border-border px-2.5 py-1.5 text-sm tabular sm:col-span-3" />
                <button type="button" onClick={() => removeLine(idx)} disabled={newInvoice.lineItems.length === 1} aria-label={`Remove line ${idx + 1}`}
                  className="col-span-2 inline-flex items-center justify-center rounded-md text-ink-muted hover:bg-rust-soft hover:text-rust disabled:opacity-30 sm:col-span-1">
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
                <select aria-label={`Line ${idx + 1} SAC code`} value={item.sacCode} onChange={(e) => updateLine(idx, 'sacCode', e.target.value)}
                  className="col-span-12 rounded-md border border-border bg-paper px-2.5 py-1.5 text-xs text-ink-muted">
                  {SAC_CODES.map((c) => <option key={c.id} value={c.id}>SAC {c.label}</option>)}
                </select>
              </div>
            ))}
            <Button variant="ghost" size="sm" onClick={() => setNewInvoice((inv) => ({ ...inv, lineItems: [...inv.lineItems, blankLine()] }))}>
              <Plus className="size-3.5" aria-hidden="true" />Add line
            </Button>
          </fieldset>
        </form>
      </Modal>
    </div>
  );
}
