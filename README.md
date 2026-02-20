# k6 Microservices E-Commerce Testing Framework

![k6](https://img.shields.io/badge/k6-7D64FF?style=flat&logo=k6&logoColor=white)
![Microservices](https://img.shields.io/badge/Microservices-11_Services-blue)
![Google Cloud](https://img.shields.io/badge/Google_Online_Boutique-4285F4?style=flat&logo=google-cloud&logoColor=white)
![gRPC](https://img.shields.io/badge/gRPC-244c5a?style=flat)

Comprehensive testing framework for **Google Online Boutique** - a cloud-native microservices demo application with 11 interconnected services.

## 🎯 What This Tests

### Google Online Boutique Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         FRONTEND (Go)                           │
│                              │                                  │
│    ┌────────┬────────┬───────┼───────┬────────┬────────┐       │
│    ▼        ▼        ▼       ▼       ▼        ▼        ▼       │
│ Product  Currency   Cart  Checkout  Recommend  Ad    Shipping  │
│ Catalog   (C++)    (C#)    (Go)     (Python) (Java)   (Go)     │
│  (Go)                        │                                  │
│                    ┌─────────┼─────────┐                       │
│                    ▼         ▼         ▼                       │
│                 Payment   Shipping   Email                     │
│                 (Node.js)   (Go)    (Python)                   │
└─────────────────────────────────────────────────────────────────┘
```

### 11 Microservices Tested

| Service | Language | Purpose |
|---------|----------|---------|
| **frontend** | Go | Web UI, orchestrates backend calls |
| **productcatalogservice** | Go | Product information |
| **cartservice** | C# | Shopping cart (Redis backend) |
| **currencyservice** | C++ | Currency conversion |
| **paymentservice** | Node.js | Credit card charging |
| **shippingservice** | Go | Shipping cost calculation |
| **emailservice** | Python | Order confirmation emails |
| **checkoutservice** | Go | Checkout orchestration |
| **recommendationservice** | Python | Product recommendations |
| **adservice** | Java | Contextual advertisements |

## 🚀 Quick Start

### Prerequisites

1. **k6** - [Installation Guide](https://k6.io/docs/get-started/installation/)
2. **Docker** - For running Online Boutique locally

### Setup Online Boutique

```bash
# Clone Online Boutique
git clone https://github.com/GoogleCloudPlatform/microservices-demo.git
cd microservices-demo

# Start with Docker Compose
docker compose up -d

# Wait 2-3 minutes for all services to start
# Verify at http://localhost:8080
```

### Run Tests

```bash
# Extract framework
cd k6-microservices-ecommerce-testing

# Health check all services
k6 run tests/services/health-check.js

# Test service dependencies
k6 run tests/services/dependencies-test.js

# Run user journey flows
k6 run tests/flows/user-journeys.js

# Load test
k6 run tests/performance/load-test.js
```

## 📁 Project Structure

```
k6-microservices-ecommerce-testing/
├── tests/
│   ├── services/                    # Service-level tests
│   │   ├── health-check.js          # Health check all 11 services
│   │   └── dependencies-test.js     # Service dependency chains
│   ├── flows/                       # End-to-end user journeys
│   │   └── user-journeys.js         # Browse, cart, checkout flows
│   └── performance/                 # Performance tests
│       ├── load-test.js             # Normal load (50 VUs)
│       ├── stress-test.js           # Breaking point (250 VUs)
│       └── spike-test.js            # Traffic bursts (200 VUs)
├── lib/
│   ├── services/                    # Service clients
│   │   └── frontend-client.js       # HTTP client for frontend
│   └── test-data.js                 # Test data generators
├── config/
│   ├── services.js                  # Service registry (URLs, ports)
│   └── thresholds.js                # Performance SLOs
└── reports/                         # Test output
```

## 🧪 Test Types

### 1. Service Health Check
Verifies all 11 microservices are operational.

```bash
make health
# or
k6 run tests/services/health-check.js
```

**Output:**
```
✅ Frontend (Go)
✅ Product Catalog (Go)
✅ Cart (C#)
✅ Currency (C++)
✅ Recommendation (Python)
✅ Ad (Java)
✅ Shipping (Go)
─────────────────────
Services Healthy: 7/7
Overall Status: 🟢 ALL HEALTHY
```

### 2. Service Dependencies Test
Validates microservices interconnections:

```bash
make dependencies
```

**Tested Chains:**
- **Catalog Chain:** Frontend → ProductCatalog → Recommendation → Ad
- **Currency Chain:** Frontend → Currency → ProductCatalog
- **Cart Chain:** Frontend → Cart → ProductCatalog → Shipping
- **Checkout Chain:** Cart → Checkout → Payment → Shipping → Email

### 3. User Journey Tests
End-to-end business flows:

```bash
make flows
```

| Journey | Services Involved | SLO |
|---------|-------------------|-----|
| **Browse** | Frontend, ProductCatalog, Currency, Recommendation, Ad | p95 < 1s |
| **Add to Cart** | Frontend, Cart, ProductCatalog, Shipping | p95 < 1.5s |
| **Checkout** | ALL services | p95 < 3s |

### 4. Performance Tests

```bash
# Load Test - Normal traffic
make load      # 50 VUs, 10 minutes

# Stress Test - Find breaking point
make stress    # Up to 250 VUs, 17 minutes

# Spike Test - Sudden traffic bursts
make spike     # Spikes to 200 VUs, 10 minutes
```

## 📊 Metrics & Thresholds

### Per-Service SLOs

| Service | p95 Latency | Error Rate |
|---------|-------------|------------|
| Frontend | < 300ms | < 1% |
| ProductCatalog | < 150ms | < 0.1% |
| Cart | < 200ms | < 0.1% |
| Checkout | < 800ms | < 1% |
| Currency | < 50ms | < 0.01% |
| Shipping | < 150ms | < 0.1% |

### Transaction SLAs

| Transaction | Max Duration | Success Rate |
|-------------|--------------|--------------|
| Browse to Product | 1000ms | 99% |
| Add to Cart | 1500ms | 99% |
| Full Checkout | 5000ms | 95% |

## 🐳 Docker Commands

```bash
# Start Online Boutique
make setup
# or manually:
cd microservices-demo && docker compose up -d

# Stop
make docker-down

# View logs
cd microservices-demo && docker compose logs -f frontend
```

## ⚙️ Configuration

### Environment Variables

```bash
# Custom frontend URL
FRONTEND_HOST=myserver.com FRONTEND_PORT=80 k6 run tests/services/health-check.js

# Or set in config/services.js
```

### Modifying Thresholds

Edit `config/thresholds.js`:

```javascript
export const serviceSLOs = {
  frontend: {
    latency_p95: 300,  // Adjust as needed
    errorRate: 0.01,
  },
  // ...
};
```

## 📋 Make Commands

```bash
make help          # Show all commands

# Service Tests
make health        # Health check all services
make dependencies  # Test service chains

# Flow Tests
make flows         # User journey tests

# Performance Tests
make load          # Load test (50 VUs)
make stress        # Stress test (250 VUs)
make spike         # Spike test (200 VUs)

# Combined
make all           # health + dependencies + flows
make perf-all      # All performance tests
```

## 🔗 Resources

- [Google Online Boutique](https://github.com/GoogleCloudPlatform/microservices-demo)
- [k6 Documentation](https://k6.io/docs/)
- [Microservices Testing Guide](https://k6.io/docs/testing-guides/api-load-testing/)

## 👨‍💻 Author

**Jay Patel** - [@JPatell](https://github.com/JPatell)

## 📄 License

MIT License
