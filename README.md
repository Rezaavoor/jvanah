# JVANAH v8 | Website and admin dashboard

The site is ready to run as one Node.js web service. It includes the handwritten-sign homepage, the three languages, the photo gallery, the student video, registration, contact, student letters, print requests and an owner inbox. The homepage has one gallery link, “Discover their work”.

## Upgrading from a previous Node package

Back up the whole private DATA_DIR with the old process stopped. Deploy the new source, keeping that directory, uploads, environment settings and admin password. The startup migration adds the content editor to the existing SQLite database. Never replace the volume with an empty folder. This package cannot pull data from a separate ChatGPT-hosted website. Export or retain any existing records there separately.

## Hosting on Vercel and Railway

Vercel serves the images, video and fonts in public/. It passes the homepage, /media/, /api/ and /admin/ requests to one Railway service that runs server/main.js and stores the data. The homepage has to come from Railway because the dashboard changes it. .vercelignore keeps public/index.html off Vercel, which would otherwise serve that fixed copy and hide published edits. vercel.json holds the Vercel settings. The Railway settings live in its dashboard. This setup replaces steps 2 to 5 of the next section.

1. In Railway, create a service from this repository and select the branch to deploy. Attach a volume at /data. Set the healthcheck path to /health.
2. Set these Railway variables: ADMIN_PASSWORD (a unique random password of at least 20 characters), DATA_DIR=/data, PORT=8080, RAILWAY_RUN_UID=0 (lets the app write to the volume) and SITE_URL.
3. SITE_URL is the exact address visitors use, with no trailing slash. Use the Vercel preview address while testing and https://www.jvanah.se when live. Forms on any other address are rejected.
4. Generate a Railway domain with target port 8080. If it changes, update every rewrite in vercel.json, then commit and push.
5. On the Vercel address, submit every form, upload files, open /admin/, then restart Railway and confirm the records remain.
6. Before launch, remove the test records, set SITE_URL to https://www.jvanah.se, and merge. Make sure Railway deploys the merged branch.

The Railway free plan sleeps when idle, stops when its monthly usage runs out and has a 0.5 GB volume. Download and back up the data regularly.

## For the person deploying the site

1. Unzip and put this folder’s **contents** in a private GitHub repository. Keep package.json at the repository root. Retain the hidden .gitignore and .github files. If using an existing repository, work on a branch and review the changes before merging.
2. Connect that repository to the existing host as **one Node.js 24 web service** at the domain root. Use Node 24.14 or newer in the 24 series. No dependencies or frontend build are needed. Build/test command if required is `npm test`. Start command is `npm start` or `node server/main.js`. For a container host, use the included Dockerfile instead.
3. Attach private, writable **persistent local storage**. Set DATA_DIR to its absolute path, for example /data. Set ADMIN_PASSWORD to a unique random password of at least 20 characters using the host's secret settings. Never commit it. The app creates its database, tables and upload folders on first start. No SQL import is needed.
4. Serve over HTTPS. Forward the original Host and Origin headers and allow 16 MiB request bodies. The app listens on the host's PORT, default 3000. Use /health for health checks. If the proxy rewrites Host, set SITE_URL to the exact public origin, e.g. https://www.example.org, and redirect alternate domains to that origin.
5. Before switching DNS, test the site and /admin/ on the new host. Submit a test enquiry, confirm it appears, then restart and verify the data remains. Send the owner the HTTPS URL and admin credentials through a secure channel.

A static-only host such as GitHub Pages cannot run the database, forms or uploads. Do not use the repository root as a public files directory. For a PHP-only or serverless host, use a separate Node service with persistent storage or adapt the backend before going live. Do not point a domain at this version until storage and HTTPS work.

6. Visit /admin/ over HTTPS. On staging, test an image draft, preview, publication and restoration. Check the mobile menu and language switcher, test a partnership, registration, letter and newsletter entry, then check the inbox and attachment download. Use dummy data only. Do not cache /admin/, /api/ or the homepage at a reverse proxy. Keep the dashboard and uploads private. Enable host backups, rate limiting, and preferably an extra identity check for /admin/. Check storage capacity regularly.

## For JVANAH

See ADMIN-GUIDE.md for step-by-step editing instructions. Dashboard actions use a single administrator login. Publish content in the dashboard. No new Git push is needed for routine edits.

- Go to **/admin/** on your deployed domain in a private browser window. The username is **admin**. Use the password set by the host. Close the private window when finished. The admin pages stay disabled when the password is missing or shorter than 20 characters.
- Open the inbox tabs to review messages, print enquiries, students, volunteers and letters. Uploaded files require the same login. Messages are stored here. They are not forwarded by email.
- Go to **Photo gallery → Manage live print prices**, then expand **Manage prints** in the gallery. Add each photograph’s sizes and prices in whole SEK. Save under each photo. Empty price lists allow quote requests. Print enquiries are not payments.
- Newsletter signups are saved directly. In /admin/ choose **Newsletter** to view, remove or export all subscribers as CSV. Repeated addresses do not create duplicates. Keep exports private. To send a newsletter, import the current list into a mailing service and honor all unsubscribes there and in the dashboard. Signup does not verify ownership of an address or send email. The donation links use the existing GoFundMe page. No external subscription service, online checkout or mailing service is included.
- Student letters and uploads stay private. Review permission and remove identifying details before manually adding any approved work. Verify consent for public images, the accuracy of the print-support statement and the draft privacy notice before public launch.
- Changes made on this independent host and the earlier hosted site do not sync. This copy starts with empty records. Live student files, applications, credentials and messages were deliberately excluded. Keep the existing site available if you need to access earlier records.

## Maintenance

- public/index.html is a template. server/render.js reads its structure and initial content. server/manage.js stores the draft, live model, previous editions, images and inbox notes. server/admin.html is the protected editor. server/main.js supplies the authenticated routes. Never deploy the public directory by itself.
- The initial content comes from the template on first startup only. Keep the markup anchors, translation block order and original IDs stable. If changing template structure in code, migrate the corresponding model, draft and history. Apply new SQL migrations in order. Never edit previously applied migrations.
- Uploaded public photos are separate from student submissions. Image data is in SQLite. Removing an item removes it from the published collection once published. Images remain available for reuse and restoration. Packaged assets can still be accessed directly. If a photo must be erased permanently, review all placements, bundled assets, uploads, editions and backups. Never use public media storage for confidential documents.


- Keep one active instance per data volume. Back up the entire DATA_DIR regularly, including uploads and SQLite WAL files. Stop the instance for a consistent file copy. Protect backups and restrict team access. Treat incoming attachments as untrusted. Set upload limits and abuse protection at the host. Keep private data outside the repository.
- To test locally, install Node 24 and run `npm test`, then `npm start`. Open http://localhost:3000. Local storage defaults to ./data. Use an environment variable or `node --env-file=.env server/main.js` for local secrets. Use a writable DATA_DIR. Never commit a populated .env file.
- For Docker Compose on a server with an HTTPS reverse proxy, copy .env.example to .env, set ADMIN_PASSWORD and SITE_URL, then run `docker compose up -d --build`. Proxy to 127.0.0.1:3000. The named volume persists through rebuilds. Do not remove that volume. For other Docker hosts mount a writable volume at /data owned by the node user.
- GitHub Actions runs tests on push and pull request. Hosting and DNS are configured with the provider. There is no automatic external deployment from the included workflow.

## Checks

The included tests use temporary data. They verify the public files, video range requests, registration and message processing, file validation, consent defaults, duplicate handling, administrative access, per-photo prices and persistence after a restart. They do not send real messages or payments.

