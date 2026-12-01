import { useEffect, useState } from 'react';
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

function WaterBottleServicesPage() {
  const { colors, isDark } = useTheme();
  const [activeStays, setActiveStays] = useState([]);
  const [supplies, setSupplies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [bookingId, setBookingId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unitPrice, setUnitPrice] = useState(20);
  const [suppliedAt, setSuppliedAt] = useState(toDateTimeLocalValue(new Date()));
  const [remarks, setRemarks] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const [staysData, suppliesData] = await Promise.all([
        dashboardApi.getActiveStays(),
        dashboardApi.getWaterBottleSupplies(),
      ]);
      setActiveStays(staysData);
      setSupplies(suppliesData);
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const totalPreview = Math.max(0, Number(quantity || 0)) * Math.max(0, Number(unitPrice || 0));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!bookingId) {
      setFeedback({ type: 'warning', message: 'Please select an active guest stay / room.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      await dashboardApi.createWaterBottleSupply({
        bookingId,
        quantity: Number(quantity),
        unitPrice: Number(unitPrice),
        suppliedAt,
        remarks,
      });
      setFeedback({ type: 'success', message: 'Water bottle supply recorded and added to stay bill.' });
      setQuantity(1);
      setRemarks('');
      setSuppliedAt(toDateTimeLocalValue(new Date()));
      await loadData();
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (supply) => {
    if (!window.confirm(`Delete supply record ${supply.supplyId}?`)) return;
    try {
      await dashboardApi.deleteWaterBottleSupply(supply._id);
      setFeedback({ type: 'success', message: `Supply ${supply.supplyId} removed.` });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    }
  };

  return (
    <div>
      <div className="mb-4">
        <h2 className="h4 fw-bold mb-1" style={{ color: colors.textPrimary }}>Water Bottle Services</h2>
        <p className="text-muted mb-0">Record water bottle supplies for active stays and automatically include charges in the final bill.</p>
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
              <h5 className="mb-0 fw-semibold" style={{ color: colors.textPrimary }}>Add Water Bottle Supply</h5>
            </Card.Header>
            <Card.Body>
              <Form onSubmit={handleSubmit}>
                <Form.Group className="mb-3">
                  <Form.Label>Active Stay / Room *</Form.Label>
                  <Form.Select required value={bookingId} onChange={(e) => setBookingId(e.target.value)}>
                    <option value="">-- Select Occupied Room / Stay --</option>
                    {activeStays.map((stay) => (
                      <option key={stay._id} value={stay._id}>
                        Room {stay.roomId?.roomNumber} — {stay.guestId?.fullName} (Stay #{stay.bookingNumber})
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>

                <Row className="g-2 mb-3">
                  <Col xs={6}>
                    <Form.Label>Quantity *</Form.Label>
                    <Form.Control
                      type="number"
                      min={1}
                      required
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                    />
                  </Col>
                  <Col xs={6}>
                    <Form.Label>Price per Bottle (₹) *</Form.Label>
                    <Form.Control
                      type="number"
                      min={0}
                      step="0.01"
                      required
                      value={unitPrice}
                      onChange={(e) => setUnitPrice(e.target.value)}
                    />
                  </Col>
                </Row>

                <div className="p-3 rounded border mb-3 d-flex justify-content-between align-items-center">
                  <span className="text-muted">Total Water Bottle Charges:</span>
                  <strong className="fs-5 text-primary">{formatINR(totalPreview)}</strong>
                </div>

                <Form.Group className="mb-3">
                  <Form.Label>Supply Date & Time *</Form.Label>
                  <Form.Control
                    type="datetime-local"
                    required
                    value={suppliedAt}
                    onChange={(e) => setSuppliedAt(e.target.value)}
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Remarks (Optional)</Form.Label>
                  <Form.Control
                    placeholder="e.g. 2x 1L Mineral Water"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                  />
                </Form.Group>

                <Button type="submit" variant="primary" className="w-100" disabled={submitting || activeStays.length === 0}>
                  <FontAwesomeIcon icon={faPlus} className="me-2" />
                  {submitting ? 'Recording...' : 'Record Supply'}
                </Button>
              </Form>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={8}>
          <Card className="border-0 shadow-sm" style={{ background: colors.cardBg }}>
            <Card.Header className="bg-transparent border-bottom py-3">
              <h5 className="mb-0 fw-semibold" style={{ color: colors.textPrimary }}>Water Bottle Supply History</h5>
            </Card.Header>
            <Card.Body className="p-0">
              {loading ? (
                <div className="text-center py-5"><Spinner animation="border" /></div>
              ) : (
                <Table responsive hover variant={isDark ? 'dark' : undefined} className="mb-0 align-middle">
                  <thead>
                    <tr>
                      <th>Supply ID</th>
                      <th>Room / Stay</th>
                      <th>Guest</th>
                      <th>Qty × Price</th>
                      <th>Total</th>
                      <th>Supplied At</th>
                      <th className="text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {supplies.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-4 text-muted">No water bottle supplies recorded yet.</td>
                      </tr>
                    ) : (
                      supplies.map((s) => (
                        <tr key={s._id}>
                          <td className="fw-semibold">{s.supplyId}</td>
                          <td>
                            <Badge bg="info">Room {s.roomId?.roomNumber || '-'}</Badge>
                            <div className="small text-muted">Stay #{s.bookingId?.bookingNumber || '-'}</div>
                          </td>
                          <td>{s.guestId?.fullName || 'N/A'}</td>
                          <td>{s.quantity} × {formatINR(s.unitPrice)}</td>
                          <td className="fw-bold">{formatINR(s.totalAmount)}</td>
                          <td><small>{formatDisplayDateTime(s.suppliedAt)}</small></td>
                          <td className="text-end">
                            <Button
                              size="sm"
                              variant="outline-danger"
                              disabled={s.bookingId?.status === 'CheckedOut'}
                              onClick={() => handleDelete(s)}
                              title="Delete"
                            >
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

export default WaterBottleServicesPage;
