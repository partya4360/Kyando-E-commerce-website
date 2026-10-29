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

Store Admins can upload or replace up to four home-page hero videos from `/admin`.
Admins can also manage ten homepage gallery videos below the category cards.
The gallery plays videos in order, supports horizontal browsing, and loops back to
the first video after the tenth.
Admins can also set the home-page photo-and-text banner from `/admin`. Its image
is stored in Cloudinary, and its heading and description are saved with storefront settings.
The two category cards below the banner can also be managed in `/admin`, including
their images, headings, and descriptions. Those cards link to their respective
product categories and use a subtle image zoom on hover.
Admins can edit existing product details and photos, and update the About page
image and copy, contact email, and site-wide footer message from the website editor.

Use `npm run build` to create a production build and `npm run lint` to run ESLint.

## Deploy frontend and backend to Vercel

Deploy these as **two Vercel projects** from the same Git repository:

1. Create the backend project with **Root Directory** set to `Backend`. Vercel
   detects `Backend/api/[...path].js` and serves the Express API as a serverless
   function.
2. Set the backend project's environment variables for Production (and Preview
   if needed): `MONGO_URL`, `JWT_SECRET`, `CLOUDINARY_CLOUD_NAME`,
   `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `EMAIL_USER`, `EMAIL_PASS`,
   and `FRONTEND_URL`. Set `FRONTEND_URL` to the frontend Vercel origin. Email
   credentials are only needed for email features.
3. Create the frontend project from the same repository with **Root Directory**
   set to `frontend`. Its `vercel.json` builds the Vite app and rewrites
   client-side routes to `index.html`.
4. Add `VITE_API_BASE_URL` to the frontend project's Production and Preview
   environment variables, using the backend Vercel origin (for example,
   `https://your-backend.vercel.app`, with no trailing slash). Redeploy the
   frontend after changing environment variables.
5. Add the deployed frontend origin to `FRONTEND_URL` in the backend project,
   then redeploy the backend. For preview deployments, add the preview origin
   too, or use a stable custom domain.
6. In MongoDB Atlas, allow connections from the deployed backend and create an
   admin account using the existing backend admin setup script with
   `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `MONGO_URL` configured.

### Vercel upload size limit

Product images, homepage images, and hero/gallery videos upload directly from
the browser to Cloudinary using short-lived, backend-signed upload parameters.
Only the signed media metadata is sent through Vercel Functions, staying below
their request-size limit. The Cloudinary API secret remains on the backend.
Image uploads remain limited to 15 MB and video uploads to 100 MB by the admin
form; configure corresponding limits in Cloudinary's upload settings as well.
