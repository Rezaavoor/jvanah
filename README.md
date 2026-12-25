# JVANAH | Deployment handoff

The site is ready to run as one Node.js web service. It includes the handwritten-sign homepage, the three languages, the photo gallery, the student video, registration, contact, student letters, print requests and an owner inbox. The homepage has one gallery link, “Discover their work”.

## Hosting on Vercel and Railway

Vercel serves everything in public/. It passes /api/ and /admin/ requests to one Railway service that runs server/main.js and stores the data. vercel.json holds the Vercel settings. The Railway settings live in its dashboard. This setup replaces steps 2 to 5 of the next section.

1. In Railway, create a service from this repository and select the branch to deploy. Attach a volume at /data. Set the healthcheck path to /health.
2. Set these Railway variables: ADMIN_PASSWORD (a unique random password of at least 20 characters), DATA_DIR=/data, PORT=8080, RAILWAY_RUN_UID=0 (lets the app write to the volume) and SITE_URL.
3. SITE_URL is the exact address visitors use, with no trailing slash. Use the Vercel preview address while testing and https://www.jvanah.se when live. Forms on any other address are rejected.
4. Generate a Railway domain with target port 8080. If it changes, update all three rewrites in vercel.json, then commit and push.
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

## For JVANAH

- Go to **/admin/** on your deployed domain in a private browser window. The username is **admin**. Use the password set by the host. Close the private window when finished. The admin pages stay disabled when the password is missing or shorter than 20 characters.
- Open the inbox tabs to review messages, print enquiries, students, volunteers and letters. Uploaded files require the same login. Messages are stored here. They are not forwarded by email.
- Open **Manage prints**, then expand **Manage prints** in the gallery. Add each photograph’s sizes and prices in whole SEK. Save under each photo. Empty price lists allow quote requests. Print enquiries are not payments.
- Newsletter signups are saved directly. In /admin/ choose **Newsletter subscribers** to view, remove or export all subscribers as CSV. Repeated addresses do not create duplicates. Keep exports private. To send a newsletter, import the current list into a mailing service and honor all unsubscribes there and in the dashboard. Signup does not verify ownership of an address or send email. The donation links use the existing GoFundMe page. No external subscription service, online checkout or mailing service is included.
- Student letters and uploads stay private. Review permission and remove identifying details before manually adding any approved work. Verify consent for public images, the accuracy of the print-support statement and the draft privacy notice before public launch.
- Changes made on this independent host and the earlier hosted site do not sync. This copy starts with empty records. Live student files, applications, credentials and messages were deliberately excluded. Keep the existing site available if you need to access earlier records.

## Maintenance

- Edit public/index.html for wording and layout in English, Swedish and Dari. Replace images in public/ with matching names. homepage.jpeg is the sign photo. The student video is german-class.mp4. The gallery filenames are sunlight.jpeg, reading-in-blue.jpeg, layers.jpeg and dust-and-light.jpeg. If replacing a gallery work, review its captions, its corresponding title in server/api.js and its stored prices.
- server/main.js serves the site and private storage. server/api.js handles requests and prices. server/inbox.js renders the owner inbox. migrations/ contains sequential SQL files. Append migrations instead of changing applied files.
- Keep one active instance per data volume. Back up the entire DATA_DIR regularly, including uploads and SQLite WAL files. Stop the instance for a consistent file copy. Protect backups and restrict team access. Treat incoming attachments as untrusted. Set upload limits and abuse protection at the host. Keep private data outside the repository.
- To test locally, install Node 24 and run `npm test`, then `npm start`. Open http://localhost:3000. Local storage defaults to ./data. Use an environment variable or `node --env-file=.env server/main.js` for local secrets. Use a writable DATA_DIR. Never commit a populated .env file.
- For Docker Compose on a server with an HTTPS reverse proxy, copy .env.example to .env, set ADMIN_PASSWORD and SITE_URL, then run `docker compose up -d --build`. Proxy to 127.0.0.1:3000. The named volume persists through rebuilds. Do not remove that volume. For other Docker hosts mount a writable volume at /data owned by the node user.
- GitHub Actions runs tests on push and pull request. Hosting and DNS are configured with the provider. There is no automatic external deployment from the included workflow.

## Checks

The included tests use temporary data. They verify the public files, video range requests, registration and message processing, file validation, consent defaults, duplicate handling, administrative access, per-photo prices and persistence after a restart. They do not send real messages or payments.

Homepage revision with navigation over the photograph. The standalone preview HTML is for visual review only and does not belong in the repository.
