import { useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Col,
  Form,
  InputGroup,
  Modal,
  Row,
  Spinner,
  Table,
} from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEdit, faHistory, faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import { dashboardApi, getApiErrorMessage } from '../services/api.js';
import FeedbackCard from '../components/FeedbackCard.jsx';
import { formatINR } from '../utils/currency.js';
import { formatDisplayDateTime } from '../utils/date.js';
import { useTheme } from '../context/ThemeContext.jsx';

const emptyForm = {
  guestId: '',
  fullName: '',
  phone: '',
  address: '',
  numberOfGuests: 1,
  assignedRoomId: '',
  assignedRoomNumber: '',
  stayPackage: 'Daily',
  stayDuration: 1,
  remarks: '',
};

function GuestsPage() {
  const { colors, isDark } = useTheme();
  const [guests, setGuests] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [search, setSearch] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingGuest, setEditingGuest] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [historyModal, setHistoryModal] = useState({
    show: false,
    loading: false,
    guest: null,
    stays: [],
    payments: [],
    waterSupplies: [],
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [guestsData, roomsData] = await Promise.all([
        dashboardApi.getGuests(),
        dashboardApi.getRooms(),
      ]);
      setGuests(guestsData);
      setRooms(roomsData);
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredGuests = useMemo(() => {
    if (!search.trim()) return guests;
    const q = search.trim().toLowerCase();
    return guests.filter(
      (g) =>
        String(g.guestId || '').toLowerCase().includes(q) ||
        String(g.fullName || '').toLowerCase().includes(q) ||
        String(g.phone || '').toLowerCase().includes(q) ||
        String(g.assignedRoomNumber || '').toLowerCase().includes(q)
    );
  }, [guests, search]);

  const openCreateModal = () => {
    setEditingGuest(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEditModal = (guest) => {
    setEditingGuest(guest);
    setForm({
      guestId: guest.guestId || '',
      fullName: guest.fullName || '',
      phone: guest.phone || '',
      address: guest.address || '',
      numberOfGuests: guest.numberOfGuests || 1,
      assignedRoomId: guest.assignedRoomId?._id || '',
      assignedRoomNumber: guest.assignedRoomNumber || guest.assignedRoomId?.roomNumber || '',
      stayPackage: guest.stayPackage || 'Daily',
      stayDuration: guest.stayDuration || 1,
      remarks: guest.remarks || '',
    });
    setShowModal(true);
  };

  const handleRoomSelect = (roomId) => {
    const room = rooms.find((r) => r._id === roomId);
    setForm((prev) => ({
      ...prev,
      assignedRoomId: roomId,
      assignedRoomNumber: room ? room.roomNumber : '',
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const payload = {
        ...form,
        numberOfGuests: Number(form.numberOfGuests || 1),
        assignedRoomId: form.assignedRoomId || null,
      };
      if (editingGuest) {
        await dashboardApi.updateGuest(editingGuest._id, payload);
        setFeedback({ type: 'success', message: `Guest ${form.fullName} updated.` });
      } else {
        await dashboardApi.createGuest(payload);
        setFeedback({ type: 'success', message: `Guest ${form.fullName} registered.` });
      }
      setShowModal(false);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (guest) => {
    if (!window.confirm(`Delete guest ${guest.fullName}?`)) return;
    try {
      await dashboardApi.deleteGuest(guest._id);
      setFeedback({ type: 'success', message: `Guest ${guest.fullName} deleted.` });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    }
  };

  const openHistory = async (guest) => {
    setHistoryModal({ show: true, loading: true, guest, stays: [], payments: [], waterSupplies: [] });
    try {
      const data = await dashboardApi.getGuestHistory(guest._id);
      setHistoryModal({
        show: true,
        loading: false,
        guest: data.guest || guest,
        stays: data.stays || [],
        payments: data.payments || [],
        waterSupplies: data.waterSupplies || [],
      });
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
      setHistoryModal((prev) => ({ ...prev, loading: false }));
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h2 className="h4 fw-bold mb-1" style={{ color: colors.textPrimary }}>Guest Management</h2>
          <p className="text-muted mb-0">Register guests manually and view complete stay history.</p>
        </div>
        <Button variant="primary" onClick={openCreateModal}>
          <FontAwesomeIcon icon={faPlus} className="me-2" />
          Register Guest
        </Button>
      </div>

      {feedback && (
        <div className="mb-3">
          <FeedbackCard feedback={feedback} onClose={() => setFeedback(null)} />
        </div>
      )}

      <Card className="border-0 shadow-sm mb-4" style={{ background: colors.cardBg }}>
        <Card.Body>
          <Form.Control
            placeholder="Search by Guest ID, Full Name, Phone, or Room Number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Card.Body>
      </Card>

      <Card className="border-0 shadow-sm" style={{ background: colors.cardBg }}>
        <Card.Body className="p-0">
          {loading ? (
            <div className="text-center py-5"><Spinner animation="border" /></div>
          ) : (
            <Table responsive hover variant={isDark ? 'dark' : undefined} className="mb-0 align-middle">
              <thead>
                <tr>
                  <th>Guest ID</th>
                  <th>Full Name</th>
                  <th>Phone</th>
                  <th>Address</th>
                  <th>Guests</th>
                  <th>Assigned Room</th>
                  <th>Package / Duration</th>
                  <th>Remarks</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredGuests.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-4 text-muted">No guests registered yet.</td>
                  </tr>
                ) : (
                  filteredGuests.map((guest) => (
                    <tr key={guest._id}>
                      <td className="fw-semibold">{guest.guestId || '—'}</td>
                      <td className="fw-semibold">{guest.fullName}</td>
                      <td>{guest.phone}</td>
                      <td>{guest.address || '—'}</td>
                      <td>{guest.numberOfGuests || 1}</td>
                      <td>
                        {guest.assignedRoomId || guest.assignedRoomNumber ? (
                          <Badge bg="warning" text="dark">
                            Room {guest.assignedRoomId?.roomNumber || guest.assignedRoomNumber}
                          </Badge>
                        ) : (
                          <span className="text-muted">Unassigned</span>
                        )}
                      </td>
                      <td>
                        <Badge bg="info">
                          {guest.stayPackage === 'Monthly'
                            ? `Monthly (${guest.stayDuration || 1} mo)`
                            : `Daily (${guest.stayDuration || 1} day${(guest.stayDuration || 1) > 1 ? 's' : ''})`}
                        </Badge>
                      </td>
                      <td>{guest.remarks || '—'}</td>
                      <td className="text-end">
                        <div className="d-inline-flex gap-2">
                          <Button size="sm" variant="outline-info" onClick={() => openHistory(guest)} title="Stay History">
                            <FontAwesomeIcon icon={faHistory} />
                          </Button>
                          <Button size="sm" variant="outline-primary" onClick={() => openEditModal(guest)} title="Edit Guest">
                            <FontAwesomeIcon icon={faEdit} />
                          </Button>
                          <Button size="sm" variant="outline-danger" onClick={() => handleDelete(guest)} title="Delete Guest">
                            <FontAwesomeIcon icon={faTrash} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>

      {/* Register/Edit Guest Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton>
            <Modal.Title>{editingGuest ? `Edit Guest (${editingGuest.guestId})` : 'Register Guest'}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Row className="g-3">
              <Col md={6}>
                <Form.Label>Guest ID</Form.Label>
                <InputGroup>
                  <Form.Control
                    placeholder="Auto (e.g. GST-10001)"
                    value={form.guestId}
                    onChange={(e) => setForm({ ...form, guestId: e.target.value })}
                  />
                  <Button
                    variant="outline-secondary"
                    type="button"
                    onClick={() =>
                      setForm({ ...form, guestId: `GST-${Math.floor(10000 + Math.random() * 90000)}` })
                    }
                  >
                    Generate
                  </Button>
                </InputGroup>
              </Col>
              <Col md={6}>
                <Form.Label>Number of Guests *</Form.Label>
                <Form.Control
                  type="number"
                  min={1}
                  required
                  value={form.numberOfGuests}
                  onChange={(e) => setForm({ ...form, numberOfGuests: e.target.value })}
                />
              </Col>
              <Col md={6}>
                <Form.Label>Full Name *</Form.Label>
                <Form.Control
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                />
              </Col>
              <Col md={6}>
                <Form.Label>Phone Number *</Form.Label>
                <Form.Control
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </Col>
              <Col md={12}>
                <Form.Label>Address</Form.Label>
                <Form.Control
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </Col>
              <Col md={12}>
                <Form.Label>Assigned Room (Optional)</Form.Label>
                <Form.Select value={form.assignedRoomId} onChange={(e) => handleRoomSelect(e.target.value)}>
                  <option value="">-- Not assigned --</option>
                  {rooms.map((r) => (
                    <option key={r._id} value={r._id}>
                      Room {r.roomNumber} ({r.roomId}) — {r.status}
                    </option>
                  ))}
                </Form.Select>
              </Col>
              <Col md={6}>
                <Form.Label>Stay Package</Form.Label>
                <Form.Select
                  value={form.stayPackage}
                  onChange={(e) => setForm({ ...form, stayPackage: e.target.value })}
                >
                  <option value="Daily">Daily (Per Day / Night)</option>
                  <option value="Monthly">Monthly Package</option>
                </Form.Select>
              </Col>
              <Col md={6}>
                <Form.Label>
                  {form.stayPackage === 'Monthly' ? 'Duration (Months) *' : 'Duration (Days) *'}
                </Form.Label>
                <Form.Control
                  type="number"
                  min={1}
                  required
                  value={form.stayDuration}
                  onChange={(e) => setForm({ ...form, stayDuration: Number(e.target.value || 1) })}
                />
              </Col>
              <Col md={12}>
                <Form.Label>Additional Remarks</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={2}
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                />
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Guest'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Guest Stay History Modal */}
      <Modal
        show={historyModal.show}
        onHide={() => setHistoryModal((prev) => ({ ...prev, show: false }))}
        size="lg"
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title>
            Stay History — {historyModal.guest?.fullName} ({historyModal.guest?.guestId})
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {historyModal.loading ? (
            <div className="text-center py-4"><Spinner animation="border" /></div>
          ) : historyModal.stays.length === 0 ? (
            <p className="text-muted mb-0">No stays recorded for this guest yet.</p>
          ) : (
            <Table responsive size="sm" className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Stay ID</th>
                  <th>Room</th>
                  <th>Check-in</th>
                  <th>Check-out</th>
                  <th>Room</th>
                  <th>Water</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {historyModal.stays.map((stay) => (
                  <tr key={stay._id}>
                    <td className="fw-semibold">#{stay.bookingNumber}</td>
                    <td>Room {stay.roomId?.roomNumber || '-'}</td>
                    <td>{formatDisplayDateTime(stay.checkInDate)}</td>
                    <td>{formatDisplayDateTime(stay.actualCheckOutDate || stay.checkOutDate)}</td>
                    <td>{formatINR(stay.roomCharges)}</td>
                    <td>{formatINR(stay.waterBottleCharges)}</td>
                    <td className="fw-semibold">{formatINR(stay.totalPrice)}</td>
                    <td><Badge bg={stay.status === 'CheckedIn' ? 'success' : 'secondary'}>{stay.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Modal.Body>
      </Modal>
    </div>
  );
}

export default GuestsPage;
