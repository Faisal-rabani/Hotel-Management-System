import { useEffect, useMemo, useState } from 'react';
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
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEdit, faHistory, faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import { dashboardApi, getApiErrorMessage } from '../services/api.js';
import FeedbackCard from '../components/FeedbackCard.jsx';
import { formatINR } from '../utils/currency.js';
import { formatDisplayDateTime } from '../utils/date.js';
import { useTheme } from '../context/ThemeContext.jsx';

const STATUS_COLORS = {
  Available: 'success',
  Occupied: 'warning',
  Maintenance: 'danger',
};

const emptyForm = {
  roomId: '',
  roomNumber: '',
  roomType: 'Standard',
  roomCharges: '',
  monthlyRate: '',
  categoryId: '',
  status: 'Available',
  floor: 1,
  notes: '',
};

function RoomsPage() {
  const { colors, isDark } = useTheme();
  const [rooms, setRooms] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [historyModal, setHistoryModal] = useState({ show: false, room: null, history: [], loading: false });
  const [deleteModal, setDeleteModal] = useState({ show: false, room: null, deleting: false });

  const loadData = async () => {
    try {
      setLoading(true);
      const [roomsData, catsData] = await Promise.all([
        dashboardApi.getRooms(),
        dashboardApi.getRoomCategories(),
      ]);
      setRooms(roomsData);
      setCategories(catsData);
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredRooms = useMemo(() => {
    return rooms.filter((room) => {
      if (statusFilter !== 'All' && room.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        String(room.roomNumber || '').toLowerCase().includes(q) ||
        String(room.roomId || '').toLowerCase().includes(q) ||
        String(room.roomType || '').toLowerCase().includes(q) ||
        String(room.currentGuestId?.fullName || '').toLowerCase().includes(q)
      );
    });
  }, [rooms, statusFilter, search]);

  const openCreateModal = () => {
    setEditingRoom(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEditModal = (room) => {
    setEditingRoom(room);
    setForm({
      roomId: room.roomId || '',
      roomNumber: room.roomNumber || '',
      roomType: room.roomType || room.categoryId?.name || 'Standard',
      roomCharges: room.roomCharges ?? room.categoryId?.basePrice ?? '',
      monthlyRate: room.monthlyRate ?? '',
      categoryId: room.categoryId?._id || '',
      status: room.status || 'Available',
      floor: room.floor ?? 1,
      notes: room.notes || '',
    });
    setShowModal(true);
  };

  const handleCategoryChange = (catId) => {
    const cat = categories.find((c) => c._id === catId);
    setForm((prev) => ({
      ...prev,
      categoryId: catId,
      roomType: cat ? cat.name : prev.roomType,
      roomCharges: cat ? cat.basePrice : prev.roomCharges,
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const payload = {
        ...form,
        roomCharges: Number(form.roomCharges || 0),
        monthlyRate: Number(form.monthlyRate || 0),
        floor: Number(form.floor || 1),
        categoryId: form.categoryId || undefined,
      };
      if (editingRoom) {
        await dashboardApi.updateRoom(editingRoom._id, payload);
        setFeedback({ type: 'success', message: `Room ${form.roomNumber} updated successfully.` });
      } else {
        await dashboardApi.createRoom(payload);
        setFeedback({ type: 'success', message: `Room ${form.roomNumber} added successfully.` });
      }
      setShowModal(false);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const openDeleteModal = (room) => {
    setDeleteModal({ show: true, room, deleting: false });
  };

  const confirmDelete = async () => {
    const room = deleteModal.room;
    if (!room) return;
    setDeleteModal((prev) => ({ ...prev, deleting: true }));
    try {
      await dashboardApi.deleteRoom(room._id);
      setFeedback({
        type: 'success',
        message: `Room ${room.roomNumber} and all associated stays, water/tea orders, payments, and invoices deleted.`,
      });
      setDeleteModal({ show: false, room: null, deleting: false });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
      setDeleteModal((prev) => ({ ...prev, deleting: false }));
    }
  };

  const openHistory = async (room) => {
    setHistoryModal({ show: true, room, history: [], loading: true });
    try {
      const res = await dashboardApi.getRoomHistory(room._id);
      setHistoryModal({ show: true, room: res.room || room, history: res.history || [], loading: false });
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
      setHistoryModal((prev) => ({ ...prev, loading: false }));
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h2 className="h4 fw-bold mb-1" style={{ color: colors.textPrimary }}>Room Inventory</h2>
          <p className="text-muted mb-0">Manage rooms, rates, statuses, assigned guests, and occupancy history.</p>
        </div>
        <Button variant="primary" onClick={openCreateModal}>
          <FontAwesomeIcon icon={faPlus} className="me-2" />
          Add Room
        </Button>
      </div>

      {feedback && (
        <div className="mb-3">
          <FeedbackCard feedback={feedback} onClose={() => setFeedback(null)} />
        </div>
      )}

      <Card className="border-0 shadow-sm mb-4" style={{ background: colors.cardBg }}>
        <Card.Body>
          <Row className="g-3">
            <Col md={6}>
              <Form.Control
                placeholder="Search by Room ID, Room Number, Type, or Assigned Guest..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </Col>
            <Col md={3}>
              <Form.Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="All">All Statuses</option>
                <option value="Available">Available</option>
                <option value="Occupied">Occupied</option>
                <option value="Maintenance">Maintenance</option>
              </Form.Select>
            </Col>
          </Row>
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
                  <th>Room ID</th>
                  <th>Room No.</th>
                  <th>Room Type</th>
                  <th>Per Day (1 Night)</th>
                  <th>Monthly Package</th>
                  <th>Floor</th>
                  <th>Status</th>
                  <th>Current Guest</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRooms.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-4 text-muted">No rooms found.</td>
                  </tr>
                ) : (
                  filteredRooms.map((room) => (
                    <tr key={room._id}>
                      <td className="fw-semibold">{room.roomId || `RM-${room.roomNumber}`}</td>
                      <td className="fw-bold">{room.roomNumber}</td>
                      <td>{room.roomType || room.categoryId?.name || 'Standard'}</td>
                      <td>{formatINR(room.roomCharges || room.categoryId?.basePrice || 0)}/day</td>
                      <td>{room.monthlyRate > 0 ? `${formatINR(room.monthlyRate)}/mo` : '—'}</td>
                      <td>{room.floor ?? 1}</td>
                      <td>
                        <Badge bg={STATUS_COLORS[room.status] || 'secondary'}>{room.status}</Badge>
                      </td>
                      <td>
                        {room.currentGuestId ? (
                          <div>
                            <div className="fw-semibold">{room.currentGuestId.fullName}</div>
                            <small className="text-muted">
                              {room.currentGuestId.guestId} • Stay #{room.currentBookingId?.bookingNumber || '-'}
                            </small>
                          </div>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td className="text-end">
                        <div className="d-inline-flex gap-2">
                          <Button size="sm" variant="outline-info" onClick={() => openHistory(room)} title="Occupancy History">
                            <FontAwesomeIcon icon={faHistory} />
                          </Button>
                          <Button size="sm" variant="outline-primary" onClick={() => openEditModal(room)} title="Edit Room">
                            <FontAwesomeIcon icon={faEdit} />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline-danger"
                            onClick={() => openDeleteModal(room)}
                            title="Delete Room"
                          >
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

      {/* Add/Edit Room Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton>
            <Modal.Title>{editingRoom ? `Edit Room ${editingRoom.roomNumber}` : 'Add New Room'}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Row className="g-3">
              <Col md={6}>
                <Form.Label>Room ID</Form.Label>
                <Form.Control
                  placeholder="Auto (e.g. RM-101)"
                  value={form.roomId}
                  onChange={(e) => setForm({ ...form, roomId: e.target.value })}
                />
              </Col>
              <Col md={6}>
                <Form.Label>Room Number *</Form.Label>
                <Form.Control
                  required
                  placeholder="e.g. 101"
                  value={form.roomNumber}
                  onChange={(e) => setForm({ ...form, roomNumber: e.target.value })}
                />
              </Col>
              {categories.length > 0 && (
                <Col md={12}>
                  <Form.Label>Room Category (Optional preset)</Form.Label>
                  <Form.Select value={form.categoryId} onChange={(e) => handleCategoryChange(e.target.value)}>
                    <option value="">-- Custom / None --</option>
                    {categories.map((cat) => (
                      <option key={cat._id} value={cat._id}>
                        {cat.name} ({formatINR(cat.basePrice)})
                      </option>
                    ))}
                  </Form.Select>
                </Col>
              )}
              <Col md={6}>
                <Form.Label>Room Type *</Form.Label>
                <Form.Control
                  required
                  placeholder="e.g. Deluxe, Suite, Standard"
                  value={form.roomType}
                  onChange={(e) => setForm({ ...form, roomType: e.target.value })}
                />
              </Col>
              <Col md={6}>
                <Form.Label>Per Day Rate (1 Day / Night) (₹) *</Form.Label>
                <Form.Control
                  type="number"
                  min={0}
                  required
                  placeholder="e.g. 2500"
                  value={form.roomCharges}
                  onChange={(e) => setForm({ ...form, roomCharges: e.target.value })}
                />
              </Col>
              <Col md={6}>
                <Form.Label>Monthly Package Rate (1 Month) (₹)</Form.Label>
                <Form.Control
                  type="number"
                  min={0}
                  placeholder="e.g. 45000 (optional)"
                  value={form.monthlyRate}
                  onChange={(e) => setForm({ ...form, monthlyRate: e.target.value })}
                />
              </Col>
              <Col md={6}>
                <Form.Label>Floor</Form.Label>
                <Form.Control
                  type="number"
                  value={form.floor}
                  onChange={(e) => setForm({ ...form, floor: e.target.value })}
                />
              </Col>
              <Col md={6}>
                <Form.Label>Status</Form.Label>
                <Form.Select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  disabled={editingRoom?.status === 'Occupied'}
                >
                  <option value="Available">Available</option>
                  {editingRoom?.status === 'Occupied' && <option value="Occupied">Occupied</option>}
                  <option value="Maintenance">Maintenance</option>
                </Form.Select>
              </Col>
              <Col md={12}>
                <Form.Label>Notes</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Room'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Occupancy History Modal */}
      <Modal
        show={historyModal.show}
        onHide={() => setHistoryModal({ show: false, room: null, history: [], loading: false })}
        size="lg"
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title>Occupancy History — Room {historyModal.room?.roomNumber}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {historyModal.loading ? (
            <div className="text-center py-4"><Spinner animation="border" /></div>
          ) : historyModal.history.length === 0 ? (
            <p className="text-muted mb-0">No occupancy history found for this room.</p>
          ) : (
            <Table responsive hover size="sm" className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Stay ID</th>
                  <th>Guest</th>
                  <th>Check-in</th>
                  <th>Check-out</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {historyModal.history.map((stay) => (
                  <tr key={stay._id}>
                    <td className="fw-semibold">#{stay.bookingNumber}</td>
                    <td>
                      <div>{stay.guestId?.fullName || 'N/A'}</div>
                      <small className="text-muted">{stay.guestId?.guestId} • {stay.guestId?.phone}</small>
                    </td>
                    <td>{formatDisplayDateTime(stay.checkInDate)}</td>
                    <td>{formatDisplayDateTime(stay.actualCheckOutDate || stay.checkOutDate)}</td>
                    <td>{formatINR(stay.totalPrice)}</td>
                    <td><Badge bg={stay.status === 'CheckedIn' ? 'success' : 'secondary'}>{stay.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Modal.Body>
      </Modal>
      {/* Delete Room Confirmation Modal */}
      <Modal
        show={deleteModal.show}
        onHide={() => !deleteModal.deleting && setDeleteModal({ show: false, room: null, deleting: false })}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title>Delete Room {deleteModal.room?.roomNumber}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="mb-1">
            Are you sure you want to delete <strong>Room {deleteModal.room?.roomNumber}</strong>?
          </p>
          <small className="text-muted">
            This will delete the room and its stays, water bottle &amp; tea orders, and payments. Invoices will be preserved for billing history.
          </small>
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="secondary"
            disabled={deleteModal.deleting}
            onClick={() => setDeleteModal({ show: false, room: null, deleting: false })}
          >
            Cancel
          </Button>
          <Button variant="danger" disabled={deleteModal.deleting} onClick={confirmDelete}>
            {deleteModal.deleting ? 'Deleting...' : 'Delete Room'}
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}

export default RoomsPage;
