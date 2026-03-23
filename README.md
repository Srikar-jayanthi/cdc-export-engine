# Production-Ready Incremental Export System with Change Data Capture (CDC)

## Overview
This project is a containerized, production-ready backend service that provides a RESTful API for exporting data using application-level Change Data Capture (CDC) principles. It efficiently syncs huge datasets via full, incremental, and delta exports, utilizing a watermarking system.

## Setup Instructions
1. **Prerequisites:** Docker and Docker Compose installed.
2. **Environment File:** The necessary variables are already laid out in `.env.example`. 
3. **Start the Service:**
   ```bash
   docker-compose up --build
   ```
4. **Data Seeding:** The PostgreSQL database will automatically initialize and seed 100,000+ realistically distributed CDC records via `seeds/init.sql`. The `app` service waits for the `db` service to be fully healthy and seeded before starting.

## Running Tests and Checking Coverage
Tests are written with Jest and Supertest achieving over 70% overall code coverage.
To run tests and generate a coverage report inside the app container:
```bash
docker-compose exec app npm run test
```
Or you can install dependencies and run tests locally via `npm i && npm run test`.

## Application Architecture
- **Framework:** Node.js with Express.js
- **Database:** PostgreSQL
- **Data Encoding:** Fast streaming via `fast-csv` to handle large scale queries asynchronously.
- **Containerization:** Clean Docker Compose separation with volume mounts for the `/output` folder.

## Environment Variables
- `PORT`
- `DATABASE_URL`

## API Reference

- `GET /health` (Public health check)
- `POST /exports/full` (Trigger full async export)
- `POST /exports/incremental` (Trigger incremental async export)
- `POST /exports/delta` (Trigger delta async export tracking ops - INSERT, UPDATE, DELETE)
- `GET /exports/watermark` (Fetch current watermark for consumer)

Always attach `X-Consumer-ID` in the request headers for export API endpoints.
