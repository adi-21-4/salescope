# SalesScope

SalesScope turns a shop's sales spreadsheet into a dashboard, AI-written
insights, a plain-English question box, and a revenue forecast. Upload a CSV or
Excel file, confirm what each column means, and explore the results.

![SalesScope sales overview with key figures, revenue trend, and forecast](screenshots/dashboard-overview.png)

**Contents:** [Set up](#set-up-first-time-only) ·
[Run](#run-the-app) ·
[Try it](#try-it-with-sample-data) ·
[AI features](#turn-on-the-ai-features-optional) ·
[Tests](#run-the-tests) ·
[Troubleshooting](#troubleshooting) ·
[Features](#features) ·
[How it works](#how-it-works)

## Before you start

Install these:

- [Python](https://www.python.org/downloads/) 3.11 or newer
- [Node.js](https://nodejs.org/) 22.12 or newer
- [Docker Desktop](https://www.docker.com/products/docker-desktop/), which runs the Postgres database

## Set up (first time only)

Open a terminal in the project's main folder (the one containing this README).
Commands are for Windows PowerShell; where macOS/Linux differs, both are shown.

### 1. Start the database

Open Docker Desktop, wait until it is running, then:

```powershell
docker compose up -d postgres
```

### 2. Install the backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
```

On macOS/Linux, use `python3 -m venv .venv` and `source .venv/bin/activate` instead.

### 3. Create your settings file

Still in `backend/`:

```powershell
copy ..\.env.example .env      # macOS/Linux: cp ../.env.example .env
```

Generate a random secret:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Open `backend/.env` and paste the result after `JWT_SECRET=`, replacing the
placeholder. The other values already work for local use. Keep this file
private; Git ignores it.

### 4. Create the database tables

Still in `backend/`, with the virtual environment active:

```powershell
alembic upgrade head
```

### 5. Install the frontend

```powershell
cd ../frontend
npm install
```

Setup is done.

## Run the app

Make sure Docker Desktop is running, then choose one option.

**Option A: VS Code (Windows).** Open the project folder and press
`Ctrl+Shift+B`. This starts the database, backend, and frontend together.

**Option B: terminals.** Start the database from the main folder with
`docker compose up -d postgres`, then open two terminals there.

Terminal 1, backend:

```powershell
cd backend
.venv\Scripts\Activate.ps1     # macOS/Linux: source .venv/bin/activate
uvicorn app.main:app --reload
```

Terminal 2, frontend:

```powershell
cd frontend
npm run dev
```

Then open:

| What | Address |
| --- | --- |
| The app | http://localhost:5173 |
| API docs (Swagger UI) | http://localhost:8000/docs |

**To stop:** press `Ctrl+C` in each terminal, then run `docker compose stop`
from the main folder. Your data is kept.

## Try it with sample data

1. Open http://localhost:5173 and sign up. The account exists only in your local database.
2. Upload `samples/salescope_sample_sales.csv`.
3. Check the suggested column mapping and confirm it.
4. Explore the dashboard and forecast.

## Turn on the AI features (optional)

The dashboard and forecast work without this. The AI insights panel and the
question box need an Anthropic API key:

1. Create a key in the [Claude Console](https://platform.claude.com/). API usage is billed to your account.
2. In `backend/.env`, paste it after `ANTHROPIC_API_KEY=`.
3. Restart the backend.

## Run the tests

From `backend/`, with the virtual environment active:

```powershell
pytest
```

The tests don't need the database or an API key.

## Troubleshooting

| Problem | What to do |
| --- | --- |
| `docker compose` can't connect | Open Docker Desktop and wait until it says it is running. |
| PowerShell won't run `Activate.ps1` | Run `Set-ExecutionPolicy -Scope Process RemoteSigned`, then try again. It affects only that terminal window. |
| `uvicorn`, `alembic`, or `pytest` is not recognized | Activate the virtual environment in `backend/` first. |
| "connection refused" on port 5432 | Start the database: `docker compose up -d postgres`. |
| "relation does not exist" | Create the tables: run `alembic upgrade head` in `backend/`. |
| Port 5432, 8000, or 5173 is already in use | Close the other program using it, or an earlier copy of this app. |
| "The AI service is not configured correctly" | Check `ANTHROPIC_API_KEY` in `backend/.env`, then restart the backend. |

## Features

- **Upload and column matching:** guesses which column is the date, product,
  quantity, price, and so on, with a confidence score. No sales rows are saved
  until you confirm the mapping.
- **Data cleaning:** parses dates, flags incomplete rows instead of inventing
  values, and skips exact duplicate rows within a file. Each upload is kept
  separate, so you can analyse different businesses side by side, and you can
  rename one from the sidebar or the Import sales page.
- **Dashboard:** revenue over time, top and bottom products, day-of-week and
  seasonal trends, agent performance, and category, location, and payment
  breakdowns, plus gross profit and margin when cost data is present.
- **Period comparison:** pick a month, recent days, or any dates, and see what
  changed against an earlier period and which products or agents drove it.
- **What-if simulator:** try a price change or drop your weakest products and see
  the estimated effect on revenue and profit, with a break-even point.
- **Unusual days:** see days when sales were far above or below normal, and what
  caused it.
- **Customers to win back:** see regulars who have stopped buying, and download the
  list. Needs a customer name or ID column.
- **AI insights:** Claude writes plain-language findings from the dashboard's
  totals, never the raw rows. Each must cite a real number. Results are cached
  per dataset to avoid repeat charges.
- **Question box:** ask about your sales in plain English.
- **Forecast:** projects the next few weeks of revenue with a likely range, and
  states the method used and how accurate it was on your past weeks.
- **Separate shops:** each shop can see only its own data.

![SalesScope category, location, and payment breakdowns](screenshots/dashboard-charts.png)

## How it works

### Tech stack

- **Backend:** FastAPI, SQLAlchemy 2.0, Alembic, Postgres, Pandas, SciPy, Anthropic SDK (Claude), JWT auth, pytest
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Recharts, React Router

### Project layout

```text
backend/
  app/routers/               API endpoints
  app/services/ingestion/    column detection and data cleaning
  app/services/aggregates.py dashboard calculations
  app/services/forecasting.py
  app/services/llm/          Claude integration, prompts, and schemas
  app/services/query_dsl.py  safe execution of plain-English questions
  alembic/                   database migrations
  tests/
frontend/                    React app
samples/                     sample sales data
docker-compose.yml           local Postgres only
.vscode/                     run tasks and backend debug settings
```

### Design notes

- **One source for all figures.** Charts and insights share one server-side
  aggregates module, so their numbers agree.
- **No AI-generated code is run.** Claude translates a question into a
  schema-validated query spec, which a small deterministic DSL executes.
- **Structured AI output.** Insights and query specs are returned as validated
  Pydantic objects, not free text.
- **Swappable AI provider.** Only one file in `services/llm/` imports the
  `anthropic` SDK. It also turns SDK errors into clear user-facing messages.
- **Forecasting adapts to the data.** It starts from the average of recent
  weeks, and uses a trend or last year's pattern only if that would have
  predicted the file's own past weeks clearly better.
- **Tenant isolation.** Every table is scoped by `shop_id`, enforced by a
  FastAPI dependency and never taken from client input. Cross-shop requests
  return 404, not 403, so they don't reveal that a record exists.
- **Flexible columns.** Common fields are typed columns; anything else in the
  file goes into a JSONB `extra` column.
- **Revenue is computed by Postgres** as `quantity * unit_price`, so the app and
  database can't disagree.
