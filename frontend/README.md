# Kyando frontend

React and Vite storefront for the WereValut backend API.

## Run locally

From this directory:

```sh
npm install
npm run dev
```

Vite proxies `/api` requests to `http://localhost:3000` by default. Set
`VITE_API_PROXY_TARGET` if your backend uses another port. Copy
`.env.example` to `.env` and set `VITE_API_BASE_URL` if the API is hosted
elsewhere. Set `VITE_RAZORPAY_KEY_ID` to enable the checkout payment flow.
To enable Google sign-up, set `VITE_GOOGLE_CLIENT_ID` in the frontend and
`GOOGLE_CLIENT_ID` in the backend to the same Google OAuth web client ID.
Configure the frontend's local and deployed origins as authorized JavaScript
origins for that client, then restart or redeploy both apps.
Sakhi can answer general questions in the language and writing style of the
latest message, as well as help with Kyando shopping. To enable it, add
`Gemini_API_Key` to `Backend/.env` for local development
and to the backend project's environment variables when deployed. Keep this key
on the backend; it must not be added to a `VITE_` variable.
When shoppers ask about products, Sakhi can show matching in-stock catalog items
with their photos and prices. Ask Sakhi to generate or create a photo to make a
new AI-generated example image. Image generation uses Gemini API credits and
the result is illustrative, not an actual catalog product. If image requests
return a quota error, enable billing or check the Gemini API key's model quotas.

Store Admins can upload or replace up to four home-page hero videos from `/admin`.
Admins can also manage ten homepage gallery videos below the category cards.
The gallery plays videos in order, supports horizontal browsing, and loops back to
the first video after the tenth.
Each Guide video can be deleted individually from the Guide video editor without
removing the other Guide videos.
Admins can also set the home-page photo-and-text banner from `/admin`. Its image
is stored in Cloudinary, and its heading and description are saved with storefront settings.
The three-image slideshow also supports optional phone-specific images per slide;
phone visitors see those images when set, and the desktop image otherwise.
The two category cards below the banner can also be managed in `/admin`, including
their images, headings, and descriptions. Those cards link to their respective
product categories and use a subtle image zoom on hover.
Admins can edit existing product details and photos, and update the About page
image and copy, contact email, and site-wide footer message from the website editor.
The Blog Post editor also manages each homepage card's title, summary, article
content, cover photo, and video. Selecting a card opens its own detail page with
the shared site navigation and footer.

Use `npm run build` to create a production build and `npm run lint` to run ESLint.

## Deploy frontend and backend to Vercel

Deploy these as **two Vercel projects** from the same Git repository:

1. Create the backend project with **Root Directory** set to `Backend`. Vercel
   detects `Backend/api/[...path].js` and serves the Express API as a serverless
   function.
2. Set the backend project's environment variables for Production (and Preview
   if needed): `MONGO_URL`, `JWT_SECRET`, `GOOGLE_CLIENT_ID`, `Gemini_API_Key`, `CLOUDINARY_CLOUD_NAME`,
   `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `EMAIL_USER`, `EMAIL_PASS`,
   and `FRONTEND_URL`. Set `FRONTEND_URL` to the frontend Vercel origin. Email
   credentials are only needed for email features.
3. Create the frontend project from the same repository with **Root Directory**
   set to `frontend`. Its `vercel.json` builds the Vite app and rewrites
   client-side routes to `index.html`.
4. Add `VITE_API_BASE_URL` and `VITE_GOOGLE_CLIENT_ID` to the frontend
   project's Production and Preview environment variables. Use the backend
   Vercel origin for `VITE_API_BASE_URL` (for example,
   `https://your-backend.vercel.app`, with no trailing slash), and use the same
   OAuth client ID as the backend for `VITE_GOOGLE_CLIENT_ID`. Redeploy the
   frontend after changing environment variables.
5. Add the deployed frontend origin to `FRONTEND_URL` in the backend project,
   then redeploy the backend. For preview deployments, add the preview origin
   too, or use a stable custom domain.
6. In MongoDB Atlas, allow connections from the deployed backend and create an
   admin account using the existing backend admin setup script with
   `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `MONGO_URL` configured.

### Vercel upload size limit

Product images, homepage/blog images, and hero, gallery, and blog videos upload
directly from the browser to Cloudinary using short-lived, backend-signed upload parameters.
Only the signed media metadata is sent through Vercel Functions, staying below
their request-size limit. The Cloudinary API secret remains on the backend.
Image uploads remain limited to 15 MB and video uploads to 100 MB by the admin
form; configure corresponding limits in Cloudinary's upload settings as well.
