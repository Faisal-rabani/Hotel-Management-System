import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Col,
  Modal,
  Row,
  Spinner,
  Table,
} from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faDownload, faEye, faPrint } from '@fortawesome/free-solid-svg-icons';
import { dashboardApi, getApiErrorMessage } from '../services/api.js';
import FeedbackCard from '../components/FeedbackCard.jsx';
import { formatINR } from '../utils/currency.js';
import { formatDisplayDateTime } from '../utils/date.js';
import { useTheme } from '../context/ThemeContext.jsx';

const STATUS_COLORS = {
  Paid: 'success',
  Partial: 'warning',
  Pending: 'danger',
  Cancelled: 'secondary',
};

function InvoicesPage() {
  const { colors, isDark } = useTheme();
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [detailModal, setDetailModal] = useState({
    show: false,
    loading: false,
    invoice: null,
    payments: [],
    waterSupplies: [],
  });

  const loadInvoices = async () => {
    try {
      setLoading(true);
      const data = await dashboardApi.getInvoices();
      setInvoices(data);
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvoices();
  }, []);

  const openInvoiceDetail = async (invoice) => {
    setDetailModal({ show: true, loading: true, invoice, payments: [], waterSupplies: [] });
    try {
      const data = await dashboardApi.getInvoice(invoice._id);
      setDetailModal({
        show: true,
        loading: false,
        invoice: data?.invoice || invoice,
        payments: data?.payments || [],
        waterSupplies: data?.waterSupplies || [],
      });
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
      setDetailModal((prev) => ({ ...prev, loading: false }));
    }
  };

  const buildPrintableHtml = (inv, payments, waterSupplies) => {
    const guest = inv.guestId || inv.bookingId?.guestId;
    const room = inv.roomId || inv.bookingId?.roomId;
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Invoice ${inv.invoiceNumber}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 32px; color: #222; }
          .header { display: flex; justify-content: space-between; border-bottom: 2px solid #333; padding-bottom: 12px; margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; margin: 16px 0; }
          th, td { border: 1px solid #ddd; padding: 8px 10px; text-align: left; }
          th { background: #f5f5f5; }
          .summary { width: 320px; margin-left: auto; }
          .summary td { border: none; border-bottom: 1px solid #eee; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h2>Hotel Management Control Panel</h2>
            <p>Internal Guest Invoice</p>
          </div>
          <div>
            <strong>Invoice:</strong> ${inv.invoiceNumber}<br/>
            <strong>Stay ID:</strong> #${inv.bookingId?.bookingNumber || '-'}<br/>
            <strong>Issued:</strong> ${formatDisplayDateTime(inv.issuedAt)}<br/>
            <strong>Status:</strong> ${inv.status}
          </div>
        </div>
        <p><strong>Guest:</strong> ${guest?.fullName || 'N/A'} (${guest?.guestId || ''}) — ${guest?.phone || ''}</p>
        <p><strong>Room:</strong> Room ${room?.roomNumber || '-'} (${room?.roomType || ''})</p>
        <p><strong>Check-in:</strong> ${formatDisplayDateTime(inv.bookingId?.checkInDate)} | <strong>Check-out:</strong> ${formatDisplayDateTime(inv.bookingId?.actualCheckOutDate || inv.bookingId?.checkOutDate)}</p>

        <h4>Charges Breakdown</h4>
        <table>
          <thead><tr><th>Description</th><th>Amount</th></tr></thead>
          <tbody>
            <tr><td>Room Charges</td><td>${formatINR(inv.roomCharges)}</td></tr>
            <tr><td>Water Bottle Charges</td><td>${formatINR(inv.waterBottleCharges)}</td></tr>
            <tr><td>Tea Charges</td><td>${formatINR(inv.teaCharges || 0)}</td></tr>
          </tbody>
        </table>

        ${payments.length > 0 ? `
          <h4>Payments Received</h4>
          <table>
            <thead><tr><th>Payment ID</th><th>Date</th><th>Method</th><th>Reference</th><th>Amount</th></tr></thead>
            <tbody>
              ${payments.map((p) => `<tr><td>${p.paymentId}</td><td>${formatDisplayDateTime(p.paymentDate)}</td><td>${p.method}</td><td>${p.reference || '-'}</td><td>${formatINR(p.amount)}</td></tr>`).join('')}
            </tbody>
          </table>
        ` : ''}

        <table class="summary">
          <tr><td>Total Payable</td><td><strong>${formatINR(inv.totalAmount)}</strong></td></tr>
          <tr><td>Total Paid</td><td><strong>${formatINR(inv.paidAmount)}</strong></td></tr>
          <tr><td>Outstanding Balance</td><td><strong>${formatINR(inv.outstandingBalance)}</strong></td></tr>
        </table>
      </body>
      </html>
    `;
  };

  const handlePrint = () => {
    if (!detailModal.invoice) return;
    const html = buildPrintableHtml(detailModal.invoice, detailModal.payments, detailModal.waterSupplies);
    const win = window.open('', '_blank', 'width=850,height=700');
    if (win) {
      win.document.write(html);
      win.document.close();
      win.focus();
      win.print();
    }
  };

  const handleDownload = () => {
    if (!detailModal.invoice) return;
    const html = buildPrintableHtml(detailModal.invoice, detailModal.payments, detailModal.waterSupplies);
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${detailModal.invoice.invoiceNumber || 'invoice'}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="mb-4">
        <h2 className="h4 fw-bold mb-1" style={{ color: colors.textPrimary }}>Invoices & Billing</h2>
        <p className="text-muted mb-0">View, print, and download itemized invoices for active and completed stays.</p>
      </div>

      {feedback && (
        <div className="mb-3">
          <FeedbackCard feedback={feedback} onClose={() => setFeedback(null)} />
        </div>
      )}

      <Card className="border-0 shadow-sm" style={{ background: colors.cardBg }}>
        <Card.Body className="p-0">
          {loading ? (
            <div className="text-center py-5"><Spinner animation="border" /></div>
          ) : (
            <Table responsive hover variant={isDark ? 'dark' : undefined} className="mb-0 align-middle">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Stay / Room</th>
                  <th>Guest</th>
                  <th>Room Charges</th>
                  <th>Water</th>
                  <th>Tea</th>
                  <th>Total Payable</th>
                  <th>Paid</th>
                  <th>Balance</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {invoices.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="text-center py-4 text-muted">No invoices generated yet.</td>
                  </tr>
                ) : (
                  invoices.map((inv) => {
                    const guest = inv.guestId || inv.bookingId?.guestId;
                    const room = inv.roomId || inv.bookingId?.roomId;
                    const stayNum = inv.bookingId?.bookingNumber || inv.stayNumberSnapshot || '-';
                    const roomNum = room?.roomNumber || inv.roomNumberSnapshot || '-';
                    const guestName = guest?.fullName || inv.guestNameSnapshot || 'N/A';
                    const guestMeta = guest?.guestId || guest?.phone || inv.guestPhoneSnapshot || '';
                    return (
                      <tr key={inv._id}>
                        <td className="fw-semibold">{inv.invoiceNumber || 'INV'}</td>
                        <td>
                          <div>Stay #{stayNum}</div>
                          <small className="text-muted">Room {roomNum}</small>
                        </td>
                        <td>
                          <div>{guestName}</div>
                          <small className="text-muted">{guestMeta}</small>
                        </td>
                        <td>{formatINR(inv.roomCharges)}</td>
                        <td>{formatINR(inv.waterBottleCharges)}</td>
                        <td>{formatINR(inv.teaCharges || 0)}</td>
                        <td className="fw-bold">{formatINR(inv.totalAmount)}</td>
                        <td className="text-success fw-semibold">{formatINR(inv.paidAmount)}</td>
                        <td className={inv.outstandingBalance > 0 ? 'text-danger fw-bold' : 'text-success fw-bold'}>
                          {formatINR(inv.outstandingBalance)}
                        </td>
                        <td>
                          <Badge bg={STATUS_COLORS[inv.status] || 'secondary'}>{inv.status}</Badge>
                        </td>
                        <td className="text-end">
                          <Button size="sm" variant="outline-primary" onClick={() => openInvoiceDetail(inv)}>
                            <FontAwesomeIcon icon={faEye} className="me-1" />
                            View / Print
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>

      <Modal
        show={detailModal.show}
        onHide={() => setDetailModal((prev) => ({ ...prev, show: false }))}
        size="lg"
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title>Invoice {detailModal.invoice?.invoiceNumber}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {detailModal.loading ? (
            <div className="text-center py-4"><Spinner animation="border" /></div>
          ) : detailModal.invoice && (
            <div>
              <Row className="mb-3">
                <Col md={6}>
                  <div><strong>Guest:</strong> {(detailModal.invoice.guestId || detailModal.invoice.bookingId?.guestId)?.fullName || detailModal.invoice.guestNameSnapshot || 'N/A'}</div>
                  <div><strong>Phone:</strong> {(detailModal.invoice.guestId || detailModal.invoice.bookingId?.guestId)?.phone || detailModal.invoice.guestPhoneSnapshot || '—'}</div>
                  <div><strong>Room:</strong> Room {(detailModal.invoice.roomId || detailModal.invoice.bookingId?.roomId)?.roomNumber || detailModal.invoice.roomNumberSnapshot || '-'}</div>
                </Col>
                <Col md={6} className="text-md-end">
                  <div><strong>Stay ID:</strong> #{detailModal.invoice.bookingId?.bookingNumber || detailModal.invoice.stayNumberSnapshot || '-'}</div>
                  <div><strong>Issued:</strong> {formatDisplayDateTime(detailModal.invoice.issuedAt)}</div>
                  <div><Badge bg={STATUS_COLORS[detailModal.invoice.status] || 'secondary'}>{detailModal.invoice.status}</Badge></div>
                </Col>
              </Row>

              <Table bordered size="sm" className="mb-3">
                <thead>
                  <tr>
                    <th>Charge Item</th>
                    <th className="text-end">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Room Charges</td>
                    <td className="text-end">{formatINR(detailModal.invoice.roomCharges)}</td>
                  </tr>
                  <tr>
                    <td>Water Bottle Charges</td>
                    <td className="text-end">{formatINR(detailModal.invoice.waterBottleCharges)}</td>
                  </tr>
                  <tr>
                    <td>Tea Charges</td>
                    <td className="text-end">{formatINR(detailModal.invoice.teaCharges || 0)}</td>
                  </tr>
                  <tr className="table-active fw-bold">
                    <td>Total Payable Amount</td>
                    <td className="text-end">{formatINR(detailModal.invoice.totalAmount)}</td>
                  </tr>
                  <tr className="text-success fw-semibold">
                    <td>Total Payments Received</td>
                    <td className="text-end">{formatINR(detailModal.invoice.paidAmount)}</td>
                  </tr>
                  <tr className="text-danger fw-bold">
                    <td>Outstanding Balance</td>
                    <td className="text-end">{formatINR(detailModal.invoice.outstandingBalance)}</td>
                  </tr>
                </tbody>
              </Table>

              {detailModal.payments.length > 0 && (
                <div>
                  <h6 className="fw-semibold">Payment Entries</h6>
                  <Table size="sm" bordered className="mb-0">
                    <thead>
                      <tr>
                        <th>Payment ID</th>
                        <th>Date</th>
                        <th>Method</th>
                        <th>Reference</th>
                        <th className="text-end">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailModal.payments.map((p) => (
                        <tr key={p._id}>
                          <td>{p.paymentId}</td>
                          <td>{formatDisplayDateTime(p.paymentDate)}</td>
                          <td>{p.method}</td>
                          <td>{p.reference || '—'}</td>
                          <td className="text-end">{formatINR(p.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={handleDownload}>
            <FontAwesomeIcon icon={faDownload} className="me-2" />
            Download
          </Button>
          <Button variant="primary" onClick={handlePrint}>
            <FontAwesomeIcon icon={faPrint} className="me-2" />
            Print Invoice
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}

export default InvoicesPage;
