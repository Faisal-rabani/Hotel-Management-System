import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Col,
  Form,
  Modal,
  Row,
  Spinner,
  Table,
} from 'react-bootstrap';
import { dashboardApi, getApiErrorMessage } from '../services/api.js';
import FeedbackCard from '../components/FeedbackCard.jsx';
import { formatINR } from '../utils/currency.js';
import { formatDisplayDateTime, toDateTimeLocalValue } from '../utils/date.js';
import { useTheme } from '../context/ThemeContext.jsx';

function CheckOutPage() {
  const { colors, isDark } = useTheme();
  const [activeStays, setActiveStays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [selectedStay, setSelectedStay] = useState(null);
  const [actualCheckOutDate, setActualCheckOutDate] = useState(toDateTimeLocalValue(new Date()));
  const [roomCharges, setRoomCharges] = useState(0);
  const [completedDays, setCompletedDays] = useState(1);
  const [finalPayAmount, setFinalPayAmount] = useState('');
  const [finalPayMethod, setFinalPayMethod] = useState('Cash');
  const [finalPayRef, setFinalPayRef] = useState('');
  const [finalPayRemarks, setFinalPayRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Update Stay Days / Completed Days Modal state
  const [editStay, setEditStay] = useState(null);
  const [editPackage, setEditPackage] = useState('Daily');
  const [editDuration, setEditDuration] = useState(1);
  const [editCompletedDays, setEditCompletedDays] = useState(0);
  const [editUnitRate, setEditUnitRate] = useState(0);
  const [editRoomCharges, setEditRoomCharges] = useState(0);
  const [editCheckOutDate, setEditCheckOutDate] = useState('');
  const [updatingStay, setUpdatingStay] = useState(false);

  const loadStays = async () => {
    try {
      setLoading(true);
      const stays = await dashboardApi.getActiveStays();
      setActiveStays(stays);
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStays();
  }, []);

  const openUpdateStayModal = (stay) => {
    const pkg = stay.stayPackage === 'Monthly' ? 'Monthly' : 'Daily';
    const dur = Math.max(1, Number(stay.stayDuration || 1));
    const rate =
      Number(stay.unitRate || 0) ||
      (stay.roomCharges > 0 ? Math.round(Number(stay.roomCharges) / dur) : Number(stay.roomId?.roomCharges || 0));

    setEditStay(stay);
    setEditPackage(pkg);
    setEditDuration(dur);
    setEditCompletedDays(Number(stay.completedDays || 0));
    setEditUnitRate(rate);
    setEditRoomCharges(Number(stay.roomCharges || rate * dur));
    setEditCheckOutDate(toDateTimeLocalValue(stay.checkOutDate));
  };

  const recalcStayFromDuration = (pkg, dur, rate) => {
    const safeDur = Math.max(1, Number(dur || 1));
    const safeRate = Math.max(0, Number(rate || 0));
    setEditRoomCharges(safeRate * safeDur);
    if (editStay?.checkInDate) {
      const nextOut = new Date(editStay.checkInDate);
      if (pkg === 'Monthly') nextOut.setMonth(nextOut.getMonth() + safeDur);
      else nextOut.setDate(nextOut.getDate() + safeDur);
      setEditCheckOutDate(toDateTimeLocalValue(nextOut));
    }
  };

  const handleSaveStayUpdate = async (e) => {
    e.preventDefault();
    if (!editStay) return;
    setUpdatingStay(true);
    setFeedback(null);
    try {
      await dashboardApi.updateBooking(editStay._id, {
        stayPackage: editPackage,
        stayDuration: Number(editDuration),
        completedDays: Number(editCompletedDays),
        unitRate: Number(editUnitRate),
        roomCharges: Number(editRoomCharges),
        checkOutDate: editCheckOutDate,
      });
      setFeedback({
        type: 'success',
        message: `Stay #${editStay.bookingNumber} updated (${editCompletedDays}/${editDuration} ${editPackage === 'Monthly' ? 'mo' : 'days'} completed).`,
      });
      setEditStay(null);
      await loadStays();
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    } finally {
      setUpdatingStay(false);
    }
  };

  const handleQuickCompleteOneDay = async (stay) => {
    const nextCompleted = Number(stay.completedDays || 0) + 1;
    const totalDur = Math.max(1, Number(stay.stayDuration || 1));
    const nextTotalDur = nextCompleted > totalDur ? nextCompleted : totalDur;
    const rate =
      Number(stay.unitRate || 0) ||
      (stay.roomCharges > 0 ? Math.round(Number(stay.roomCharges) / totalDur) : Number(stay.roomId?.roomCharges || 0));

    try {
      await dashboardApi.updateBooking(stay._id, {
        completedDays: nextCompleted,
        stayDuration: nextTotalDur,
        unitRate: rate,
        roomCharges: nextTotalDur > totalDur ? rate * nextTotalDur : stay.roomCharges,
      });
      setFeedback({
        type: 'success',
        message: `Stay #${stay.bookingNumber}: ${nextCompleted} of ${nextTotalDur} day(s) marked completed.`,
      });
      await loadStays();
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    }
  };

  const openCheckOutModal = (stay) => {
    const waterTotal = Number(stay.waterBottleCharges || 0);
    const teaTotal = Number(stay.teaCharges || 0);
    const roomTotal = Number(stay.roomCharges || 0);
    const paid = Number(stay.invoice?.paidAmount || 0);
    const outstanding = Math.max(0, roomTotal + waterTotal + teaTotal - paid);

    setSelectedStay(stay);
    setActualCheckOutDate(toDateTimeLocalValue(new Date()));
    setRoomCharges(roomTotal);
    setCompletedDays(Number(stay.completedDays || stay.stayDuration || 1));
    setFinalPayAmount(outstanding > 0 ? String(outstanding) : '');
    setFinalPayMethod('Cash');
    setFinalPayRef('');
    setFinalPayRemarks('');
  };

  const handleConfirmCheckOut = async (e) => {
    e.preventDefault();
    if (!selectedStay) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const payload = {
        actualCheckOutDate,
        roomCharges: Number(roomCharges || 0),
        completedDays: Number(completedDays || selectedStay.stayDuration || 1),
      };

      if (Number(finalPayAmount) > 0) {
        payload.finalPayment = {
          amount: Number(finalPayAmount),
          method: finalPayMethod,
          reference: finalPayRef,
          remarks: finalPayRemarks || 'Final settlement at check-out',
        };
      }

      const res = await dashboardApi.checkOut(selectedStay._id, payload);
      setFeedback({
        type: 'success',
        message: `Check-out completed for Stay #${selectedStay.bookingNumber}. Final Bill: ${formatINR(res?.summary?.totalAmount || 0)} | Outstanding: ${formatINR(res?.summary?.outstandingBalance || 0)}.`,
      });
      setSelectedStay(null);
      await loadStays();
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const modalWaterCharges = Number(selectedStay?.waterBottleCharges || 0);
  const modalTeaCharges = Number(selectedStay?.teaCharges || 0);
  const modalTotalPayable = Number(roomCharges || 0) + modalWaterCharges + modalTeaCharges;
  const modalPaidSoFar = Number(selectedStay?.invoice?.paidAmount || 0);
  const modalBalanceBeforeFinal = Math.max(0, modalTotalPayable - modalPaidSoFar);
  const modalBalanceAfterFinal = Math.max(0, modalBalanceBeforeFinal - Number(finalPayAmount || 0));

  return (
    <div>
      <div className="mb-4">
        <h2 className="h4 fw-bold mb-1" style={{ color: colors.textPrimary }}>Guest Check-out & Active Stay Updates</h2>
        <p className="text-muted mb-0">Update stay days, mark completed days, calculate final bills (room + water + tea), and complete check-out.</p>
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
                  <th>Stay ID</th>
                  <th>Room</th>
                  <th>Guest</th>
                  <th>Stay Progress</th>
                  <th>Room Charges</th>
                  <th>Water</th>
                  <th>Tea</th>
                  <th>Total Bill</th>
                  <th>Paid</th>
                  <th>Outstanding</th>
                  <th className="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {activeStays.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="text-center py-4 text-muted">
                      No active checked-in stays pending check-out.
                    </td>
                  </tr>
                ) : (
                  activeStays.map((stay) => {
                    const paid = Number(stay.invoice?.paidAmount || 0);
                    const total = Number(stay.totalPrice || 0);
                    const balance = Math.max(0, total - paid);
                    const unitLabel = stay.stayPackage === 'Monthly' ? 'mo' : 'day(s)';
                    const done = Number(stay.completedDays || 0);
                    const planned = Number(stay.stayDuration || 1);

                    return (
                      <tr key={stay._id}>
                        <td className="fw-semibold">#{stay.bookingNumber}</td>
                        <td><Badge bg="warning" text="dark">Room {stay.roomId?.roomNumber}</Badge></td>
                        <td>
                          <div className="fw-semibold">{stay.guestId?.fullName}</div>
                          <small className="text-muted">{stay.guestId?.guestId} • {stay.guestId?.phone}</small>
                        </td>
                        <td>
                          <div>
                            <Badge bg={done >= planned ? 'success' : 'info'}>
                              {done} / {planned} {unitLabel}
                            </Badge>
                          </div>
                          <small className="text-muted">In: {formatDisplayDateTime(stay.checkInDate)}</small>
                        </td>
                        <td>{formatINR(stay.roomCharges)}</td>
                        <td>{formatINR(stay.waterBottleCharges)}</td>
                        <td>{formatINR(stay.teaCharges || 0)}</td>
                        <td className="fw-semibold">{formatINR(total)}</td>
                        <td className="text-success fw-semibold">{formatINR(paid)}</td>
                        <td className={balance > 0 ? 'text-danger fw-bold' : 'text-success fw-bold'}>
                          {formatINR(balance)}
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex gap-2 flex-wrap justify-content-end">
                            <Button
                              size="sm"
                              variant="outline-info"
                              onClick={() => handleQuickCompleteOneDay(stay)}
                              title="Mark +1 Day Completed"
                            >
                              +1 Day Done
                            </Button>
                            <Button
                              size="sm"
                              variant="outline-secondary"
                              onClick={() => openUpdateStayModal(stay)}
                            >
                              Update Stay
                            </Button>
                            <Button size="sm" variant="primary" onClick={() => openCheckOutModal(stay)}>
                              Check-out
                            </Button>
                          </div>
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

      {/* Update Stay Days / Completed Days Modal */}
      <Modal show={Boolean(editStay)} onHide={() => setEditStay(null)} centered>
        <Form onSubmit={handleSaveStayUpdate}>
          <Modal.Header closeButton>
            <Modal.Title>
              Update Stay #{editStay?.bookingNumber} — Room {editStay?.roomId?.roomNumber}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {editStay && (
              <Row className="g-3">
                <Col md={6}>
                  <Form.Label>Stay Package</Form.Label>
                  <Form.Select
                    value={editPackage}
                    onChange={(e) => {
                      const pkg = e.target.value;
                      setEditPackage(pkg);
                      const newRate =
                        pkg === 'Monthly'
                          ? Number(editStay.roomId?.monthlyRate || Number(editStay.roomId?.roomCharges || 0) * 30)
                          : Number(editStay.roomId?.roomCharges || editUnitRate || 0);
                      setEditUnitRate(newRate);
                      recalcStayFromDuration(pkg, editDuration, newRate);
                    }}
                  >
                    <option value="Daily">Daily (Per Day / Night)</option>
                    <option value="Monthly">Monthly Package</option>
                  </Form.Select>
                </Col>
                <Col md={6}>
                  <Form.Label>{editPackage === 'Monthly' ? 'Total Months *' : 'Total Stay Days *'}</Form.Label>
                  <Form.Control
                    type="number"
                    min={1}
                    required
                    value={editDuration}
                    onChange={(e) => {
                      const d = Math.max(1, Number(e.target.value || 1));
                      setEditDuration(d);
                      recalcStayFromDuration(editPackage, d, editUnitRate);
                    }}
                  />
                </Col>
                <Col md={6}>
                  <Form.Label>Completed Days / Units</Form.Label>
                  <Form.Control
                    type="number"
                    min={0}
                    value={editCompletedDays}
                    onChange={(e) => setEditCompletedDays(Number(e.target.value || 0))}
                  />
                </Col>
                <Col md={6}>
                  <Form.Label>Rate per {editPackage === 'Monthly' ? 'Month' : 'Day'} (₹)</Form.Label>
                  <Form.Control
                    type="number"
                    min={0}
                    value={editUnitRate}
                    onChange={(e) => {
                      const r = Math.max(0, Number(e.target.value || 0));
                      setEditUnitRate(r);
                      recalcStayFromDuration(editPackage, editDuration, r);
                    }}
                  />
                </Col>
                <Col md={6}>
                  <Form.Label>Expected Check-out Date & Time</Form.Label>
                  <Form.Control
                    type="datetime-local"
                    value={editCheckOutDate}
                    onChange={(e) => setEditCheckOutDate(e.target.value)}
                  />
                </Col>
                <Col md={6}>
                  <Form.Label>Total Room Charges (₹) *</Form.Label>
                  <Form.Control
                    type="number"
                    min={0}
                    required
                    value={editRoomCharges}
                    onChange={(e) => setEditRoomCharges(e.target.value)}
                  />
                </Col>
              </Row>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setEditStay(null)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={updatingStay}>
              {updatingStay ? 'Saving...' : 'Save Stay Update'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Check-out Settlement Modal */}
      <Modal show={Boolean(selectedStay)} onHide={() => setSelectedStay(null)} size="lg" centered>
        <Form onSubmit={handleConfirmCheckOut}>
          <Modal.Header closeButton>
            <Modal.Title>
              Check-out Settlement — Stay #{selectedStay?.bookingNumber} (Room {selectedStay?.roomId?.roomNumber})
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {selectedStay && (
              <Row className="g-3">
                <Col md={6}>
                  <div className="p-3 border rounded h-100">
                    <h6 className="fw-bold mb-2">Guest & Stay Progress</h6>
                    <div><strong>Guest:</strong> {selectedStay.guestId?.fullName} ({selectedStay.guestId?.guestId})</div>
                    <div><strong>Phone:</strong> {selectedStay.guestId?.phone}</div>
                    <div><strong>Check-in:</strong> {formatDisplayDateTime(selectedStay.checkInDate)}</div>
                    <div>
                      <strong>Stay Progress:</strong>{' '}
                      <Badge bg="info">
                        {completedDays} / {selectedStay.stayDuration || 1}{' '}
                        {selectedStay.stayPackage === 'Monthly' ? 'mo' : 'day(s)'} completed
                      </Badge>
                    </div>
                    <div className="mt-2">
                      <Form.Label className="small fw-semibold mb-1">Completed Days</Form.Label>
                      <Form.Control
                        type="number"
                        min={0}
                        size="sm"
                        value={completedDays}
                        onChange={(e) => setCompletedDays(e.target.value)}
                      />
                    </div>
                    <div className="mt-2">
                      <Form.Label className="small fw-semibold mb-1">Actual Check-out Date & Time *</Form.Label>
                      <Form.Control
                        type="datetime-local"
                        size="sm"
                        required
                        value={actualCheckOutDate}
                        onChange={(e) => setActualCheckOutDate(e.target.value)}
                      />
                    </div>
                  </div>
                </Col>

                <Col md={6}>
                  <div className="p-3 border rounded h-100">
                    <h6 className="fw-bold mb-2">Final Bill Breakdown</h6>
                    <div className="mb-2">
                      <Form.Label className="small mb-1">Room Charges (₹)</Form.Label>
                      <Form.Control
                        type="number"
                        min={0}
                        size="sm"
                        value={roomCharges}
                        onChange={(e) => setRoomCharges(e.target.value)}
                      />
                    </div>
                    <div className="d-flex justify-content-between mb-1">
                      <span>Water Bottle Charges:</span>
                      <strong>{formatINR(modalWaterCharges)}</strong>
                    </div>
                    <div className="d-flex justify-content-between mb-1">
                      <span>Tea Charges:</span>
                      <strong>{formatINR(modalTeaCharges)}</strong>
                    </div>
                    <div className="d-flex justify-content-between mb-1 border-top pt-1">
                      <span>Total Payable:</span>
                      <strong>{formatINR(modalTotalPayable)}</strong>
                    </div>
                    <div className="d-flex justify-content-between mb-1 text-success">
                      <span>Payments Received:</span>
                      <strong>{formatINR(modalPaidSoFar)}</strong>
                    </div>
                    <div className="d-flex justify-content-between border-top pt-1 text-danger">
                      <span>Outstanding Balance:</span>
                      <strong>{formatINR(modalBalanceBeforeFinal)}</strong>
                    </div>
                  </div>
                </Col>

                <Col md={12}>
                  <div className="p-3 border rounded">
                    <h6 className="fw-bold mb-2">Record Final Payment (Optional)</h6>
                    <Row className="g-2">
                      <Col md={4}>
                        <Form.Label>Amount Received (₹)</Form.Label>
                        <Form.Control
                          type="number"
                          min={0}
                          step="0.01"
                          placeholder="0"
                          value={finalPayAmount}
                          onChange={(e) => setFinalPayAmount(e.target.value)}
                        />
                      </Col>
                      <Col md={4}>
                        <Form.Label>Payment Method</Form.Label>
                        <Form.Select value={finalPayMethod} onChange={(e) => setFinalPayMethod(e.target.value)}>
                          <option value="Cash">Cash</option>
                          <option value="UPI">UPI</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                        </Form.Select>
                      </Col>
                      <Col md={4}>
                        <Form.Label>Payment Reference</Form.Label>
                        <Form.Control
                          placeholder="Optional"
                          value={finalPayRef}
                          onChange={(e) => setFinalPayRef(e.target.value)}
                        />
                      </Col>
                      <Col md={12}>
                        <small className="text-muted">
                          Remaining balance after this payment: <strong>{formatINR(modalBalanceAfterFinal)}</strong>
                        </small>
                      </Col>
                    </Row>
                  </div>
                </Col>
              </Row>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setSelectedStay(null)}>Cancel</Button>
            <Button type="submit" variant="success" disabled={submitting}>
              {submitting ? 'Completing Check-out...' : 'Complete Check-out & Generate Final Bill'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
}

export default CheckOutPage;
