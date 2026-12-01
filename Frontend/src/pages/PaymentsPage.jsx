import { useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Col,
  Form,
  Row,
  Spinner,
  Table,
} from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import { dashboardApi, getApiErrorMessage } from '../services/api.js';
import FeedbackCard from '../components/FeedbackCard.jsx';
import { formatINR } from '../utils/currency.js';
import { formatDisplayDateTime, toDateTimeLocalValue } from '../utils/date.js';
import { useTheme } from '../context/ThemeContext.jsx';

function PaymentsPage() {
  const { colors, isDark } = useTheme();
  const [stays, setStays] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [bookingId, setBookingId] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('Cash');
  const [paymentDate, setPaymentDate] = useState(toDateTimeLocalValue(new Date()));
  const [reference, setReference] = useState('');
  const [remarks, setRemarks] = useState('');
  const [isAdvance, setIsAdvance] = useState(false);
  const [methodFilter, setMethodFilter] = useState('All');

  const loadData = async () => {
    try {
      setLoading(true);
      const [staysData, invoicesData, paymentsData] = await Promise.all([
        dashboardApi.getBookings(),
        dashboardApi.getInvoices(),
        dashboardApi.getPayments(),
      ]);
      setStays(staysData.filter((s) => s.status !== 'Cancelled'));
      setInvoices(invoicesData);
      setPayments(paymentsData);
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedInvoice = useMemo(() => {
    if (!bookingId) return null;
    return invoices.find((inv) => (inv.bookingId?._id || inv.bookingId) === bookingId) || null;
  }, [bookingId, invoices]);

  const selectedStay = useMemo(() => {
    return stays.find((s) => s._id === bookingId) || null;
  }, [bookingId, stays]);

  const filteredPayments = useMemo(() => {
    if (methodFilter === 'All') return payments;
    return payments.filter((p) => p.method === methodFilter);
  }, [payments, methodFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!bookingId) {
      setFeedback({ type: 'warning', message: 'Please select a stay.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      await dashboardApi.createPayment({
        bookingId,
        amount: Number(amount),
        method,
        paymentDate,
        reference,
        remarks,
        isAdvance,
      });
      setFeedback({ type: 'success', message: `Manual payment of ${formatINR(amount)} recorded successfully.` });
      setAmount('');
      setReference('');
      setRemarks('');
      setIsAdvance(false);
      setPaymentDate(toDateTimeLocalValue(new Date()));
      await loadData();
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (payment) => {
    if (!window.confirm(`Delete payment ${payment.paymentId} (${formatINR(payment.amount)})?`)) return;
    try {
      await dashboardApi.deletePayment(payment._id);
      setFeedback({ type: 'success', message: `Payment ${payment.paymentId} deleted and balance updated.` });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    }
  };

  return (
    <div>
      <div className="mb-4">
        <h2 className="h4 fw-bold mb-1" style={{ color: colors.textPrimary }}>Manual Payments</h2>
        <p className="text-muted mb-0">Record external payments (Cash, UPI, Bank Transfer) including advances and partial settlements.</p>
      </div>

      {feedback && (
        <div className="mb-3">
          <FeedbackCard feedback={feedback} onClose={() => setFeedback(null)} />
        </div>
      )}

      <Row className="g-4">
        <Col lg={4}>
          <Card className="border-0 shadow-sm" style={{ background: colors.cardBg }}>
            <Card.Header className="bg-transparent border-bottom py-3">
              <h5 className="mb-0 fw-semibold" style={{ color: colors.textPrimary }}>Record Manual Payment</h5>
            </Card.Header>
            <Card.Body>
              <Form onSubmit={handleSubmit}>
                <Form.Group className="mb-3">
                  <Form.Label>Select Stay *</Form.Label>
                  <Form.Select required value={bookingId} onChange={(e) => setBookingId(e.target.value)}>
                    <option value="">-- Choose Guest Stay --</option>
                    {stays.map((s) => (
                      <option key={s._id} value={s._id}>
                        Stay #{s.bookingNumber} — Room {s.roomId?.roomNumber} — {s.guestId?.fullName} ({s.status})
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>

                {selectedStay && (
                  <div className="p-3 border rounded mb-3 small">
                    <div className="d-flex justify-content-between mb-1">
                      <span>Guest:</span>
                      <strong>{selectedStay.guestId?.fullName} ({selectedStay.guestId?.guestId})</strong>
                    </div>
                    <div className="d-flex justify-content-between mb-1">
                      <span>Total Bill:</span>
                      <strong>{formatINR(selectedInvoice?.totalAmount ?? selectedStay.totalPrice)}</strong>
                    </div>
                    <div className="d-flex justify-content-between mb-1 text-success">
                      <span>Amount Received:</span>
                      <strong>{formatINR(selectedInvoice?.paidAmount ?? 0)}</strong>
                    </div>
                    <div className="d-flex justify-content-between text-danger border-top pt-1">
                      <span>Outstanding Balance:</span>
                      <strong>
                        {formatINR(
                          selectedInvoice?.outstandingBalance ??
                            Math.max(0, Number(selectedStay.totalPrice || 0) - Number(selectedInvoice?.paidAmount || 0))
                        )}
                      </strong>
                    </div>
                  </div>
                )}

                <Form.Group className="mb-3">
                  <Form.Label>Amount Received (₹) *</Form.Label>
                  <Form.Control
                    type="number"
                    min={0.01}
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Payment Method *</Form.Label>
                  <Form.Select value={method} onChange={(e) => setMethod(e.target.value)}>
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </Form.Select>
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Payment Date & Time *</Form.Label>
                  <Form.Control
                    type="datetime-local"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Payment Reference (Optional)</Form.Label>
                  <Form.Control
                    placeholder="UPI Txn ID / Bank Ref"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Remarks</Form.Label>
                  <Form.Control
                    placeholder="Advance / Partial / Final settlement"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                  />
                </Form.Group>

                <Form.Check
                  type="checkbox"
                  id="is-advance-check"
                  label="Mark as Advance Payment"
                  className="mb-3"
                  checked={isAdvance}
                  onChange={(e) => setIsAdvance(e.target.checked)}
                />

                <Button type="submit" variant="primary" className="w-100" disabled={submitting}>
                  <FontAwesomeIcon icon={faPlus} className="me-2" />
                  {submitting ? 'Recording...' : 'Record Payment'}
                </Button>
              </Form>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={8}>
          <Card className="border-0 shadow-sm" style={{ background: colors.cardBg }}>
            <Card.Header className="bg-transparent border-bottom py-3 d-flex justify-content-between align-items-center">
              <h5 className="mb-0 fw-semibold" style={{ color: colors.textPrimary }}>Payment Ledger</h5>
              <Form.Select
                size="sm"
                style={{ width: '180px' }}
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
              >
                <option value="All">All Methods</option>
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </Form.Select>
            </Card.Header>
            <Card.Body className="p-0">
              {loading ? (
                <div className="text-center py-5"><Spinner animation="border" /></div>
              ) : (
                <Table responsive hover variant={isDark ? 'dark' : undefined} className="mb-0 align-middle">
                  <thead>
                    <tr>
                      <th>Payment ID</th>
                      <th>Stay / Room</th>
                      <th>Guest</th>
                      <th>Method</th>
                      <th>Amount</th>
                      <th>Date & Time</th>
                      <th>Recorded By</th>
                      <th className="text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPayments.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center py-4 text-muted">No payment records found.</td>
                      </tr>
                    ) : (
                      filteredPayments.map((p) => (
                        <tr key={p._id}>
                          <td className="fw-semibold">
                            {p.paymentId}
                            {p.isAdvance && <Badge bg="info" className="ms-1">Adv</Badge>}
                          </td>
                          <td>
                            <div>Stay #{p.bookingId?.bookingNumber || '-'}</div>
                            <small className="text-muted">Room {p.roomId?.roomNumber || '-'}</small>
                          </td>
                          <td>
                            <div>{p.guestId?.fullName || 'N/A'}</div>
                            <small className="text-muted">{p.guestId?.guestId}</small>
                          </td>
                          <td>
                            <Badge bg="secondary">{p.method}</Badge>
                            {p.reference && <div className="small text-muted">Ref: {p.reference}</div>}
                          </td>
                          <td className="fw-bold text-success">{formatINR(p.amount)}</td>
                          <td><small>{formatDisplayDateTime(p.paymentDate)}</small></td>
                          <td><small>{p.recordedBy?.fullName || 'Staff'}</small></td>
                          <td className="text-end">
                            <Button size="sm" variant="outline-danger" onClick={() => handleDelete(p)} title="Delete">
                              <FontAwesomeIcon icon={faTrash} />
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </div>
  );
}

export default PaymentsPage;
