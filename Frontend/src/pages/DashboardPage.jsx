import { useEffect, useState } from 'react';
import { Row, Col, Table, Card, Spinner, Alert, Badge } from 'react-bootstrap';
import { dashboardApi, getApiErrorMessage } from '../services/api.js';
import { formatDisplayDateTime } from '../utils/date.js';
import { formatINR } from '../utils/currency.js';
import StatCard from '../components/StatCard.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import {
  faBed,
  faDoorOpen,
  faUserCheck,
  faRightToBracket,
  faRightFromBracket,
  faMoneyBillWave,
  faClock,
  faBottleWater,
  faMugHot,
} from '@fortawesome/free-solid-svg-icons';

const STATUS_BADGE = {
  CheckedIn: 'success',
  CheckedOut: 'secondary',
  Confirmed: 'primary',
  Pending: 'warning',
  Cancelled: 'danger',
};

function DashboardPage() {
  const { colors, isDark } = useTheme();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const data = await dashboardApi.getDashboardStats();
        setStats(data);
        setError(null);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center py-5">
        <Spinner animation="border" variant="primary" />
      </div>
    );
  }

  if (error) return <Alert variant="danger">{error}</Alert>;
  if (!stats) return null;

  const { cards, recentStays = [], recentPayments = [], recentWaterSupplies = [] } = stats;

  return (
    <div>
      <div className="mb-4">
        <h2 className="h4 fw-bold mb-1" style={{ color: colors.textPrimary }}>
          Hotel Control Panel Dashboard
        </h2>
        <p className="text-muted mb-0">Live overview of rooms, stays, payments, and water bottle sales.</p>
      </div>

      <Row className="g-3 mb-4">
        <Col xs={12} sm={6} xl={3}>
          <StatCard title="Total Rooms" value={cards.totalRooms} icon={faBed} color="primary" />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <StatCard title="Available Rooms" value={cards.availableRooms} icon={faDoorOpen} color="success" />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <StatCard title="Occupied Rooms" value={cards.occupiedRooms} icon={faUserCheck} color="warning" />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <StatCard title="Today's Check-ins" value={cards.todaysCheckIns} icon={faRightToBracket} color="info" />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <StatCard title="Today's Check-outs" value={cards.todaysCheckOuts} icon={faRightFromBracket} color="secondary" />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <StatCard
            title="Total Payments Received"
            value={formatINR(cards.totalPaymentsReceived)}
            icon={faMoneyBillWave}
            color="success"
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <StatCard
            title="Pending Payments"
            value={formatINR(cards.pendingPayments)}
            icon={faClock}
            color="danger"
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <StatCard
            title={`Water Bottle Sales (${cards.waterBottlesSold || 0})`}
            value={formatINR(cards.waterBottleSales)}
            icon={faBottleWater}
            color="info"
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <StatCard
            title={`Tea Sales (${cards.teaCupsSold || 0} cups)`}
            value={formatINR(cards.teaSales || 0)}
            icon={faMugHot}
            color="warning"
          />
        </Col>
      </Row>

      <Row className="g-4">
        <Col lg={12}>
          <Card className="border-0 shadow-sm" style={{ background: colors.cardBg }}>
            <Card.Header className="bg-transparent border-bottom py-3">
              <h5 className="mb-0 fw-semibold" style={{ color: colors.textPrimary }}>Recent Stays</h5>
            </Card.Header>
            <Card.Body className="p-0">
              <Table responsive hover variant={isDark ? 'dark' : undefined} className="mb-0 align-middle">
                <thead>
                  <tr>
                    <th>Stay ID</th>
                    <th>Guest</th>
                    <th>Room</th>
                    <th>Check-in</th>
                    <th>Expected Check-out</th>
                    <th>Total Bill</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentStays.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-4 text-muted">No stays recorded yet.</td>
                    </tr>
                  ) : (
                    recentStays.map((stay) => (
                      <tr key={stay._id}>
                        <td className="fw-semibold">#{stay.bookingNumber || '----'}</td>
                        <td>
                          <div>{stay.guestId?.fullName || 'N/A'}</div>
                          <small className="text-muted">{stay.guestId?.guestId} • {stay.guestId?.phone}</small>
                        </td>
                        <td>Room {stay.roomId?.roomNumber || 'N/A'}</td>
                        <td>{formatDisplayDateTime(stay.checkInDate)}</td>
                        <td>{formatDisplayDateTime(stay.checkOutDate)}</td>
                        <td className="fw-semibold">{formatINR(stay.totalPrice)}</td>
                        <td>
                          <Badge bg={STATUS_BADGE[stay.status] || 'secondary'}>{stay.status}</Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={6}>
          <Card className="border-0 shadow-sm h-100" style={{ background: colors.cardBg }}>
            <Card.Header className="bg-transparent border-bottom py-3">
              <h5 className="mb-0 fw-semibold" style={{ color: colors.textPrimary }}>Recent Payments</h5>
            </Card.Header>
            <Card.Body className="p-0">
              <Table responsive hover variant={isDark ? 'dark' : undefined} className="mb-0 align-middle">
                <thead>
                  <tr>
                    <th>Payment ID</th>
                    <th>Guest / Room</th>
                    <th>Method</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {recentPayments.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="text-center py-4 text-muted">No payments recorded yet.</td>
                    </tr>
                  ) : (
                    recentPayments.map((pay) => (
                      <tr key={pay._id}>
                        <td className="fw-semibold">{pay.paymentId}</td>
                        <td>
                          <div>{pay.guestId?.fullName || 'N/A'}</div>
                          <small className="text-muted">Room {pay.roomId?.roomNumber || '-'}</small>
                        </td>
                        <td><Badge bg="info">{pay.method}</Badge></td>
                        <td className="fw-semibold text-success">{formatINR(pay.amount)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={6}>
          <Card className="border-0 shadow-sm h-100" style={{ background: colors.cardBg }}>
            <Card.Header className="bg-transparent border-bottom py-3">
              <h5 className="mb-0 fw-semibold" style={{ color: colors.textPrimary }}>Recent Water & Tea Orders</h5>
            </Card.Header>
            <Card.Body className="p-0">
              <Table responsive hover variant={isDark ? 'dark' : undefined} className="mb-0 align-middle">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Service</th>
                    <th>Guest / Room</th>
                    <th>Qty</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {recentWaterSupplies.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-4 text-muted">No water or tea orders yet.</td>
                    </tr>
                  ) : (
                    recentWaterSupplies.map((item) => (
                      <tr key={item._id}>
                        <td className="fw-semibold">{item.supplyId}</td>
                        <td><Badge bg={item.serviceType === 'Tea' ? 'warning' : 'info'} text={item.serviceType === 'Tea' ? 'dark' : undefined}>{item.serviceType || 'Water Bottle'}</Badge></td>
                        <td>
                          <div>{item.guestId?.fullName || 'N/A'}</div>
                          <small className="text-muted">Room {item.roomId?.roomNumber || '-'}</small>
                        </td>
                        <td>{item.quantity}</td>
                        <td className="fw-semibold">{formatINR(item.totalAmount)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </div>
  );
}

export default DashboardPage;
