import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Col,
  Form,
  InputGroup,
  Row,
  Spinner,
  Table,
} from 'react-bootstrap';
import { dashboardApi, getApiErrorMessage } from '../services/api.js';
import FeedbackCard from '../components/FeedbackCard.jsx';
import { formatINR } from '../utils/currency.js';
import { formatDisplayDateTime, toDateTimeLocalValue } from '../utils/date.js';
import { useTheme } from '../context/ThemeContext.jsx';

function CheckInPage() {
  const { colors, isDark } = useTheme();
  const [availableRooms, setAvailableRooms] = useState([]);
  const [guests, setGuests] = useState([]);
  const [activeStays, setActiveStays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [guestMode, setGuestMode] = useState('existing'); // 'existing' | 'new'
  const [guestId, setGuestId] = useState('');
  const [newGuest, setNewGuest] = useState({
    guestId: '',
    fullName: '',
    phone: '',
    address: '',
    numberOfGuests: 1,
    remarks: '',
  });

  const nowLocal = toDateTimeLocalValue(new Date());
  const tomorrowLocal = toDateTimeLocalValue(new Date(Date.now() + 24 * 60 * 60 * 1000));

  const [roomId, setRoomId] = useState('');
  const [checkInDate, setCheckInDate] = useState(nowLocal);
  const [checkOutDate, setCheckOutDate] = useState(tomorrowLocal);
  const [stayPackage, setStayPackage] = useState('Daily');
  const [stayDuration, setStayDuration] = useState(1);
  const [unitRate, setUnitRate] = useState(0);
  const [roomCharges, setRoomCharges] = useState('');
  const [numberOfGuests, setNumberOfGuests] = useState(1);
  const [specialRequests, setSpecialRequests] = useState('');
  const [advancePayment, setAdvancePayment] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentRemarks, setPaymentRemarks] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const [roomsData, guestsData, staysData] = await Promise.all([
        dashboardApi.getAvailableRooms(),
        dashboardApi.getGuests(),
        dashboardApi.getActiveStays(),
      ]);
      setAvailableRooms(roomsData);
      setGuests(guestsData);
      setActiveStays(staysData);
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const computeCheckOutFromDuration = (startStr, pkg, duration) => {
    const start = startStr ? new Date(startStr) : new Date();
    if (Number.isNaN(start.getTime())) return tomorrowLocal;
    const end = new Date(start);
    const count = Math.max(1, Number(duration || 1));
    if (pkg === 'Monthly') {
      end.setMonth(end.getMonth() + count);
    } else {
      end.setDate(end.getDate() + count);
    }
    return toDateTimeLocalValue(end);
  };

  const applyPackagePricing = (selectedRoomId, pkg, duration, currentCheckIn = checkInDate) => {
    const room = availableRooms.find((r) => r._id === selectedRoomId);
    const daily = Number(room?.roomCharges || room?.categoryId?.basePrice || 0);
    const monthly = Number(room?.monthlyRate || 0);
    const rate = pkg === 'Monthly' ? (monthly > 0 ? monthly : daily * 30) : daily;
    const count = Math.max(1, Number(duration || 1));

    setUnitRate(rate);
    setRoomCharges(String(rate * count));
    setCheckOutDate(computeCheckOutFromDuration(currentCheckIn, pkg, count));
  };

  const handleRoomChange = (selectedId) => {
    setRoomId(selectedId);
    applyPackagePricing(selectedId, stayPackage, stayDuration);
  };

  const handleGuestSelect = (selectedGuestId) => {
    setGuestId(selectedGuestId);
    const g = guests.find((item) => item._id === selectedGuestId);
    if (g && (g.stayPackage || g.stayDuration)) {
      const pkg = g.stayPackage === 'Monthly' ? 'Monthly' : 'Daily';
      const dur = Math.max(1, Number(g.stayDuration || 1));
      setStayPackage(pkg);
      setStayDuration(dur);
      setNumberOfGuests(g.numberOfGuests || 1);
      if (roomId) {
        applyPackagePricing(roomId, pkg, dur);
      }
    }
  };

  const handlePackageChange = (pkg) => {
    setStayPackage(pkg);
    applyPackagePricing(roomId, pkg, stayDuration);
  };

  const handleDurationChange = (val) => {
    const dur = Math.max(1, Number(val || 1));
    setStayDuration(dur);
    applyPackagePricing(roomId, stayPackage, dur);
  };

  const handleCheckInDateChange = (val) => {
    setCheckInDate(val);
    if (stayPackage === 'Daily' && val && checkOutDate) {
      const start = new Date(val);
      const end = new Date(checkOutDate);
      if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end > start) {
        const days = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)));
        setStayDuration(days);
        setRoomCharges(String(unitRate * days));
      }
    }
  };

  const handleCheckOutDateChange = (val) => {
    setCheckOutDate(val);
    if (stayPackage === 'Daily' && checkInDate && val) {
      const start = new Date(checkInDate);
      const end = new Date(val);
      if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end > start) {
        const days = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)));
        setStayDuration(days);
        setRoomCharges(String(unitRate * days));
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (!roomId) {
      setFeedback({ type: 'warning', message: 'Please select an available room.' });
      return;
    }
    if (guestMode === 'existing' && !guestId) {
      setFeedback({ type: 'warning', message: 'Please select a guest or switch to Register New Guest.' });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        roomId,
        checkInDate,
        checkOutDate,
        stayPackage,
        stayDuration: Number(stayDuration || 1),
        unitRate: Number(unitRate || 0),
        roomCharges: Number(roomCharges || 0),
        numberOfGuests: Number(numberOfGuests || 1),
        specialRequests,
        advancePayment: Number(advancePayment || 0),
        paymentMethod,
        paymentReference,
        paymentRemarks,
      };

      if (guestMode === 'existing') {
        payload.guestId = guestId;
      } else {
        payload.guestData = {
          ...newGuest,
          numberOfGuests: Number(newGuest.numberOfGuests || numberOfGuests || 1),
        };
      }

      const result = await dashboardApi.checkIn(payload);
      setFeedback({
        type: 'success',
        message: `Check-in completed! Stay #${result?.booking?.bookingNumber} assigned to Room ${result?.booking?.roomId?.roomNumber}.`,
      });

      setRoomId('');
      setGuestId('');
      setRoomCharges('');
      setAdvancePayment('');
      setPaymentReference('');
      setPaymentRemarks('');
      setSpecialRequests('');
      setNewGuest({ guestId: '', fullName: '', phone: '', address: '', numberOfGuests: 1, remarks: '' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="mb-4">
        <h2 className="h4 fw-bold mb-1" style={{ color: colors.textPrimary }}>Guest Check-in</h2>
        <p className="text-muted mb-0">Assign an available room, record stay timings, room charges, and advance payment.</p>
      </div>

      {feedback && (
        <div className="mb-3">
          <FeedbackCard feedback={feedback} onClose={() => setFeedback(null)} />
        </div>
      )}

      {loading ? (
        <div className="text-center py-5"><Spinner animation="border" /></div>
      ) : (
        <Row className="g-4">
          <Col lg={7}>
            <Card className="border-0 shadow-sm" style={{ background: colors.cardBg }}>
              <Card.Header className="bg-transparent border-bottom py-3">
                <h5 className="mb-0 fw-semibold" style={{ color: colors.textPrimary }}>New Check-in Form</h5>
              </Card.Header>
              <Card.Body>
                <Form onSubmit={handleSubmit}>
                  <Row className="g-3">
                    <Col md={12}>
                      <Form.Label className="fw-semibold">Select Available Room *</Form.Label>
                      <Form.Select required value={roomId} onChange={(e) => handleRoomChange(e.target.value)}>
                        <option value="">-- Choose an Available Room --</option>
                        {availableRooms.map((room) => (
                          <option key={room._id} value={room._id}>
                            Room {room.roomNumber} ({room.roomId}) — {room.roomType || room.categoryId?.name || 'Standard'} — {formatINR(room.roomCharges || room.categoryId?.basePrice || 0)}
                          </option>
                        ))}
                      </Form.Select>
                      {availableRooms.length === 0 && (
                        <small className="text-danger">No rooms are currently available.</small>
                      )}
                    </Col>

                    <Col md={12}>
                      <Form.Label className="fw-semibold d-block">Guest Selection *</Form.Label>
                      <div className="d-flex gap-3 mb-2">
                        <Form.Check
                          type="radio"
                          id="guest-existing"
                          label="Existing Guest"
                          checked={guestMode === 'existing'}
                          onChange={() => setGuestMode('existing')}
                        />
                        <Form.Check
                          type="radio"
                          id="guest-new"
                          label="Register New Guest"
                          checked={guestMode === 'new'}
                          onChange={() => setGuestMode('new')}
                        />
                      </div>

                      {guestMode === 'existing' ? (
                        <Form.Select value={guestId} onChange={(e) => handleGuestSelect(e.target.value)}>
                          <option value="">-- Select Registered Guest --</option>
                          {guests.map((g) => (
                            <option key={g._id} value={g._id}>
                              {g.guestId} — {g.fullName} ({g.phone})
                            </option>
                          ))}
                        </Form.Select>
                      ) : (
                        <Row className="g-2 p-3 border rounded">
                          <Col md={6}>
                            <Form.Label>Guest ID</Form.Label>
                            <InputGroup>
                              <Form.Control
                                placeholder="Auto (e.g. GST-10001)"
                                value={newGuest.guestId}
                                onChange={(e) => setNewGuest({ ...newGuest, guestId: e.target.value })}
                              />
                              <Button
                                variant="outline-secondary"
                                type="button"
                                onClick={() =>
                                  setNewGuest({
                                    ...newGuest,
                                    guestId: `GST-${Math.floor(10000 + Math.random() * 90000)}`,
                                  })
                                }
                              >
                                Generate
                              </Button>
                            </InputGroup>
                          </Col>
                          <Col md={6}>
                            <Form.Label>Full Name *</Form.Label>
                            <Form.Control
                              required={guestMode === 'new'}
                              value={newGuest.fullName}
                              onChange={(e) => setNewGuest({ ...newGuest, fullName: e.target.value })}
                            />
                          </Col>
                          <Col md={6}>
                            <Form.Label>Phone Number *</Form.Label>
                            <Form.Control
                              required={guestMode === 'new'}
                              value={newGuest.phone}
                              onChange={(e) => setNewGuest({ ...newGuest, phone: e.target.value })}
                            />
                          </Col>
                          <Col md={6}>
                            <Form.Label>Address</Form.Label>
                            <Form.Control
                              value={newGuest.address}
                              onChange={(e) => setNewGuest({ ...newGuest, address: e.target.value })}
                            />
                          </Col>
                          <Col md={12}>
                            <Form.Label>Remarks</Form.Label>
                            <Form.Control
                              value={newGuest.remarks}
                              onChange={(e) => setNewGuest({ ...newGuest, remarks: e.target.value })}
                            />
                          </Col>
                        </Row>
                      )}
                    </Col>

                    <Col md={6}>
                      <Form.Label>Stay Package *</Form.Label>
                      <Form.Select value={stayPackage} onChange={(e) => handlePackageChange(e.target.value)}>
                        <option value="Daily">Daily (Per Day / Night)</option>
                        <option value="Monthly">Monthly Package</option>
                      </Form.Select>
                    </Col>
                    <Col md={6}>
                      <Form.Label>
                        {stayPackage === 'Monthly' ? 'Number of Months *' : 'Number of Days *'}
                      </Form.Label>
                      <Form.Control
                        type="number"
                        min={1}
                        required
                        value={stayDuration}
                        onChange={(e) => handleDurationChange(e.target.value)}
                      />
                    </Col>

                    <Col md={6}>
                      <Form.Label>Check-in Date & Time *</Form.Label>
                      <Form.Control
                        type="datetime-local"
                        required
                        value={checkInDate}
                        onChange={(e) => handleCheckInDateChange(e.target.value)}
                      />
                    </Col>
                    <Col md={6}>
                      <Form.Label>Expected Check-out Date & Time *</Form.Label>
                      <Form.Control
                        type="datetime-local"
                        required
                        value={checkOutDate}
                        onChange={(e) => handleCheckOutDateChange(e.target.value)}
                      />
                    </Col>

                    <Col md={6}>
                      <Form.Label>
                        Total Room Charges (₹) *
                        {unitRate > 0 && (
                          <small className="text-muted ms-2">
                            ({formatINR(unitRate)} × {stayDuration} {stayPackage === 'Monthly' ? 'mo' : 'day(s)'})
                          </small>
                        )}
                      </Form.Label>
                      <Form.Control
                        type="number"
                        min={0}
                        required
                        value={roomCharges}
                        onChange={(e) => setRoomCharges(e.target.value)}
                      />
                    </Col>
                    <Col md={6}>
                      <Form.Label>Number of Guests</Form.Label>
                      <Form.Control
                        type="number"
                        min={1}
                        value={numberOfGuests}
                        onChange={(e) => setNumberOfGuests(e.target.value)}
                      />
                    </Col>

                    <Col md={12}>
                      <hr className="my-2" />
                      <h6 className="fw-semibold mb-2">Advance Payment (Optional)</h6>
                    </Col>
                    <Col md={4}>
                      <Form.Label>Advance Amount (₹)</Form.Label>
                      <Form.Control
                        type="number"
                        min={0}
                        placeholder="0"
                        value={advancePayment}
                        onChange={(e) => setAdvancePayment(e.target.value)}
                      />
                    </Col>
                    <Col md={4}>
                      <Form.Label>Payment Method</Form.Label>
                      <Form.Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                        <option value="Cash">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                      </Form.Select>
                    </Col>
                    <Col md={4}>
                      <Form.Label>Payment Reference</Form.Label>
                      <Form.Control
                        placeholder="UPI / Ref No."
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                      />
                    </Col>

                    <Col md={12}>
                      <Form.Label>Special Requests / Remarks</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={2}
                        value={specialRequests}
                        onChange={(e) => setSpecialRequests(e.target.value)}
                      />
                    </Col>

                    <Col md={12} className="pt-2">
                      <Button type="submit" variant="primary" disabled={submitting || availableRooms.length === 0}>
                        {submitting ? 'Processing Check-in...' : 'Complete Check-in'}
                      </Button>
                    </Col>
                  </Row>
                </Form>
              </Card.Body>
            </Card>
          </Col>

          <Col lg={5}>
            <Card className="border-0 shadow-sm" style={{ background: colors.cardBg }}>
              <Card.Header className="bg-transparent border-bottom py-3">
                <h5 className="mb-0 fw-semibold" style={{ color: colors.textPrimary }}>
                  Currently Checked-in ({activeStays.length})
                </h5>
              </Card.Header>
              <Card.Body className="p-0">
                <Table responsive hover variant={isDark ? 'dark' : undefined} className="mb-0 align-middle" size="sm">
                  <thead>
                    <tr>
                      <th>Stay</th>
                      <th>Room</th>
                      <th>Guest</th>
                      <th>Check-in</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeStays.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="text-center py-4 text-muted">No active stays.</td>
                      </tr>
                    ) : (
                      activeStays.map((stay) => (
                        <tr key={stay._id}>
                          <td className="fw-semibold">#{stay.bookingNumber}</td>
                          <td><Badge bg="warning" text="dark">Room {stay.roomId?.roomNumber}</Badge></td>
                          <td>
                            <div>{stay.guestId?.fullName}</div>
                            <small className="text-muted">{stay.guestId?.phone}</small>
                          </td>
                          <td><small>{formatDisplayDateTime(stay.checkInDate)}</small></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </Table>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      )}
    </div>
  );
}

export default CheckInPage;
