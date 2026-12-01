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
  Tab,
  Table,
  Tabs,
} from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import { dashboardApi, getApiErrorMessage } from '../services/api.js';
import { getCurrentUser } from '../services/auth.js';
import FeedbackCard from '../components/FeedbackCard.jsx';
import { formatINR } from '../utils/currency.js';
import { useTheme } from '../context/ThemeContext.jsx';

function SettingsPage() {
  const { colors, isDark } = useTheme();
  const currentUser = getCurrentUser('dashboard');
  const isAdminOrManager = ['Admin', 'Manager'].includes(currentUser?.role);

  const [categories, setCategories] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [catModal, setCatModal] = useState(false);
  const [catForm, setCatForm] = useState({ name: '', basePrice: '', description: '' });

  const [empModal, setEmpModal] = useState(false);
  const [empForm, setEmpForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'Receptionist',
    shift: 'Morning',
    salary: 25000,
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const cats = await dashboardApi.getRoomCategories();
      setCategories(cats);
      if (isAdminOrManager) {
        const emps = await dashboardApi.getEmployees();
        setEmployees(emps);
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    try {
      await dashboardApi.createRoomCategory({
        name: catForm.name,
        basePrice: Number(catForm.basePrice || 0),
        description: catForm.description,
      });
      setFeedback({ type: 'success', message: 'Room category added.' });
      setCatModal(false);
      setCatForm({ name: '', basePrice: '', description: '' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    }
  };

  const handleDeleteCategory = async (id) => {
    if (!window.confirm('Delete this room category?')) return;
    try {
      await dashboardApi.deleteRoomCategory(id);
      setFeedback({ type: 'success', message: 'Room category deleted.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    }
  };

  const handleCreateEmployee = async (e) => {
    e.preventDefault();
    try {
      await dashboardApi.createEmployee({
        ...empForm,
        salary: Number(empForm.salary || 0),
      });
      setFeedback({ type: 'success', message: 'Staff account created.' });
      setEmpModal(false);
      setEmpForm({ fullName: '', email: '', password: '', role: 'Receptionist', shift: 'Morning', salary: 25000 });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    }
  };

  const handleToggleEmployee = async (emp) => {
    try {
      await dashboardApi.setEmployeeActiveStatus(emp._id, !emp.isActive);
      setFeedback({ type: 'success', message: `Updated ${emp.fullName} status.` });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'danger', message: getApiErrorMessage(err) });
    }
  };

  return (
    <div>
      <div className="mb-4">
        <h2 className="h4 fw-bold mb-1" style={{ color: colors.textPrimary }}>Settings</h2>
        <p className="text-muted mb-0">Manage your account, room category presets, and internal staff access.</p>
      </div>

      {feedback && (
        <div className="mb-3">
          <FeedbackCard feedback={feedback} onClose={() => setFeedback(null)} />
        </div>
      )}

      {loading ? (
        <div className="text-center py-5"><Spinner animation="border" /></div>
      ) : (
        <Tabs defaultActiveKey="profile" className="mb-3">
          <Tab eventKey="profile" title="My Account">
            <Card className="border-0 shadow-sm" style={{ background: colors.cardBg }}>
              <Card.Body>
                <Row className="g-3">
                  <Col md={4}><strong>Full Name:</strong><div>{currentUser?.fullName || 'N/A'}</div></Col>
                  <Col md={4}><strong>Email:</strong><div>{currentUser?.email || 'N/A'}</div></Col>
                  <Col md={2}><strong>Role:</strong><div><Badge bg="primary">{currentUser?.role}</Badge></div></Col>
                  <Col md={2}><strong>Shift:</strong><div>{currentUser?.shift || 'Morning'}</div></Col>
                </Row>
              </Card.Body>
            </Card>
          </Tab>

          <Tab eventKey="categories" title="Room Categories">
            <Card className="border-0 shadow-sm" style={{ background: colors.cardBg }}>
              <Card.Header className="bg-transparent border-bottom py-3 d-flex justify-content-between align-items-center">
                <h5 className="mb-0 fw-semibold">Room Category Presets</h5>
                <Button size="sm" variant="primary" onClick={() => setCatModal(true)}>
                  <FontAwesomeIcon icon={faPlus} className="me-1" /> Add Category
                </Button>
              </Card.Header>
              <Card.Body className="p-0">
                <Table responsive hover variant={isDark ? 'dark' : undefined} className="mb-0 align-middle">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Base Price</th>
                      <th>Description</th>
                      <th className="text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.length === 0 ? (
                      <tr><td colSpan={4} className="text-center py-4 text-muted">No categories defined.</td></tr>
                    ) : (
                      categories.map((cat) => (
                        <tr key={cat._id}>
                          <td className="fw-semibold">{cat.name}</td>
                          <td>{formatINR(cat.basePrice)}</td>
                          <td>{cat.description || '—'}</td>
                          <td className="text-end">
                            <Button size="sm" variant="outline-danger" onClick={() => handleDeleteCategory(cat._id)}>
                              <FontAwesomeIcon icon={faTrash} />
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </Table>
              </Card.Body>
            </Card>
          </Tab>

          {isAdminOrManager && (
            <Tab eventKey="staff" title="Staff Accounts">
              <Card className="border-0 shadow-sm" style={{ background: colors.cardBg }}>
                <Card.Header className="bg-transparent border-bottom py-3 d-flex justify-content-between align-items-center">
                  <h5 className="mb-0 fw-semibold">Admin & Receptionist Accounts</h5>
                  <Button size="sm" variant="primary" onClick={() => setEmpModal(true)}>
                    <FontAwesomeIcon icon={faPlus} className="me-1" /> Add Staff
                  </Button>
                </Card.Header>
                <Card.Body className="p-0">
                  <Table responsive hover variant={isDark ? 'dark' : undefined} className="mb-0 align-middle">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Role</th>
                        <th>Shift</th>
                        <th>Status</th>
                        <th className="text-end">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {employees.map((emp) => (
                        <tr key={emp._id}>
                          <td className="fw-semibold">{emp.fullName}</td>
                          <td>{emp.email}</td>
                          <td><Badge bg="info">{emp.role}</Badge></td>
                          <td>{emp.shift}</td>
                          <td>
                            <Badge bg={emp.isActive ? 'success' : 'secondary'}>
                              {emp.isActive ? 'Active' : 'Inactive'}
                            </Badge>
                          </td>
                          <td className="text-end">
                            <Button size="sm" variant="outline-secondary" onClick={() => handleToggleEmployee(emp)}>
                              {emp.isActive ? 'Deactivate' : 'Activate'}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </Card.Body>
              </Card>
            </Tab>
          )}
        </Tabs>
      )}

      {/* Add Category Modal */}
      <Modal show={catModal} onHide={() => setCatModal(false)} centered>
        <Form onSubmit={handleCreateCategory}>
          <Modal.Header closeButton><Modal.Title>Add Room Category</Modal.Title></Modal.Header>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>Category Name *</Form.Label>
              <Form.Control required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Base Price (₹) *</Form.Label>
              <Form.Control type="number" min={0} required value={catForm.basePrice} onChange={(e) => setCatForm({ ...catForm, basePrice: e.target.value })} />
            </Form.Group>
            <Form.Group>
              <Form.Label>Description</Form.Label>
              <Form.Control value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setCatModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save</Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Add Staff Modal */}
      <Modal show={empModal} onHide={() => setEmpModal(false)} centered>
        <Form onSubmit={handleCreateEmployee}>
          <Modal.Header closeButton><Modal.Title>Add Staff Account</Modal.Title></Modal.Header>
          <Modal.Body>
            <Row className="g-3">
              <Col md={12}>
                <Form.Label>Full Name *</Form.Label>
                <Form.Control required value={empForm.fullName} onChange={(e) => setEmpForm({ ...empForm, fullName: e.target.value })} />
              </Col>
              <Col md={12}>
                <Form.Label>Email *</Form.Label>
                <Form.Control type="email" required value={empForm.email} onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })} />
              </Col>
              <Col md={12}>
                <Form.Label>Password *</Form.Label>
                <Form.Control type="password" minLength={6} required value={empForm.password} onChange={(e) => setEmpForm({ ...empForm, password: e.target.value })} />
              </Col>
              <Col md={6}>
                <Form.Label>Role</Form.Label>
                <Form.Select value={empForm.role} onChange={(e) => setEmpForm({ ...empForm, role: e.target.value })}>
                  <option value="Receptionist">Receptionist</option>
                  <option value="Manager">Manager</option>
                  <option value="Admin">Admin</option>
                </Form.Select>
              </Col>
              <Col md={6}>
                <Form.Label>Shift</Form.Label>
                <Form.Select value={empForm.shift} onChange={(e) => setEmpForm({ ...empForm, shift: e.target.value })}>
                  <option value="Morning">Morning</option>
                  <option value="Evening">Evening</option>
                  <option value="Night">Night</option>
                </Form.Select>
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setEmpModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Create Staff</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
}

export default SettingsPage;
