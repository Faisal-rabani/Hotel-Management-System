import { useEffect, useState } from 'react';
import { Card, Col, Row, Spinner, Table, Alert } from 'react-bootstrap';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { dashboardApi, getApiErrorMessage } from '../services/api.js';
import { formatINR } from '../utils/currency.js';
import { useTheme } from '../context/ThemeContext.jsx';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

function ReportsPage() {
  const { colors, isDark } = useTheme();
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadReports = async () => {
      try {
        setLoading(true);
        const data = await dashboardApi.getReports();
        setReports(data);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    loadReports();
  }, []);

  if (loading) return <div className="text-center py-5"><Spinner animation="border" /></div>;
  if (error) return <Alert variant="danger">{error}</Alert>;
  if (!reports) return null;

  const { monthlyTrend = [], paymentsByMethod = [], staysByStatus = [], topRooms = [] } = reports;

  const chartData = {
    labels: monthlyTrend.map((m) => m.month),
    datasets: [
      {
        label: 'Payments Collected (₹)',
        data: monthlyTrend.map((m) => m.payments),
        backgroundColor: '#c85a49',
      },
      {
        label: 'Water Bottle Sales (₹)',
        data: monthlyTrend.map((m) => m.waterSales),
        backgroundColor: '#71717a',
      },
      {
        label: 'Tea Sales (₹)',
        data: monthlyTrend.map((m) => m.teaSales || 0),
        backgroundColor: '#d97706',
      },
    ],
  };

  return (
    <div>
      <div className="mb-4">
        <h2 className="h4 fw-bold mb-1" style={{ color: colors.textPrimary }}>Reports & Analytics</h2>
        <p className="text-muted mb-0">Live financial, payment method, and room revenue summaries.</p>
      </div>

      <Row className="g-4 mb-4">
        <Col lg={8}>
          <Card className="border-0 shadow-sm h-100" style={{ background: colors.cardBg }}>
            <Card.Header className="bg-transparent border-bottom py-3">
              <h5 className="mb-0 fw-semibold" style={{ color: colors.textPrimary }}>Monthly Collections & Water Bottle Sales</h5>
            </Card.Header>
            <Card.Body style={{ minHeight: '300px' }}>
              <Bar data={chartData} options={{ responsive: true, maintainAspectRatio: false }} />
            </Card.Body>
          </Card>
        </Col>

        <Col lg={4}>
          <Card className="border-0 shadow-sm h-100" style={{ background: colors.cardBg }}>
            <Card.Header className="bg-transparent border-bottom py-3">
              <h5 className="mb-0 fw-semibold" style={{ color: colors.textPrimary }}>Payments by Method</h5>
            </Card.Header>
            <Card.Body className="p-0">
              <Table hover variant={isDark ? 'dark' : undefined} className="mb-0 align-middle">
                <thead>
                  <tr>
                    <th>Method</th>
                    <th>Count</th>
                    <th className="text-end">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {paymentsByMethod.length === 0 ? (
                    <tr><td colSpan={3} className="text-center py-4 text-muted">No payments yet.</td></tr>
                  ) : (
                    paymentsByMethod.map((item) => (
                      <tr key={item._id}>
                        <td className="fw-semibold">{item._id}</td>
                        <td>{item.count}</td>
                        <td className="text-end fw-bold">{formatINR(item.total)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Row className="g-4">
        <Col lg={6}>
          <Card className="border-0 shadow-sm" style={{ background: colors.cardBg }}>
            <Card.Header className="bg-transparent border-bottom py-3">
              <h5 className="mb-0 fw-semibold" style={{ color: colors.textPrimary }}>Stays by Status</h5>
            </Card.Header>
            <Card.Body className="p-0">
              <Table hover variant={isDark ? 'dark' : undefined} className="mb-0 align-middle">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Stays</th>
                    <th className="text-end">Total Value</th>
                  </tr>
                </thead>
                <tbody>
                  {staysByStatus.length === 0 ? (
                    <tr><td colSpan={3} className="text-center py-4 text-muted">No stay data.</td></tr>
                  ) : (
                    staysByStatus.map((s) => (
                      <tr key={s._id}>
                        <td className="fw-semibold">{s._id}</td>
                        <td>{s.count}</td>
                        <td className="text-end">{formatINR(s.totalValue)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={6}>
          <Card className="border-0 shadow-sm" style={{ background: colors.cardBg }}>
            <Card.Header className="bg-transparent border-bottom py-3">
              <h5 className="mb-0 fw-semibold" style={{ color: colors.textPrimary }}>Top Rooms by Revenue</h5>
            </Card.Header>
            <Card.Body className="p-0">
              <Table hover variant={isDark ? 'dark' : undefined} className="mb-0 align-middle">
                <thead>
                  <tr>
                    <th>Room</th>
                    <th>Stays</th>
                    <th className="text-end">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {topRooms.length === 0 ? (
                    <tr><td colSpan={3} className="text-center py-4 text-muted">No room revenue data.</td></tr>
                  ) : (
                    topRooms.map((r) => (
                      <tr key={r._id}>
                        <td className="fw-semibold">Room {r.room?.roomNumber || '-'}</td>
                        <td>{r.stays}</td>
                        <td className="text-end fw-bold">{formatINR(r.revenue)}</td>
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

export default ReportsPage;
