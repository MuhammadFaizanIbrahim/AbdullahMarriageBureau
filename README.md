# Abdullah Marriage Bureau website

A responsive React landing page with a small Express API and password-protected content dashboard. The design direction follows the supplied reference: deep navy, antique gold, burgundy accents, wedding florals, elegant serif typography and restrained ornament.

## Stack
- React + Vite
- Express API
- SQLite database (created automatically at `server/data.sqlite`)
- Multer image uploads stored in `server/uploads`
- JWT-protected admin endpoints

## Run locally

Requirements: Node.js 20 or newer.

```bash
npm install
npm install --prefix server
npm install --prefix client
cp server/.env.example server/.env
```

Edit `server/.env` and set a private admin password and a long random `JWT_SECRET`. Then run:

```bash
npm run dev
```

- Public website: http://localhost:5173
- Admin dashboard: http://localhost:5173/admin
- API: http://localhost:4000

Default local login values (change these in `server/.env` before deployment):
- Username: `admin`
- Password: `ChangeThisPassword123!`

## Dashboard capabilities
- Edit business name, tagline, headline, intro, phone/WhatsApp, email, location, CTA and footer statement.
- Edit the four trust highlights.
- Upload JPG, PNG, WEBP or AVIF gallery images (8 MB maximum each), add captions and delete images.

## Deployment notes
Deploy the client and API with persistent storage for `server/data.sqlite` and `server/uploads`. Set `CLIENT_ORIGIN` to the deployed client URL, set a strong `JWT_SECRET`, and set a unique `ADMIN_PASSWORD`. The included local file storage is intended for a small deployment with a persistent disk; use object storage for serverless hosting or multiple API instances. Add HTTPS at the hosting layer. The admin login uses a single configured account, suitable for a simple owner dashboard, not a multi-user system.

## Content
The initial text and phone number match the supplied reference image. Confirm that the phone number, service claims and location are correct before publishing. The supplied reference image's wedding photograph was cropped for the hero visual; the page does not use the poster itself as a flat background.
