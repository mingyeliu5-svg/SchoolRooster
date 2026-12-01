
# SchoolRooster

SchoolRooster is een schooladministratie- en roosterapplicatie met HTML, CSS, JavaScript, Node.js, Express en Supabase.

## Vereisten
- Node.js 20 of hoger
- Een bestaand Supabase-project

## Installatie
1. Pak het project uit.
2. Open een terminal in de projectmap.
3. Voer `npm install` uit.
4. Kopieer `.env.example` naar `.env`.
5. Vul `SUPABASE_URL` en `SUPABASE_SERVICE_ROLE_KEY` in.
6. Voer `npm run dev` uit.
7. Open http://localhost:3000.

## Beveiliging
- Deel `.env` nooit en commit dit bestand niet.
- De service-role key mag uitsluitend op de backend worden gebruikt.
- Deze ontwikkelversie heeft nog geen gebruikersauthenticatie en is niet bedoeld voor publieke hosting.
- Beperk toegang tot de lokale ontwikkelomgeving. Voeg authenticatie en passende databasebeveiliging toe voordat je de applicatie publiceert.

## API-controle
Open `http://localhost:3000/api/health` om de server en databaseverbinding te testen.

## Database
De applicatie is afgestemd op de aangeleverde tabel- en kolomnamen. CRUD-routes en roosterlogica worden in de volgende bouwfases toegevoegd nadat de constraint- en RLS-controles zijn afgerond.
<<<<<<< HEAD
=======
# SchoolRooster
# Informatica-SchoolRooster
>>>>>>> 658b947 (first commit)
