
# SchoolRooster

SchoolRooster is een schooladministratie- en roosterapplicatie gebouwd met HTML, CSS, JavaScript, Node.js, Express en Supabase.

## Vereisten

- Node.js 20 of hoger
- Een bestaand Supabase-project
- npm

## Lokaal installeren

1. Clone de repository.
2. Open een terminal in de projectmap.
3. Voer `npm install` uit.
4. Maak een `.env`-bestand aan op basis van `.env.example`.
5. Vul de Supabase-gegevens in.
6. Voer `npm run dev` uit.
7. Open http://localhost:3000.

## Beveiliging

- Commit of deel nooit je `.env`-bestand.
- De Supabase service-role key mag uitsluitend op de backend worden gebruikt.
- De productieversie gebruikt tijdelijk HTTP Basic Authentication.
- Deze gedeelde wachtwoordbeveiliging is geen vervanging voor een volwaardig gebruikers- en autorisatiesysteem.
- Gebruik geen echte persoonsgegevens voordat passende gebruikersauthenticatie en toegangsbeveiliging zijn ingericht.

## API-controle

De API-controle is beschikbaar via:

`/api/health`

## Hosting

De applicatie kan als Node.js Web Service op Render worden gehost.

Build command:

`npm install`

Start command:

`npm start`

De Supabase-gegevens en de toegangsgegevens moeten als environment variables in Render worden ingesteld.
