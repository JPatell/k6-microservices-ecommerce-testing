.PHONY: help health dependencies flows load stress spike all setup docker-up docker-down

# Colors
GREEN := \033[0;32m
NC := \033[0m # No Color

help:
	@echo ""
	@echo "$(GREEN)k6 Microservices E-Commerce Testing Framework$(NC)"
	@echo "Target: Google Online Boutique (11 microservices)"
	@echo ""
	@echo "Setup:"
	@echo "  setup        - Clone and start Online Boutique (Docker)"
	@echo "  docker-up    - Start Online Boutique containers"
	@echo "  docker-down  - Stop Online Boutique containers"
	@echo ""
	@echo "Service Tests:"
	@echo "  health       - Health check all 11 services"
	@echo "  dependencies - Test service dependency chains"
	@echo ""
	@echo "Flow Tests:"
	@echo "  flows        - User journey tests (browse, cart, checkout)"
	@echo ""
	@echo "Performance Tests:"
	@echo "  load         - Load test (50 VUs, 10 min)"
	@echo "  stress       - Stress test (250 VUs, 17 min)"
	@echo "  spike        - Spike test (200 VUs, 10 min)"
	@echo ""
	@echo "Combined:"
	@echo "  all          - Run all tests (health → dependencies → flows)"
	@echo "  perf-all     - Run all performance tests"
	@echo ""
	@echo "Environment Variables:"
	@echo "  FRONTEND_HOST - Frontend host (default: localhost)"
	@echo "  FRONTEND_PORT - Frontend port (default: 8080)"
	@echo ""

# Setup Online Boutique
setup:
	@echo "Cloning Google Online Boutique..."
	git clone https://github.com/GoogleCloudPlatform/microservices-demo.git || true
	@echo "Starting with Docker Compose..."
	cd microservices-demo && docker compose up -d
	@echo ""
	@echo "✅ Online Boutique starting at http://localhost:8080"
	@echo "⏳ Wait 2-3 minutes for all services to be ready"

docker-up:
	cd microservices-demo && docker compose up -d
	@echo "✅ Online Boutique starting..."

docker-down:
	cd microservices-demo && docker compose down
	@echo "✅ Online Boutique stopped"

# Service Tests
health:
	@echo "🏥 Running Service Health Checks..."
	k6 run tests/services/health-check.js

dependencies:
	@echo "🔗 Running Service Dependencies Test..."
	k6 run tests/services/dependencies-test.js

# Flow Tests
flows:
	@echo "🛒 Running User Journey Tests..."
	k6 run tests/flows/user-journeys.js

# Performance Tests
load:
	@echo "📊 Running Load Test (50 VUs, 10 min)..."
	k6 run tests/performance/load-test.js

stress:
	@echo "💪 Running Stress Test (250 VUs, 17 min)..."
	k6 run tests/performance/stress-test.js

spike:
	@echo "⚡ Running Spike Test (200 VUs, 10 min)..."
	k6 run tests/performance/spike-test.js

# Combined runs
all:
	@echo "Running full test suite..."
	$(MAKE) health
	$(MAKE) dependencies
	$(MAKE) flows

perf-all:
	@echo "Running all performance tests..."
	$(MAKE) load
	$(MAKE) stress
	$(MAKE) spike

# Clean
clean:
	rm -rf reports/*.json

# Custom run with environment
run-custom:
	@read -p "Test file (e.g., tests/services/health-check.js): " TEST; \
	k6 run $$TEST
