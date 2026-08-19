# Kaikei ERP

Unicus-equivalent Mongolian cloud accounting ERP. Original branding. One API, one Flutter codebase for Web, Windows, macOS, iOS, and Android.

## Stack

- API: NestJS + Prisma 7 + PostgreSQL
- App: Flutter (Material 3, Riverpod, go_router)
- Demo login: `admin@kaikei.mn` / `admin123`

## Run

```bash
docker compose up -d postgres
cd apps/api && pnpm install && pnpm prisma:migrate && pnpm prisma:seed && pnpm start:dev
cd apps/client && flutter pub get && flutter run -d chrome --web-port=8080
```

Postgres is mapped to **5433** (5432 is often taken). Connection string is in `apps/api/.env`.

Desktop / mobile from the same client:

```bash
flutter run -d macos
flutter run -d windows
flutter run -d ios
flutter run -d android
```

API base URL override:

```bash
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000
```

## Modules

Accounting journal, subledgers, IFRS-style reports, payroll + attendance, retail POS, F&B POS, production costing. e-barimt is a stub adapter (`StubEbarimtAdapter`) ready to swap for the live tax authority API.

## Function script

With the API running:

```bash
pnpm functions
# or: bash scripts/system-functions.sh
```
