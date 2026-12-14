# Good Pie

## Configure Foursquare Places API

The site uses Foursquare Places API on the local server. The private Service Key stays in `.env` and is never sent to the browser.

1. Sign in or create a Foursquare developer account, then open the [Foursquare Developer Console](https://foursquare.com/developers/console).
2. Create or select a project and make a **Service API Key** for a userless application. Foursquare's [authentication guide](https://docs.foursquare.com/fsq-developers-places/reference/authentication) explains Service Keys and Bearer authentication.
3. In this project folder, create `.env` from the example and open it:

   ```sh
   cp .env.example .env
   chmod 600 .env
   open -e .env
   ```

   Replace the placeholder with your Service Key:

   ```env
   FSQ_API_KEY=your_private_service_key
   ```

   `.env` is ignored by Git. Keep the key private and never commit or share it.

4. Start the local server:

   ```sh
   node server.mjs
   ```

5. Open `http://localhost:4173`.

Selecting a state fetches up to 20 Foursquare pizza place matches for that state. **Load all 50 states** makes one API request per state, and the nearby finder searches by city/state or the browser's coordinates. The proxy requests only Pro place fields (name, address, categories, website, and distance) and uses relevance or distance ordering. It does not request ratings, prices, or review counts. See [Place Search](https://docs.foursquare.com/fsq-developers-places/reference/place-search) and [Places Response Fields](https://docs.foursquare.com/fsq-developers-places/reference/response-fields).

Foursquare classifies its rating field as Premium. The site leaves that field out so the API can return place listings without requesting rating data. Each state is represented by a limited, location-based search rather than every restaurant statewide.

The pizza styles and dish recommendations are editorial regional suggestions. The Places search response does not guarantee a restaurant-specific menu recommendation, so confirm menu items with the restaurant.

## Publish the site on GitHub Pages

This repository includes a GitHub Actions workflow that publishes the static files in `outputs/` whenever you push to the `main` branch. GitHub Pages can host the visual site, but it does not run `server.mjs`; the Foursquare state and nearby place searches need a separate server so the private API key stays secret.

1. Create a **public** repository on GitHub, then push this project to it.
2. In the repository, open **Settings → Pages** and set the build and deployment source to **GitHub Actions**.
3. Push to `main`. When the **Deploy Good Pie to GitHub Pages** workflow succeeds, GitHub shows the public site URL under **Settings → Pages**.

To enable Foursquare searches on the public site, deploy `server.mjs` to a server host that supports Node.js and set these private environment variables there:

```env
FSQ_API_KEY=your_private_service_key
CORS_ORIGINS=https://your-github-name.github.io
```

Then put that server's base URL (for example, `https://your-api-host.example`) in the `fsq-api-base-url` meta tag in `outputs/index.html`. Never put the Foursquare key in this repository or in the page source.
